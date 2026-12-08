"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { studentProfileSchema } from "@/schemas/profile";
import { createClient } from "@/services/db/supabase/server";

export interface SaveProfileResult {
  error?: string;
}

export async function saveStudentProfileAction(payload: {
  education: string;
  academicYear: string;
  skills: string[];
  interests: string[];
  targetCareer: string;
  weeklyLearningHours: number;
  targetTimeline: string;
}): Promise<SaveProfileResult> {
  const parsed = studentProfileSchema.safeParse(payload);
  if (!parsed.success) {
    const firstIssue =
      parsed.error.issues[0]?.message ?? "Please review your profile details.";
    return { error: firstIssue };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "Your session has expired. Please sign in again." };
  }

  const { error: upsertError } = await supabase
    .from("student_profiles")
    .upsert(
      {
        user_id: user.id,
        education: parsed.data.education,
        academic_year: parsed.data.academicYear,
        skills: parsed.data.skills,
        interests: parsed.data.interests,
        target_career: parsed.data.targetCareer,
        weekly_learning_hours: parsed.data.weeklyLearningHours,
        target_timeline: parsed.data.targetTimeline,
      },
      { onConflict: "user_id" }
    );

  if (upsertError) {
    return { error: upsertError.message };
  }

  revalidatePath("/dashboard", "layout");
  revalidatePath("/onboarding");
  redirect("/dashboard");
}
