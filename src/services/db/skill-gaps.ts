import { createHash } from "node:crypto";
import type { DeterministicSkillGapSummary } from "@/lib/skill-gap-engine";
import type { GeminiSkillGapInsight } from "@/schemas/skill-gap";
import type { SkillAssessmentRecord } from "@/services/db/assessments";
import { createClient } from "@/services/db/supabase/server";
import type { StudentProfile } from "@/types/profile";

export interface PersistedSkillGapData {
  summary: string;
  deterministic: DeterministicSkillGapSummary;
  skillInsights: GeminiSkillGapInsight[];
}

export interface SkillGapAnalysisRecord {
  userId: string;
  careerId: string;
  inputSignature: string;
  analysisData: PersistedSkillGapData;
  modelUsed: string;
  generatedAt: string;
  updatedAt: string;
}

interface SkillGapAnalysisRow {
  user_id: string;
  career_id: string;
  input_signature: string;
  analysis_data: PersistedSkillGapData;
  model_used: string;
  generated_at: string;
  updated_at: string;
}

export function computeGapInputSignature(params: {
  careerId: string;
  profile: StudentProfile;
  latestAssessment: SkillAssessmentRecord | null;
}): string {
  const canonical = JSON.stringify({
    careerId: params.careerId,
    skills: [...params.profile.skills].map((s) => s.trim().toLowerCase()).sort(),
    weeklyLearningHours: params.profile.weeklyLearningHours,
    targetTimeline: params.profile.targetTimeline,
    assessmentId: params.latestAssessment?.id ?? null,
    assessmentCreatedAt: params.latestAssessment?.createdAt ?? null,
    assessmentScore: params.latestAssessment?.overallScore ?? null,
  });
  return createHash("sha256").update(canonical).digest("hex");
}

function mapSkillGapRow(row: SkillGapAnalysisRow): SkillGapAnalysisRecord {
  return {
    userId: row.user_id,
    careerId: row.career_id,
    inputSignature: row.input_signature,
    analysisData: row.analysis_data,
    modelUsed: row.model_used,
    generatedAt: row.generated_at,
    updatedAt: row.updated_at,
  };
}

export async function getSkillGapAnalysisForUser(userId: string): Promise<{
  analysis: SkillGapAnalysisRecord | null;
  error: string | null;
}> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("skill_gap_analyses")
    .select(
      "user_id, career_id, input_signature, analysis_data, model_used, generated_at, updated_at"
    )
    .eq("user_id", userId)
    .maybeSingle<SkillGapAnalysisRow>();

  if (error) {
    return { analysis: null, error: error.message };
  }

  return {
    analysis: data ? mapSkillGapRow(data) : null,
    error: null,
  };
}

export async function saveSkillGapAnalysisForUser(params: {
  userId: string;
  careerId: string;
  inputSignature: string;
  analysisData: PersistedSkillGapData;
  modelUsed: string;
}): Promise<{ analysis: SkillGapAnalysisRecord | null; error: string | null }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("skill_gap_analyses")
    .upsert(
      {
        user_id: params.userId,
        career_id: params.careerId,
        input_signature: params.inputSignature,
        analysis_data: params.analysisData,
        model_used: params.modelUsed,
        generated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    )
    .select(
      "user_id, career_id, input_signature, analysis_data, model_used, generated_at, updated_at"
    )
    .single<SkillGapAnalysisRow>();

  if (error) {
    return { analysis: null, error: error.message };
  }

  return {
    analysis: mapSkillGapRow(data),
    error: null,
  };
}
