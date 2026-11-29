import { z } from "zod";

export const PROJECT_RECOMMENDATIONS_SCHEMA = {
  type: "OBJECT",
  properties: {
    projects: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          projectTitle: { type: "STRING" },
          description: { type: "STRING" },
          targetSkillGaps: { type: "ARRAY", items: { type: "STRING" } },
          prerequisites: { type: "ARRAY", items: { type: "STRING" } },
          milestones: { type: "ARRAY", items: { type: "STRING" } },
          deliverables: { type: "ARRAY", items: { type: "STRING" } },
          portfolioRelevance: { type: "STRING" },
          estimatedHours: { type: "INTEGER" },
          relevanceScore: { type: "INTEGER" },
        },
        required: [
          "projectTitle",
          "description",
          "targetSkillGaps",
          "prerequisites",
          "milestones",
          "deliverables",
          "portfolioRelevance",
          "estimatedHours",
          "relevanceScore",
        ],
      },
    },
  },
  required: ["projects"],
} as const;

export const projectRecommendationItemSchema = z.object({
  projectTitle: z.string().trim().min(1),
  description: z.string().trim().min(1),
  targetSkillGaps: z.array(z.string().trim().min(1)).default([]),
  prerequisites: z.array(z.string().trim().min(1)).default([]),
  milestones: z.array(z.string().trim().min(1)).default([]),
  deliverables: z.array(z.string().trim().min(1)).default([]),
  portfolioRelevance: z.string().trim().default(""),
  estimatedHours: z.number().int().min(1).max(500),
  relevanceScore: z.number().int().min(0).max(100),
});

export const projectRecommendationsResponseSchema = z.object({
  projects: z.array(projectRecommendationItemSchema).min(1),
});

export type ProjectRecommendationItem = z.infer<
  typeof projectRecommendationItemSchema
>;

export interface PersistedProjectRecommendations {
  inputSignature?: string;
  projects: ProjectRecommendationItem[];
}
