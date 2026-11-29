import { z } from "zod";
import { CAREER_PATHS } from "@/lib/career-paths";

const VALID_CAREER_IDS = new Set(CAREER_PATHS.map((c) => c.id));

export const geminiRecommendationItemSchema = z.object({
  careerId: z
    .string()
    .refine((id) => VALID_CAREER_IDS.has(id), "Unknown career path ID."),
  explanation: z
    .string()
    .trim()
    .min(20, "Explanation is too short.")
    .max(600, "Explanation is too long."),
  suggestedNextActions: z
    .array(z.string().trim().min(5).max(200))
    .min(2)
    .max(4),
});

export const geminiDiscoveryResponseSchema = z.object({
  recommendations: z
    .array(geminiRecommendationItemSchema)
    .length(3, "Expected exactly 3 career recommendations."),
});

export const compatibilityBreakdownSchema = z.object({
  skillScore: z.number().int().min(0).max(55),
  interestScore: z.number().int().min(0).max(30),
  aspirationScore: z.number().int().min(0).max(15),
  totalScore: z.number().int().min(0).max(100),
  matchedCoreSkills: z.array(z.string()),
  matchedSecondarySkills: z.array(z.string()),
  missingCoreSkills: z.array(z.string()),
  matchedInterests: z.array(z.string()),
  isAspirationMatch: z.boolean(),
});

export const persistedRecommendationSchema = z.object({
  careerId: z.string(),
  title: z.string(),
  category: z.string(),
  summary: z.string(),
  typicalTimeline: z.string(),
  explanation: z.string(),
  relevantSkills: z.array(z.string()),
  missingSkills: z.array(z.string()),
  suggestedNextActions: z.array(z.string()),
  compatibility: compatibilityBreakdownSchema,
});

export const selectCareerSchema = z.object({
  careerId: z
    .string()
    .refine((id) => VALID_CAREER_IDS.has(id), "Invalid career selection."),
});

export type PersistedCareerRecommendation = z.infer<
  typeof persistedRecommendationSchema
>;
