import type { EvaluatedCareerPath } from "@/lib/career-compatibility";
import {
  geminiDiscoveryResponseSchema,
  type PersistedCareerRecommendation,
} from "@/schemas/career-discovery";
import { UNDECIDED_CAREER_VALUE } from "@/schemas/profile";
import type { StudentProfile } from "@/types/profile";

export const GEMINI_DISCOVERY_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_DISCOVERY_MODEL = "gemini-3.8-flash";

export class GeminiDiscoveryError extends Error {
  status: number;
  code:
    | "MISSING_API_KEY"
    | "RATE_LIMITED"
    | "AI_UNAVAILABLE"
    | "INVALID_AI_OUTPUT";
  retryable: boolean;

  constructor(
    message: string,
    status: number,
    code:
      | "MISSING_API_KEY"
      | "RATE_LIMITED"
      | "AI_UNAVAILABLE"
      | "INVALID_AI_OUTPUT",
    retryable: boolean
  ) {
    super(message);
    this.name = "GeminiDiscoveryError";
    this.status = status;
    this.code = code;
    this.retryable = retryable;
  }
}

function buildDiscoveryPrompt(
  profile: StudentProfile,
  candidates: EvaluatedCareerPath[]
): string {
  const isUndecided =
    profile.targetCareer === UNDECIDED_CAREER_VALUE ||
    profile.targetCareer.toLowerCase().includes("undecided");

  const candidateSummary = candidates.map((item) => ({
    careerId: item.career.id,
    title: item.career.title,
    compatibilityScore: item.compatibility.totalScore,
    matchedSkills: [
      ...item.compatibility.matchedCoreSkills,
      ...item.compatibility.matchedSecondarySkills,
    ],
    missingCoreSkills: item.compatibility.missingCoreSkills,
    matchedInterests: item.compatibility.matchedInterests,
  }));

  return [
    "You are a practical career advisor for students.",
    "Given the student's profile and the 3 deterministically ranked candidate technology career paths below, write personalized guidance for each of the 3 candidate paths.",
    "",
    "Rules:",
    "- Return valid JSON matching: { \"recommendations\": [{ \"careerId\": string, \"explanation\": string, \"suggestedNextActions\": string[] }] }",
    "- Include all 3 candidate careerIds exactly once.",
    "- Do NOT invent compatibility percentages or contradict the matched/missing skills provided.",
    "- Keep each explanation concise (2-3 sentences), grounded in the student's actual education, academic year, skills, interests, weekly learning hours, and target timeline.",
    isUndecided
      ? "- The student is currently undecided; frame each recommendation as an exploratory fit based on their existing strengths."
      : `- The student's stated target career is "${profile.targetCareer}". Acknowledge how each path aligns with or expands on that goal.`,
    "- Provide 2 to 3 concrete, realistic suggestedNextActions per path tailored to their weekly learning hours and missing skills.",
    "",
    "Student Profile:",
    JSON.stringify({
      education: profile.education,
      academicYear: profile.academicYear,
      skills: profile.skills,
      interests: profile.interests,
      targetCareer: profile.targetCareer,
      weeklyLearningHours: profile.weeklyLearningHours,
      targetTimeline: profile.targetTimeline,
    }),
    "",
    "Top 3 Candidate Paths (Deterministic Competency Evaluation):",
    JSON.stringify(candidateSummary),
  ].join("\n");
}

export async function generateCareerDiscoveryRecommendations(
  profile: StudentProfile,
  topCandidates: EvaluatedCareerPath[]
): Promise<{
  recommendations: PersistedCareerRecommendation[];
  modelUsed: string;
}> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new GeminiDiscoveryError(
      "GEMINI_API_KEY is not configured on the server.",
      503,
      "MISSING_API_KEY",
      false
    );
  }

  const prompt = buildDiscoveryPrompt(profile, topCandidates);
  const modelsToTry = [GEMINI_DISCOVERY_MODEL, FALLBACK_DISCOVERY_MODEL];

  let response: Response | null = null;
  let usedModel = GEMINI_DISCOVERY_MODEL;

  for (const model of modelsToTry) {
    usedModel = model;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

    try {
      response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
            responseMimeType: "application/json",
            responseSchema: {
              type: "OBJECT",
              properties: {
                recommendations: {
                  type: "ARRAY",
                  items: {
                    type: "OBJECT",
                    properties: {
                      careerId: { type: "STRING" },
                      explanation: { type: "STRING" },
                      suggestedNextActions: {
                        type: "ARRAY",
                        items: { type: "STRING" },
                      },
                    },
                    required: [
                      "careerId",
                      "explanation",
                      "suggestedNextActions",
                    ],
                  },
                },
              },
              required: ["recommendations"],
            },
          },
        }),
        signal: AbortSignal.timeout(20000),
      });
    } catch (err) {
      if (model === FALLBACK_DISCOVERY_MODEL) {
        const isTimeout =
          err instanceof Error &&
          (err.name === "TimeoutError" || err.name === "AbortError");
        throw new GeminiDiscoveryError(
          isTimeout
            ? "Gemini API request timed out. Please retry."
            : "Unable to reach Gemini API. Please retry.",
          502,
          "AI_UNAVAILABLE",
          true
        );
      }
      continue;
    }

    if (response.status === 503 && model !== FALLBACK_DISCOVERY_MODEL) {
      continue;
    }
    break;
  }

  if (!response) {
    throw new GeminiDiscoveryError(
      "Unable to reach Gemini API. Please retry.",
      502,
      "AI_UNAVAILABLE",
      true
    );
  }

  if (response.status === 429) {
    throw new GeminiDiscoveryError(
      "Gemini API rate limit reached. Please wait a moment and retry.",
      429,
      "RATE_LIMITED",
      true
    );
  }

  if (!response.ok) {
    throw new GeminiDiscoveryError(
      `Gemini API returned status ${response.status}. Please retry.`,
      502,
      "AI_UNAVAILABLE",
      true
    );
  }

  const rawPayload = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const text = rawPayload.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new GeminiDiscoveryError(
      "Gemini returned an empty response. Please retry.",
      502,
      "INVALID_AI_OUTPUT",
      true
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(text);
  } catch {
    throw new GeminiDiscoveryError(
      "Gemini returned malformed JSON. Please retry.",
      502,
      "INVALID_AI_OUTPUT",
      true
    );
  }

  const validated = geminiDiscoveryResponseSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new GeminiDiscoveryError(
      "Gemini output failed schema validation. Please retry.",
      502,
      "INVALID_AI_OUTPUT",
      true
    );
  }

  const aiById = new Map(
    validated.data.recommendations.map((item) => [item.careerId, item])
  );

  const recommendations = topCandidates.map((candidate) => {
    const aiInsight = aiById.get(candidate.career.id);
    if (!aiInsight) {
      throw new GeminiDiscoveryError(
        "Gemini omitted one of the candidate career paths. Please retry.",
        502,
        "INVALID_AI_OUTPUT",
        true
      );
    }

    const relevantSkills = [
      ...candidate.compatibility.matchedCoreSkills,
      ...candidate.compatibility.matchedSecondarySkills,
    ];

    return {
      careerId: candidate.career.id,
      title: candidate.career.title,
      category: candidate.career.category,
      summary: candidate.career.summary,
      typicalTimeline: candidate.career.typicalTimeline,
      explanation: aiInsight.explanation,
      relevantSkills,
      missingSkills: candidate.compatibility.missingCoreSkills,
      suggestedNextActions: aiInsight.suggestedNextActions,
      compatibility: candidate.compatibility,
    };
  });

  return { recommendations, modelUsed: usedModel };
}
