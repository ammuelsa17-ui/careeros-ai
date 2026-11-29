import {
  PROJECT_RECOMMENDATIONS_SCHEMA,
  projectRecommendationsResponseSchema,
  type ProjectRecommendationItem,
} from "@/schemas/project-recommendations";
import { callGeminiStructured } from "@/services/ai/gemini-client";
import type { StudentProfile } from "@/types/profile";

function buildPrompt({
  profile,
  interests,
}: {
  profile: StudentProfile;
  interests: string[];
}): string {
  return [
    "You are an expert career advisor. Generate a personalised list of project recommendations for a student.",
    "Provide 3-5 project ideas that align with the student's education, skills, interests, target career, and weekly learning capacity.",
    `Target career: ${profile.targetCareer}`,
    `Education: ${profile.education} (${profile.academicYear})`,
    `Weekly learning hours: ${profile.weeklyLearningHours}`,
    `Skills: ${profile.skills.join(", ") || "None specified"}`,
    `Interests: ${interests.join(", ") || "None specified"}`,
    "Return JSON matching: { projects: [{ projectTitle, description, estimatedHours, relevanceScore }] }.",
  ].join("\n");
}

export async function generateProjectRecommendations(params: {
  profile: StudentProfile;
  interests: string[];
}): Promise<{ projects: ProjectRecommendationItem[]; modelUsed: string }> {
  const prompt = buildPrompt(params);
  const { data, modelUsed } = await callGeminiStructured({
    prompt,
    responseSchema: PROJECT_RECOMMENDATIONS_SCHEMA as unknown as Record<string, unknown>,
    zodSchema: projectRecommendationsResponseSchema,
    temperature: 0.4,
  });

  return { projects: data.projects, modelUsed };
}
