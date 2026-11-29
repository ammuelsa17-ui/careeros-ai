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
  careerTitle,
  priorityGapSkills,
}: {
  profile: StudentProfile;
  interests: string[];
  careerTitle?: string;
  priorityGapSkills?: string[];
}): string {
  return [
    "You are an expert career advisor. Generate 3-4 practical portfolio project recommendations for a student.",
    "Connect each project directly to the student's actual priority skill gaps, target role, interests, and weekly learning capacity.",
    `Target role: ${careerTitle ?? profile.targetCareer}`,
    `Priority skill gaps to close: ${priorityGapSkills?.join(", ") || "None identified yet"}`,
    `Education: ${profile.education} (${profile.academicYear})`,
    `Weekly learning hours: ${profile.weeklyLearningHours}`,
    `Current skills: ${profile.skills.join(", ") || "None specified"}`,
    `Interests: ${interests.join(", ") || "None specified"}`,
    "For each project include: projectTitle, description, targetSkillGaps (skills from gaps/role), prerequisites (2-3 items), milestones (3 implementation steps), deliverables (2-3 concrete outputs), portfolioRelevance (1 sentence on why it helps for the target role), estimatedHours, relevanceScore (0-100).",
  ].join("\n");
}

export async function generateProjectRecommendations(params: {
  profile: StudentProfile;
  interests: string[];
  careerTitle?: string;
  priorityGapSkills?: string[];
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
