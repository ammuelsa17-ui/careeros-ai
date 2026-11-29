import { NextResponse } from "next/server";
import { GeminiDiscoveryError } from "@/services/ai/gemini-discovery";
import { generateProjectRecommendations } from "@/services/ai/gemini-project-recommendations";
import { getStudentProfileForUser } from "@/services/db/profiles";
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

  const { profile, error: profileError } = await getStudentProfileForUser(user.id);
  if (profileError) {
    return NextResponse.json({ error: profileError }, { status: 500 });
  }
  if (!profile) {
    return NextResponse.json(
      { error: "Student profile not found" },
      { status: 404 }
    );
  }

  try {
    const interests = profile.interests ?? [];
    const { projects, modelUsed } = await generateProjectRecommendations({
      profile,
      interests,
    });

    const { error: upsertError } = await supabase
      .from("project_recommendations")
      .upsert(
        {
          user_id: user.id,
          recommendations: projects,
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

    return NextResponse.json({ projects, modelUsed });
  } catch (err) {
    if (err instanceof GeminiDiscoveryError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: "Failed to generate project recommendations." },
      { status: 500 }
    );
  }
}
