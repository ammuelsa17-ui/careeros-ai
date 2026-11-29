import { createHash } from "node:crypto";
import { getCareerPathById } from "@/lib/career-paths";
import {
  persistedRecommendationSchema,
  type PersistedCareerRecommendation,
} from "@/schemas/career-discovery";
import { createClient } from "@/services/db/supabase/server";
import type { StudentProfile } from "@/types/profile";

export interface CareerDiscoveryRecord {
  userId: string;
  profileSignature: string;
  selectedCareerId: string | null;
  recommendations: PersistedCareerRecommendation[];
  modelUsed: string;
  generatedAt: string;
  updatedAt: string;
}

interface CareerDiscoveryRow {
  user_id: string;
  profile_signature: string;
  selected_career_id: string | null;
  recommendations: unknown;
  model_used: string;
  generated_at: string;
  updated_at: string;
}

export function computeProfileSignature(profile: StudentProfile): string {
  const canonical = JSON.stringify({
    education: profile.education.trim(),
    academicYear: profile.academicYear.trim(),
    skills: [...profile.skills].map((s) => s.trim().toLowerCase()).sort(),
    interests: [...profile.interests].map((i) => i.trim().toLowerCase()).sort(),
    targetCareer: profile.targetCareer.trim().toLowerCase(),
    weeklyLearningHours: profile.weeklyLearningHours,
    targetTimeline: profile.targetTimeline.trim(),
  });
  return createHash("sha256").update(canonical).digest("hex");
}

function mapDiscoveryRow(row: CareerDiscoveryRow): CareerDiscoveryRecord {
  const parsedRecs = persistedRecommendationSchema
    .array()
    .safeParse(row.recommendations);

  return {
    userId: row.user_id,
    profileSignature: row.profile_signature,
    selectedCareerId: row.selected_career_id,
    recommendations: parsedRecs.success ? parsedRecs.data : [],
    modelUsed: row.model_used,
    generatedAt: row.generated_at,
    updatedAt: row.updated_at,
  };
}

export async function getCareerDiscoveryForUser(userId: string): Promise<{
  discovery: CareerDiscoveryRecord | null;
  error: string | null;
}> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("career_discoveries")
    .select(
      "user_id, profile_signature, selected_career_id, recommendations, model_used, generated_at, updated_at"
    )
    .eq("user_id", userId)
    .maybeSingle<CareerDiscoveryRow>();

  if (error) {
    return { discovery: null, error: error.message };
  }

  return {
    discovery: data ? mapDiscoveryRow(data) : null,
    error: null,
  };
}

export async function saveCareerDiscoveryForUser(params: {
  userId: string;
  profileSignature: string;
  recommendations: PersistedCareerRecommendation[];
  modelUsed: string;
  selectedCareerId?: string | null;
}): Promise<{ discovery: CareerDiscoveryRecord | null; error: string | null }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("career_discoveries")
    .upsert(
      {
        user_id: params.userId,
        profile_signature: params.profileSignature,
        recommendations: params.recommendations,
        model_used: params.modelUsed,
        selected_career_id: params.selectedCareerId ?? null,
        generated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    )
    .select(
      "user_id, profile_signature, selected_career_id, recommendations, model_used, generated_at, updated_at"
    )
    .single<CareerDiscoveryRow>();

  if (error) {
    return { discovery: null, error: error.message };
  }

  return {
    discovery: mapDiscoveryRow(data),
    error: null,
  };
}

export async function selectCareerForUser(
  userId: string,
  careerId: string
): Promise<{
  selectedCareerId: string | null;
  selectedCareerTitle: string | null;
  error: string | null;
}> {
  const career = getCareerPathById(careerId);
  if (!career) {
    return {
      selectedCareerId: null,
      selectedCareerTitle: null,
      error: "Selected career path was not found.",
    };
  }

  const supabase = await createClient();

  const { error: discoveryError } = await supabase
    .from("career_discoveries")
    .update({ selected_career_id: careerId })
    .eq("user_id", userId);

  if (discoveryError) {
    return {
      selectedCareerId: null,
      selectedCareerTitle: null,
      error: discoveryError.message,
    };
  }

  const { error: profileError } = await supabase
    .from("student_profiles")
    .update({ target_career: career.title })
    .eq("user_id", userId);

  if (profileError) {
    return {
      selectedCareerId: null,
      selectedCareerTitle: null,
      error: profileError.message,
    };
  }

  return {
    selectedCareerId: careerId,
    selectedCareerTitle: career.title,
    error: null,
  };
}
