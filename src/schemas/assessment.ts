import { z } from "zod";
import { ASSESSMENT_QUESTION_BANK } from "@/lib/assessment-bank";
import { CAREER_PATHS } from "@/lib/career-paths";

const VALID_CAREER_IDS = new Set(CAREER_PATHS.map((c) => c.id));
const VALID_QUESTION_IDS = new Set(ASSESSMENT_QUESTION_BANK.map((q) => q.id));

export const assessmentResponseItemSchema = z.object({
  questionId: z
    .string()
    .refine((id) => VALID_QUESTION_IDS.has(id), "Invalid question ID."),
  selectedOptionIndex: z.number().int().min(0).max(3),
});

export const submitAssessmentSchema = z.object({
  careerId: z
    .string()
    .refine((id) => VALID_CAREER_IDS.has(id), "Invalid career path ID."),
  responses: z
    .array(assessmentResponseItemSchema)
    .min(1, "Answer at least one question before submitting.")
    .max(20)
    .refine(
      (items) => new Set(items.map((item) => item.questionId)).size === items.length,
      "Duplicate question IDs are not permitted."
    ),
});

export type SubmitAssessmentInput = z.infer<typeof submitAssessmentSchema>;
