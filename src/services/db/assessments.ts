import type {
  GradedQuestionDetail,
  SkillCompetencyResult,
} from "@/lib/assessment-engine";
import {
  CAREER_PATHS,
  getCareerPathById,
  type CareerPathDefinition,
} from "@/lib/career-paths";
import { createClient } from "@/services/db/supabase/server";
import type { StudentProfile } from "@/types/profile";

export interface SkillAssessmentRecord {
  id: string;
  userId: string;
  careerId: string;
  careerTitle: string;
  questionIds: string[];
  answers: GradedQuestionDetail[];
  overallScore: number;
  competencyResults: SkillCompetencyResult[];
  strengths: string[];
  weaknesses: string[];
  suggestedNextActions: string[];
  createdAt: string;
}

interface SkillAssessmentRow {
  id: string;
  user_id: string;
  career_id: string;
  career_title: string;
  question_ids: string[];
  answers: GradedQuestionDetail[];
  overall_score: number;
  competency_results: SkillCompetencyResult[];
  strengths: string[];
  weaknesses: string[];
  suggested_next_actions: string[];
  created_at: string;
}

function mapAssessmentRow(row: SkillAssessmentRow): SkillAssessmentRecord {
  return {
    id: row.id,
    userId: row.user_id,
    careerId: row.career_id,
    careerTitle: row.career_title,
    questionIds: row.question_ids ?? [],
    answers: row.answers ?? [],
    overallScore: row.overall_score,
    competencyResults: row.competency_results ?? [],
    strengths: row.strengths ?? [],
    weaknesses: row.weaknesses ?? [],
    suggestedNextActions: row.suggested_next_actions ?? [],
    createdAt: row.created_at,
  };
}

export function resolveCareerForAssessment(params: {
  requestedCareerId?: string | null;
  selectedCareerId?: string | null;
  profile: StudentProfile;
}): CareerPathDefinition {
  if (params.requestedCareerId) {
    const requested = getCareerPathById(params.requestedCareerId);
    if (requested) return requested;
  }

  if (params.selectedCareerId) {
    const selected = getCareerPathById(params.selectedCareerId);
    if (selected) return selected;
  }

  const targetLower = params.profile.targetCareer.trim().toLowerCase();
  const matchedByTitle = CAREER_PATHS.find(
    (c) =>
      c.title.toLowerCase() === targetLower ||
      c.title.toLowerCase().includes(targetLower) ||
      targetLower.includes(c.title.toLowerCase())
  );
  if (matchedByTitle) return matchedByTitle;

  return CAREER_PATHS[0];
}

export async function getSkillAssessmentsForUser(userId: string): Promise<{
  assessments: SkillAssessmentRecord[];
  error: string | null;
}> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("skill_assessments")
    .select(
      "id, user_id, career_id, career_title, question_ids, answers, overall_score, competency_results, strengths, weaknesses, suggested_next_actions, created_at"
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(20)
    .returns<SkillAssessmentRow[]>();

  if (error) {
    return { assessments: [], error: error.message };
  }

  return {
    assessments: (data ?? []).map(mapAssessmentRow),
    error: null,
  };
}

export async function saveSkillAssessmentForUser(params: {
  userId: string;
  careerId: string;
  careerTitle: string;
  questionIds: string[];
  answers: GradedQuestionDetail[];
  overallScore: number;
  competencyResults: SkillCompetencyResult[];
  strengths: string[];
  weaknesses: string[];
  suggestedNextActions: string[];
}): Promise<{ assessment: SkillAssessmentRecord | null; error: string | null }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("skill_assessments")
    .insert({
      user_id: params.userId,
      career_id: params.careerId,
      career_title: params.careerTitle,
      question_ids: params.questionIds,
      answers: params.answers,
      overall_score: params.overallScore,
      competency_results: params.competencyResults,
      strengths: params.strengths,
      weaknesses: params.weaknesses,
      suggested_next_actions: params.suggestedNextActions,
    })
    .select(
      "id, user_id, career_id, career_title, question_ids, answers, overall_score, competency_results, strengths, weaknesses, suggested_next_actions, created_at"
    )
    .single<SkillAssessmentRow>();

  if (error) {
    return { assessment: null, error: error.message };
  }

  return {
    assessment: mapAssessmentRow(data),
    error: null,
  };
}
