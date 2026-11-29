import type { DigitalTwinSnapshot } from "@/lib/digital-twin-engine";
import {
  DIGITAL_TWIN_GEMINI_SCHEMA,
  digitalTwinAiResponseSchema,
  type DigitalTwinData,
} from "@/schemas/digital-twin";
import { callGeminiStructured } from "@/services/ai/gemini-client";
import type { StudentProfile } from "@/types/profile";

function buildPrompt({
  profile,
  snapshot,
}: {
  profile: StudentProfile;
  snapshot?: DigitalTwinSnapshot;
}): string {
  return [
    "You are an AI that creates an evidence-grounded Career Digital Twin summary of a student.",
    "Do NOT invent assessment scores or completed milestones.",
    `Education: ${profile.education} (${profile.academicYear})`,
    `Target career: ${snapshot?.careerTitle ?? profile.targetCareer}`,
    `Weekly learning hours: ${profile.weeklyLearningHours}`,
    `Skills: ${profile.skills.join(", ") || "None specified"}`,
    `Interests: ${profile.interests.join(", ") || "None specified"}`,
    snapshot
      ? `Verified readiness: ${snapshot.verifiedReadinessPct}% (${snapshot.assessmentCoveragePct}% coverage), Roadmap progress: ${snapshot.completedMilestonesCount}/${snapshot.totalMilestonesCount} milestones (${snapshot.roadmapCompletionPct}%), Priority gaps: ${snapshot.priorityGapSkills.join(", ") || "None"}, Unassessed: ${snapshot.unassessedSkills.join(", ") || "None"}.`
      : "",
    'Return valid JSON matching: { "summary": string, "skills": string[], "projects": string[] }.',
  ]
    .filter(Boolean)
    .join("\n");
}

export async function generateDigitalTwin(params: {
  profile: StudentProfile;
  snapshot?: DigitalTwinSnapshot;
}): Promise<{ twin: DigitalTwinData; modelUsed: string }> {
  const prompt = buildPrompt(params);
  const { data, modelUsed } = await callGeminiStructured({
    prompt,
    responseSchema: DIGITAL_TWIN_GEMINI_SCHEMA as unknown as Record<string, unknown>,
    zodSchema: digitalTwinAiResponseSchema,
    temperature: 0.4,
  });

  return { twin: data, modelUsed };
}
