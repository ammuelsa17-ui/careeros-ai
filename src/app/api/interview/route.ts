import { NextResponse } from "next/server";
import { computeConnectedInputSignature } from "@/lib/digital-twin-engine";
import type { PersistedInterviewPayload } from "@/schemas/interview";
import { GeminiDiscoveryError } from "@/services/ai/gemini-discovery";
import { generateInterview } from "@/services/ai/gemini-interview";
import { getUnifiedCareerReadinessForUser } from "@/services/db/readiness";
import { createClient } from "@/services/db/supabase/server";

async function handleInterviewGeneration(params: {
  targetCompany?: string;
  targetRole?: string;
}) {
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

  const targetRole = params.targetRole?.trim() || readiness.careerTitle;
  const targetCompany = params.targetCompany?.trim() || "";
  const priorityGapSkills = (readiness.gapSummary?.priorityGaps ?? []).map(
    (g) => g.skill
  );
  const unassessedSkills = (readiness.gapSummary?.unassessedSkills ?? []).map(
    (u) => u.skill
  );

  const inputSignature = computeConnectedInputSignature({
    careerId: readiness.careerId,
    targetRole,
    targetCompany,
    priorityGapSkills,
    unassessedSkills,
  });

  try {
    const { interview, modelUsed } = await generateInterview({
      profile: readiness.profile,
      targetRole,
      targetCompany,
      priorityGapSkills,
      unassessedSkills,
    });

    const payload: PersistedInterviewPayload = {
      targetCompany,
      targetRole,
      inputSignature,
      recruitmentStages: interview.recruitmentStages,
      technicalQuestions: interview.technicalQuestions,
      behavioralQuestions: interview.behavioralQuestions,
      preparationStrategies: interview.preparationStrategies,
    };

    const { error: upsertError } = await supabase
      .from("interview_preparation")
      .upsert(
        {
          user_id: user.id,
          title: interview.title,
          questions: payload,
          model_used: modelUsed,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );

    if (upsertError) {
      return NextResponse.json(
        { error: upsertError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      title: interview.title,
      payload,
      modelUsed,
    });
  } catch (err) {
    if (err instanceof GeminiDiscoveryError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: "Failed to generate placement preparation." },
      { status: 500 }
    );
  }
}

export async function GET() {
  return handleInterviewGeneration({});
}

export async function POST(req: Request) {
  let body: { targetCompany?: unknown; targetRole?: unknown } = {};
  try {
    body = (await req.json()) as {
      targetCompany?: unknown;
      targetRole?: unknown;
    };
  } catch {
    body = {};
  }

  return handleInterviewGeneration({
    targetCompany:
      typeof body.targetCompany === "string" ? body.targetCompany : undefined,
    targetRole:
      typeof body.targetRole === "string" ? body.targetRole : undefined,
  });
}
