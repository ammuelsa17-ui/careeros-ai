import {
  DIGITAL_TWIN_GEMINI_SCHEMA,
  digitalTwinAiResponseSchema,
  type DigitalTwinData,
} from "@/schemas/digital-twin";
import { callGeminiStructured } from "@/services/ai/gemini-client";
import type { StudentProfile } from "@/types/profile";

function buildPrompt({ profile }: { profile: StudentProfile }): string {
  return [
    "You are an AI that creates a career digital twin summary of a student for career planning.",
    `Education: ${profile.education} (${profile.academicYear})`,
    `Target career: ${profile.targetCareer}`,
    `Weekly learning hours: ${profile.weeklyLearningHours}`,
    `Skills: ${profile.skills.join(", ") || "None specified"}`,
    `Interests: ${profile.interests.join(", ") || "None specified"}`,
    'Return valid JSON matching: { "summary": string, "skills": string[], "projects": string[] }.',
  ].join("\n");
}

export async function generateDigitalTwin(params: {
  profile: StudentProfile;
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
