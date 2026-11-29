import { z } from "zod";

export const INTERVIEW_GEMINI_SCHEMA = {
  type: "OBJECT",
  properties: {
    title: { type: "STRING" },
    recruitmentStages: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
    technicalQuestions: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
    behavioralQuestions: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
    preparationStrategies: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
  },
  required: [
    "title",
    "recruitmentStages",
    "technicalQuestions",
    "behavioralQuestions",
    "preparationStrategies",
  ],
} as const;

export const interviewAiResponseSchema = z.object({
  title: z.string().trim().min(1),
  recruitmentStages: z.array(z.string().trim().min(1)).min(1),
  technicalQuestions: z.array(z.string().trim().min(1)).min(1),
  behavioralQuestions: z.array(z.string().trim().min(1)).min(1),
  preparationStrategies: z.array(z.string().trim().min(1)).min(1),
});

export type InterviewData = z.infer<typeof interviewAiResponseSchema>;

export interface PersistedInterviewPayload {
  targetCompany?: string;
  targetRole?: string;
  inputSignature?: string;
  recruitmentStages: string[];
  technicalQuestions: string[];
  behavioralQuestions: string[];
  preparationStrategies: string[];
}
