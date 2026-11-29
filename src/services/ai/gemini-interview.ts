import { z } from "zod";
import {
  INTERVIEW_GEMINI_SCHEMA,
  interviewAiResponseSchema,
  type InterviewData,
} from "@/schemas/interview";
import { callGeminiStructured } from "@/services/ai/gemini-client";
import type { StudentProfile } from "@/types/profile";

function buildPrompt({
  profile,
  targetRole,
  targetCompany,
  priorityGapSkills,
  unassessedSkills,
}: {
  profile: StudentProfile;
  targetRole?: string;
  targetCompany?: string;
  priorityGapSkills?: string[];
  unassessedSkills?: string[];
}): string {
  const roleLabel = targetRole?.trim() || profile.targetCareer;
  const companyLine = targetCompany?.trim()
    ? `Target company context (user-specified): ${targetCompany.trim()}`
    : "Target company: General industry preparation (no specific company specified)";

  return [
    "You are CareerOS AI's Placement Readiness coach. Generate structured interview & placement preparation guidance.",
    "STRICT HONESTY RULES:",
    "- Do NOT claim verified internal company recruitment requirements, placement probabilities, partnerships, or human mentorship.",
    "- Frame recruitmentStages as general industry interview stage preparation guidance.",
    `Target role: ${roleLabel}`,
    companyLine,
    `Education: ${profile.education} (${profile.academicYear})`,
    `Verified/reported skills: ${profile.skills.join(", ") || "None specified"}`,
    `Priority skill gaps to reinforce: ${priorityGapSkills?.join(", ") || "None"}`,
    `Unassessed skills (not yet verified): ${unassessedSkills?.join(", ") || "None"}`,
    "Return JSON with: title (string), recruitmentStages (3-4 general stage prep bullets), technicalQuestions (4-5 role-relevant questions), behavioralQuestions (3-4 STAR-style questions), preparationStrategies (3-4 actionable strategies).",
  ].join("\n");
}

export async function generateInterview(params: {
  profile: StudentProfile;
  targetRole?: string;
  targetCompany?: string;
  priorityGapSkills?: string[];
  unassessedSkills?: string[];
}): Promise<{ interview: InterviewData; modelUsed: string }> {
  const prompt = buildPrompt(params);
  const { data, modelUsed } = await callGeminiStructured({
    prompt,
    responseSchema: INTERVIEW_GEMINI_SCHEMA as unknown as Record<string, unknown>,
    zodSchema: interviewAiResponseSchema,
    temperature: 0.4,
  });

  return { interview: data, modelUsed };
}

const ANSWER_EVAL_GEMINI_SCHEMA = {
  type: "OBJECT",
  properties: {
    strengths: { type: "ARRAY", items: { type: "STRING" } },
    missingConcepts: { type: "ARRAY", items: { type: "STRING" } },
    improvementSuggestions: { type: "ARRAY", items: { type: "STRING" } },
    illustrativeModelAnswer: { type: "STRING" },
  },
  required: [
    "strengths",
    "missingConcepts",
    "improvementSuggestions",
    "illustrativeModelAnswer",
  ],
} as const;

export const answerEvaluationResponseSchema = z.object({
  strengths: z.array(z.string().trim().min(1)).min(1),
  missingConcepts: z.array(z.string().trim().min(1)),
  improvementSuggestions: z.array(z.string().trim().min(1)).min(1),
  illustrativeModelAnswer: z.string().trim().min(1),
});

export type AnswerEvaluationResult = z.infer<
  typeof answerEvaluationResponseSchema
>;

export async function evaluateInterviewAnswer(params: {
  question: string;
  answer: string;
  targetRole: string;
}): Promise<{ evaluation: AnswerEvaluationResult; modelUsed: string }> {
  const prompt = [
    "You are an advisory interview coach for CareerOS AI.",
    `Target role: ${params.targetRole}`,
    `Interview question: ${params.question}`,
    `Student answer: ${params.answer}`,
    "Provide constructive, honest, advisory feedback.",
    "Return JSON with: strengths (array of strings), missingConcepts (array of strings), improvementSuggestions (array of strings), illustrativeModelAnswer (concise example strong answer).",
  ].join("\n");

  const { data, modelUsed } = await callGeminiStructured({
    prompt,
    responseSchema: ANSWER_EVAL_GEMINI_SCHEMA as unknown as Record<string, unknown>,
    zodSchema: answerEvaluationResponseSchema,
    temperature: 0.3,
  });

  return { evaluation: data, modelUsed };
}
