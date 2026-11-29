import { NextResponse } from "next/server";
import { computeConnectedInputSignature } from "@/lib/digital-twin-engine";
import { GeminiDiscoveryError } from "@/services/ai/gemini-discovery";
import { generateProjectRecommendations } from "@/services/ai/gemini-project-recommendations";
import { getUnifiedCareerReadinessForUser } from "@/services/db/readiness";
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

  const readiness = await getUnifiedCareerReadinessForUser(user.id);
  if (readiness.error) {
    return NextResponse.json({ error: readiness.error }, { status: 500 });
  }
  if (!readiness.profile) {
    return NextResponse.json(
      { error: "Student profile not found" },
      { status: 404 }
    );
  }

  const priorityGapSkills = (readiness.gapSummary?.priorityGaps ?? []).map(
    (g) => g.skill
  );
  const inputSignature = computeConnectedInputSignature({
    careerId: readiness.careerId,
    priorityGapSkills,
    skills: readiness.profile.skills,
  });

  try {
    const interests = readiness.profile.interests ?? [];
    const { projects, modelUsed } = await generateProjectRecommendations({
      profile: readiness.profile,
      interests,
      careerTitle: readiness.careerTitle,
      priorityGapSkills,
    });

    const payload = { inputSignature, projects };

    const { error: upsertError } = await supabase
      .from("project_recommendations")
      .upsert(
        {
          user_id: user.id,
          recommendations: payload,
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
