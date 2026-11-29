import { SKILL_PREREQUISITES, getVerifiedResourcesForSkill } from "@/lib/roadmap-resources";
import type { RoadmapPhase } from "@/lib/roadmap-engine";
import type { DeterministicSkillGapSummary } from "@/lib/skill-gap-engine";
import { geminiRoadmapResponseSchema } from "@/schemas/roadmap";
import { GeminiDiscoveryError } from "@/services/ai/gemini-discovery";
import type { StudentProfile } from "@/types/profile";

const PRIMARY_ROADMAP_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_ROADMAP_MODEL = "gemini-3.8-flash";

function buildRoadmapPrompt(params: {
  profile: StudentProfile;
  gapSummary: DeterministicSkillGapSummary;
  completedMilestoneKeys: string[];
}): string {
  const { profile, gapSummary, completedMilestoneKeys } = params;

  return [
    "You are an expert technical curriculum designer for university students.",
    "Generate a personalised, prerequisite-aware learning roadmap in structured JSON.",
    "",
    "Strict Rules:",
    "- Organize into 2 to 4 phases (Foundations -> Core Gap Closure -> Applied Integration).",
    "- Each phase has 1 to 3 weekly milestones (total 4 to 8 milestones).",
    "- Each milestone MUST have a stable lowercase kebab-case `milestoneKey` (e.g., `sql-query-foundations`, `react-state-patterns`).",
    `- Each milestone's estimatedHours MUST NOT exceed ${profile.weeklyLearningHours} hours/week.`,
    "- Respect prerequisite order: foundational/missing skills before advanced frameworks.",
    "- Do NOT include any URLs in your response; curated resources are attached server-side.",
    "- If completedMilestoneKeys are provided, preserve those exact milestoneKeys if still relevant or focus remaining milestones on unresolved gaps.",
    "",
    "Prerequisite Reference:",
    JSON.stringify(SKILL_PREREQUISITES),
    "",
    "Student Profile:",
    JSON.stringify({
      education: profile.education,
      academicYear: profile.academicYear,
      weeklyLearningHours: profile.weeklyLearningHours,
      targetTimeline: profile.targetTimeline,
      selfReportedSkills: profile.skills,
    }),
    "",
    "Target Career & Skill Gaps:",
    JSON.stringify({
      careerId: gapSummary.careerId,
      careerTitle: gapSummary.careerTitle,
      demonstratedReadinessPct: gapSummary.demonstratedReadinessPct,
      priorityGaps: gapSummary.priorityGaps.map((g) => ({
        skill: g.skill,
        tier: g.tier,
        classification: g.classification,
        demonstratedScore: g.demonstratedScore,
      })),
      unassessedCoreSkills: gapSummary.unassessedSkills
        .filter((u) => u.tier === "core")
        .map((u) => u.skill),
      completedMilestoneKeys,
    }),
  ].join("\n");
}

export async function generateAdaptiveRoadmap(params: {
  profile: StudentProfile;
  gapSummary: DeterministicSkillGapSummary;
  completedMilestoneKeys: string[];
}): Promise<{ phases: RoadmapPhase[]; modelUsed: string }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new GeminiDiscoveryError(
      "GEMINI_API_KEY is not configured on the server.",
      503,
      "MISSING_API_KEY",
      false
    );
  }

  const prompt = buildRoadmapPrompt(params);
  const modelsToTry = [PRIMARY_ROADMAP_MODEL, FALLBACK_ROADMAP_MODEL];

  let response: Response | null = null;
  let usedModel = PRIMARY_ROADMAP_MODEL;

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
                phases: {
                  type: "ARRAY",
                  items: {
                    type: "OBJECT",
                    properties: {
                      phaseNumber: { type: "INTEGER" },
                      phaseTitle: { type: "STRING" },
                      phaseGoal: { type: "STRING" },
                      milestones: {
                        type: "ARRAY",
                        items: {
                          type: "OBJECT",
                          properties: {
                            milestoneKey: { type: "STRING" },
                            weekNumber: { type: "INTEGER" },
                            skill: { type: "STRING" },
                            title: { type: "STRING" },
                            topics: {
                              type: "ARRAY",
                              items: { type: "STRING" },
                            },
                            practicalExercise: { type: "STRING" },
                            assessmentCheckpoint: { type: "STRING" },
                            estimatedHours: { type: "INTEGER" },
                          },
                          required: [
                            "milestoneKey",
                            "weekNumber",
                            "skill",
                            "title",
                            "topics",
                            "practicalExercise",
                            "assessmentCheckpoint",
                            "estimatedHours",
                          ],
                        },
                      },
                    },
                    required: [
                      "phaseNumber",
                      "phaseTitle",
                      "phaseGoal",
                      "milestones",
                    ],
                  },
                },
              },
              required: ["phases"],
            },
          },
        }),
        signal: AbortSignal.timeout(20000),
      });
    } catch (err) {
      if (model === FALLBACK_ROADMAP_MODEL) {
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

    if (response.status === 503 && model !== FALLBACK_ROADMAP_MODEL) {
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

  if (
    parsedJson &&
    typeof parsedJson === "object" &&
    "phases" in parsedJson &&
    Array.isArray((parsedJson as { phases?: unknown }).phases)
  ) {
    for (const phase of (parsedJson as { phases: Array<{ milestones?: Array<{ milestoneKey?: unknown }> }> }).phases) {
      if (Array.isArray(phase?.milestones)) {
        for (const m of phase.milestones) {
          if (typeof m?.milestoneKey === "string") {
            m.milestoneKey = m.milestoneKey
              .trim()
              .toLowerCase()
              .replace(/[^a-z0-9-]+/g, "-")
              .replace(/^-+|-+$/g, "");
          }
        }
      }
    }
  }

  const validated = geminiRoadmapResponseSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new GeminiDiscoveryError(
      "Gemini roadmap output failed schema validation. Please retry.",
      502,
      "INVALID_AI_OUTPUT",
      true
    );
  }

  const phases: RoadmapPhase[] = validated.data.phases.map((phase) => ({
    phaseNumber: phase.phaseNumber,
    phaseTitle: phase.phaseTitle,
    phaseGoal: phase.phaseGoal,
    milestones: phase.milestones.map((m) => ({
      ...m,
      resources: getVerifiedResourcesForSkill(m.skill),
    })),
  }));

  return { phases, modelUsed: usedModel };
}
