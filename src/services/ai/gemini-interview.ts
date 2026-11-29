import {
  INTERVIEW_GEMINI_SCHEMA,
  interviewAiResponseSchema,
  type InterviewData,
} from "@/schemas/interview";
import { callGeminiStructured } from "@/services/ai/gemini-client";
import type { StudentProfile } from "@/types/profile";

function buildPrompt({ profile }: { profile: StudentProfile }): string {
  return [
    "You are an AI interview coach. Generate a targeted mock interview for the student based on their target career, education, and current skills.",
    `Target career: ${profile.targetCareer}`,
    `Education: ${profile.education} (${profile.academicYear})`,
    `Skills: ${profile.skills.join(", ") || "None specified"}`,
    `Interests: ${profile.interests.join(", ") || "None specified"}`,
    "Generate 5-8 realistic technical and behavioral interview questions.",
    'Return valid JSON matching: { "title": string, "questions": string[] }.',
  ].join("\n");
}

export async function generateInterview(params: {
  profile: StudentProfile;
}): Promise<{ interview: InterviewData; modelUsed: string }> {
  const prompt = buildPrompt(params);
  const { data, modelUsed } = await callGeminiStructured({
    prompt,
    responseSchema: INTERVIEW_GEMINI_SCHEMA as unknown as Record<string, unknown>,
    zodSchema: interviewAiResponseSchema,
    temperature: 0.4,
  });

  return { interview: data, modelUsed };
}
