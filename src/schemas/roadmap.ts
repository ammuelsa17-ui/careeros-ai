import { z } from "zod";

export const geminiMilestoneSchema = z.object({
  milestoneKey: z
    .string()
    .trim()
    .min(3)
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Use lowercase kebab-case for milestoneKey."),
  weekNumber: z.number().int().min(1).max(104),
  skill: z.string().trim().min(1).max(60),
  title: z.string().trim().min(4).max(120),
  topics: z.array(z.string().trim().min(2).max(120)).min(2).max(5),
  practicalExercise: z.string().trim().min(10).max(300),
  assessmentCheckpoint: z.string().trim().min(10).max(250),
  estimatedHours: z.number().int().min(1).max(80),
});

export const geminiPhaseSchema = z.object({
  phaseNumber: z.number().int().min(1).max(6),
  phaseTitle: z.string().trim().min(3).max(100),
  phaseGoal: z.string().trim().min(10).max(250),
  milestones: z.array(geminiMilestoneSchema).min(1).max(6),
});

export const geminiRoadmapResponseSchema = z.object({
  phases: z.array(geminiPhaseSchema).min(2).max(4),
});

export const toggleMilestoneSchema = z.object({
  roadmapId: z.string().uuid("Invalid roadmap ID."),
  milestoneKey: z.string().trim().min(1).max(80),
  completed: z.boolean(),
});

export type GeminiRoadmapResponse = z.infer<typeof geminiRoadmapResponseSchema>;
export type ToggleMilestoneInput = z.infer<typeof toggleMilestoneSchema>;
