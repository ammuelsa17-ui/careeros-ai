import { createClient } from "@/services/db/supabase/server";
import type { StudentProfile } from "@/types/profile";

interface StudentProfileRow {
  user_id: string;
  education: string;
  academic_year: string;
  skills: string[];
  interests: string[];
  target_career: string;
  weekly_learning_hours: number;
  target_timeline: string;
  created_at: string;
  updated_at: string;
}

function mapProfileRow(row: StudentProfileRow): StudentProfile {
  return {
    userId: row.user_id,
    education: row.education,
    academicYear: row.academic_year,
    skills: row.skills ?? [],
    interests: row.interests ?? [],
    targetCareer: row.target_career,
    weeklyLearningHours: row.weekly_learning_hours,
    targetTimeline: row.target_timeline,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getAuthenticatedUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }
  return user;
}

export async function getStudentProfileForUser(
  userId: string
): Promise<{ profile: StudentProfile | null; error: string | null }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("student_profiles")
    .select(
      "user_id, education, academic_year, skills, interests, target_career, weekly_learning_hours, target_timeline, created_at, updated_at"
    )
    .eq("user_id", userId)
    .maybeSingle<StudentProfileRow>();

  if (error) {
    return { profile: null, error: error.message };
  }

  return {
    profile: data ? mapProfileRow(data) : null,
    error: null,
  };
}
