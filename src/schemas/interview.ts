import { z } from "zod";

export const INTERVIEW_GEMINI_SCHEMA = {
  type: "OBJECT",
  properties: {
    title: { type: "STRING" },
    questions: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
  },
  required: ["title", "questions"],
} as const;

export const interviewAiResponseSchema = z.object({
  title: z.string().trim().min(1),
  questions: z.array(z.string().trim().min(1)).min(1),
});

export type InterviewData = z.infer<typeof interviewAiResponseSchema>;
