import { createHash } from "node:crypto";
import type { PersistedRoadmapData } from "@/lib/roadmap-engine";
import type { SkillAssessmentRecord } from "@/services/db/assessments";
import { createClient } from "@/services/db/supabase/server";
import type { StudentProfile } from "@/types/profile";

export interface LearningRoadmapRecord {
  id: string;
  userId: string;
  version: number;
  careerId: string;
  inputSignature: string;
  roadmapData: PersistedRoadmapData;
  completedMilestoneKeys: string[];
  modelUsed: string;
  createdAt: string;
  updatedAt: string;
}

interface LearningRoadmapRow {
  id: string;
  user_id: string;
  version: number;
  career_id: string;
  input_signature: string;
  roadmap_data: PersistedRoadmapData;
  completed_milestone_keys: string[];
  model_used: string;
  created_at: string;
  updated_at: string;
}

export function computeRoadmapInputSignature(params: {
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
    assessmentScore: params.latestAssessment?.overallScore ?? null,
  });
  return createHash("sha256").update(canonical).digest("hex");
}

function mapRoadmapRow(row: LearningRoadmapRow): LearningRoadmapRecord {
  return {
    id: row.id,
    userId: row.user_id,
    version: row.version,
    careerId: row.career_id,
    inputSignature: row.input_signature,
    roadmapData: row.roadmap_data,
    completedMilestoneKeys: row.completed_milestone_keys ?? [],
    modelUsed: row.model_used,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getRoadmapHistoryForUser(userId: string): Promise<{
  roadmaps: LearningRoadmapRecord[];
  error: string | null;
}> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("learning_roadmaps")
    .select(
      "id, user_id, version, career_id, input_signature, roadmap_data, completed_milestone_keys, model_used, created_at, updated_at"
    )
    .eq("user_id", userId)
    .order("version", { ascending: false })
    .limit(10)
    .returns<LearningRoadmapRow[]>();

  if (error) {
    return { roadmaps: [], error: error.message };
  }

  return {
    roadmaps: (data ?? []).map(mapRoadmapRow),
    error: null,
  };
}

export async function createRoadmapVersionForUser(params: {
  userId: string;
  version: number;
  careerId: string;
  inputSignature: string;
  roadmapData: PersistedRoadmapData;
  completedMilestoneKeys: string[];
  modelUsed: string;
}): Promise<{ roadmap: LearningRoadmapRecord | null; error: string | null }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("learning_roadmaps")
    .insert({
      user_id: params.userId,
      version: params.version,
      career_id: params.careerId,
      input_signature: params.inputSignature,
      roadmap_data: params.roadmapData,
      completed_milestone_keys: params.completedMilestoneKeys,
      model_used: params.modelUsed,
    })
    .select(
      "id, user_id, version, career_id, input_signature, roadmap_data, completed_milestone_keys, model_used, created_at, updated_at"
    )
    .single<LearningRoadmapRow>();

  if (error) {
    return { roadmap: null, error: error.message };
  }

  return {
    roadmap: mapRoadmapRow(data),
    error: null,
  };
}

export async function toggleMilestoneCompletionForUser(params: {
  userId: string;
  roadmapId: string;
  milestoneKey: string;
  completed: boolean;
}): Promise<{ completedMilestoneKeys: string[] | null; error: string | null }> {
  const supabase = await createClient();
  const { data: existing, error: fetchError } = await supabase
    .from("learning_roadmaps")
    .select("completed_milestone_keys")
    .eq("id", params.roadmapId)
    .eq("user_id", params.userId)
    .single<{ completed_milestone_keys: string[] }>();

  if (fetchError || !existing) {
    return {
      completedMilestoneKeys: null,
      error: fetchError?.message ?? "Roadmap version not found.",
    };
  }

  const currentSet = new Set(existing.completed_milestone_keys ?? []);
  if (params.completed) {
    currentSet.add(params.milestoneKey);
  } else {
    currentSet.delete(params.milestoneKey);
  }
  const updatedKeys = Array.from(currentSet);

  const { error: updateError } = await supabase
    .from("learning_roadmaps")
    .update({ completed_milestone_keys: updatedKeys })
    .eq("id", params.roadmapId)
    .eq("user_id", params.userId);

  if (updateError) {
    return { completedMilestoneKeys: null, error: updateError.message };
  }

  return { completedMilestoneKeys: updatedKeys, error: null };
}

export function selectLatestRoadmapForCareer(
  roadmaps: LearningRoadmapRecord[],
  careerId: string
): LearningRoadmapRecord | null {
  return roadmaps.find((r) => r.careerId === careerId) ?? null;
}
