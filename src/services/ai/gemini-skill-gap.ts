import type { DeterministicSkillGapSummary } from "@/lib/skill-gap-engine";
import {
  geminiSkillGapResponseSchema,
  type GeminiSkillGapResponse,
} from "@/schemas/skill-gap";
import { GeminiDiscoveryError } from "@/services/ai/gemini-discovery";
import type { StudentProfile } from "@/types/profile";

const PRIMARY_GAP_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_GAP_MODEL = "gemini-3.8-flash";

function buildSkillGapPrompt(
  profile: StudentProfile,
  summary: DeterministicSkillGapSummary
): string {
  const focusSkills = [
    ...summary.priorityGaps,
    ...summary.unassessedSkills.filter((s) => s.tier === "core").slice(0, 3),
  ].slice(0, 10);

  return [
    "You are a practical technical career mentor.",
    "Given the student's profile and their deterministic skill gap evaluation below, write:",
    "1) A concise 2-3 sentence executive summary of their current readiness and highest-leverage focus.",
    "2) For each listed skill, explain its importance for the target career and a concrete improvement strategy tailored to their weekly learning hours and timeline.",
    "",
    "Rules:",
    "- Do NOT invent percentages or contradict the deterministic classifications.",
    "- Treat 'Unassessed' skills as needing verification rather than proven weaknesses.",
    "- Keep each importance and improvementStrategy concise (1-2 sentences each).",
    "",
    "Student Context:",
    JSON.stringify({
      education: profile.education,
      academicYear: profile.academicYear,
      weeklyLearningHours: profile.weeklyLearningHours,
      targetTimeline: profile.targetTimeline,
      targetCareer: summary.careerTitle,
      demonstratedReadinessPct: summary.demonstratedReadinessPct,
    }),
    "",
    "Skills Requiring Explanation:",
    JSON.stringify(
      focusSkills.map((s) => ({
        skill: s.skill,
        tier: s.tier,
        classification: s.classification,
        demonstratedScore: s.demonstratedScore,
        selfReported: s.selfReported,
      }))
    ),
  ].join("\n");
}

export async function generateSkillGapInsights(
  profile: StudentProfile,
  summary: DeterministicSkillGapSummary
): Promise<{ insights: GeminiSkillGapResponse; modelUsed: string }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new GeminiDiscoveryError(
      "GEMINI_API_KEY is not configured on the server.",
      503,
      "MISSING_API_KEY",
      false
    );
  }

  const prompt = buildSkillGapPrompt(profile, summary);
  const modelsToTry = [PRIMARY_GAP_MODEL, FALLBACK_GAP_MODEL];

  let response: Response | null = null;
  let usedModel = PRIMARY_GAP_MODEL;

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
                summary: { type: "STRING" },
                skillInsights: {
                  type: "ARRAY",
                  items: {
                    type: "OBJECT",
                    properties: {
                      skill: { type: "STRING" },
                      importance: { type: "STRING" },
                      improvementStrategy: { type: "STRING" },
                    },
                    required: ["skill", "importance", "improvementStrategy"],
                  },
                },
              },
              required: ["summary", "skillInsights"],
            },
          },
        }),
        signal: AbortSignal.timeout(15000),
      });
    } catch (err) {
      if (model === FALLBACK_GAP_MODEL) {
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

    if (response.status === 503 && model !== FALLBACK_GAP_MODEL) {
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

  const validated = geminiSkillGapResponseSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new GeminiDiscoveryError(
      "Gemini skill gap output failed validation. Please retry.",
      502,
      "INVALID_AI_OUTPUT",
      true
    );
  }

  return { insights: validated.data, modelUsed: usedModel };
}
