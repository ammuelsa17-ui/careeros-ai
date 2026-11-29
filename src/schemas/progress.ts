import { z } from "zod";

export const PROGRESS_GEMINI_SCHEMA = {
  type: "OBJECT",
  properties: {
    summary: { type: "STRING" },
    nextSteps: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
  },
  required: ["summary", "nextSteps"],
} as const;

export const progressAiResponseSchema = z.object({
  summary: z.string().trim().min(1),
  nextSteps: z.array(z.string().trim().min(1)).min(1),
});

export interface ProgressSummary {
  summary: string;
  milestonesCompleted: string[];
  nextSteps: string[];
  completedCount: number;
  totalMilestones: number;
  completionPercentage: number;
  inputSignature?: string;
}
