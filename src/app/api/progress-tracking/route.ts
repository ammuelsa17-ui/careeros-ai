import { NextResponse } from "next/server";
import { GeminiDiscoveryError } from "@/services/ai/gemini-discovery";
import { generateProgressTracking } from "@/services/ai/gemini-progress-tracking";
import { resolveCareerForAssessment } from "@/services/db/assessments";
import { getCareerDiscoveryForUser } from "@/services/db/career-discovery";
import { getStudentProfileForUser } from "@/services/db/profiles";
import {
  getRoadmapHistoryForUser,
  selectLatestRoadmapForCareer,
} from "@/services/db/roadmaps";
import { createClient } from "@/services/db/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [
    { profile, error: profileError },
    { discovery },
    { roadmaps, error: roadmapError },
  ] = await Promise.all([
    getStudentProfileForUser(user.id),
    getCareerDiscoveryForUser(user.id),
    getRoadmapHistoryForUser(user.id),
  ]);

  if (profileError) {
    return NextResponse.json({ error: profileError }, { status: 500 });
  }
  if (roadmapError) {
    return NextResponse.json({ error: roadmapError }, { status: 500 });
  }
  if (!profile) {
    return NextResponse.json(
      { error: "Student profile not found" },
      { status: 404 }
    );
  }

  try {
    const activeCareer = resolveCareerForAssessment({
      selectedCareerId: discovery?.selectedCareerId ?? null,
      profile,
    });
    const latestRoadmap = selectLatestRoadmapForCareer(
      roadmaps,
      activeCareer.id
    );
    const { progress, modelUsed } = await generateProgressTracking({
      profile,
      roadmap: latestRoadmap,
    });

    const { error: upsertError } = await supabase
      .from("progress_tracking")
      .upsert(
        {
          user_id: user.id,
          progress,
          model_used: modelUsed,
          created_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );

    if (upsertError) {
      return NextResponse.json(
        { error: upsertError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ progress, modelUsed });
  } catch (err) {
    if (err instanceof GeminiDiscoveryError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: "Failed to generate progress tracking." },
      { status: 500 }
    );
  }
}
