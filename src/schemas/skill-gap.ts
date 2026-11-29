import { z } from "zod";

export const geminiSkillGapInsightSchema = z.object({
  skill: z.string().trim().min(1),
  importance: z.string().trim().min(15).max(350),
  improvementStrategy: z.string().trim().min(15).max(400),
});

export const geminiSkillGapResponseSchema = z.object({
  summary: z.string().trim().min(20).max(600),
  skillInsights: z.array(geminiSkillGapInsightSchema).min(1).max(12),
});

export type GeminiSkillGapInsight = z.infer<typeof geminiSkillGapInsightSchema>;
export type GeminiSkillGapResponse = z.infer<typeof geminiSkillGapResponseSchema>;
