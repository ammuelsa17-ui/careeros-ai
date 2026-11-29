import {
  calculateRoadmapProgress,
  type DeterministicRoadmapProgress,
} from "@/lib/progress-engine";
import {
  PROGRESS_GEMINI_SCHEMA,
  progressAiResponseSchema,
  type ProgressSummary,
} from "@/schemas/progress";
import { callGeminiStructured } from "@/services/ai/gemini-client";
import type { LearningRoadmapRecord } from "@/services/db/roadmaps";
import type { StudentProfile } from "@/types/profile";

function buildPrompt(params: {
  profile: StudentProfile;
  roadmapProgress: DeterministicRoadmapProgress;
}): string {
  const { profile, roadmapProgress } = params;
  const completedList =
    roadmapProgress.completedMilestones.length > 0
      ? roadmapProgress.completedMilestones
          .map((m) => `- Week ${m.weekNumber}: ${m.title} (${m.skill})`)
          .join("\n")
      : "None completed yet.";

  const pendingList =
    roadmapProgress.pendingMilestones.length > 0
      ? roadmapProgress.pendingMilestones
          .slice(0, 5)
          .map((m) => `- Week ${m.weekNumber}: ${m.title} (${m.skill}, ${m.estimatedHours}h)`)
          .join("\n")
      : "No pending milestones.";

  return [
    "You are an AI career coach. Generate a concise progress summary and concrete next steps for the student based ONLY on their verified completed roadmap milestones and remaining roadmap milestones.",
    "Do NOT invent completed milestones or achievements that are not listed below.",
    `Target career: ${profile.targetCareer}`,
    `Weekly learning hours: ${profile.weeklyLearningHours}`,
    `Current completion: ${roadmapProgress.completedCount}/${roadmapProgress.totalMilestones} milestones (${roadmapProgress.completionPercentage}%)`,
    "",
    "Verified Completed Milestones:",
    completedList,
    "",
    "Upcoming Pending Milestones:",
    pendingList,
    "",
    'Return valid JSON matching: { "summary": string, "nextSteps": string[] }.',
  ].join("\n");
}

export async function generateProgressTracking(params: {
  profile: StudentProfile;
  roadmap: Pick<LearningRoadmapRecord, "roadmapData" | "completedMilestoneKeys"> | null;
}): Promise<{ progress: ProgressSummary; modelUsed: string }> {
  const roadmapProgress = calculateRoadmapProgress(params.roadmap);
  const prompt = buildPrompt({
    profile: params.profile,
    roadmapProgress,
  });

  const { data, modelUsed } = await callGeminiStructured({
    prompt,
    responseSchema: PROGRESS_GEMINI_SCHEMA as unknown as Record<string, unknown>,
    zodSchema: progressAiResponseSchema,
    temperature: 0.3,
  });

  return {
    progress: {
      summary: data.summary,
      milestonesCompleted: roadmapProgress.milestonesCompleted,
      nextSteps: data.nextSteps,
      completedCount: roadmapProgress.completedCount,
      totalMilestones: roadmapProgress.totalMilestones,
      completionPercentage: roadmapProgress.completionPercentage,
    },
    modelUsed,
  };
}
