import { NextResponse } from "next/server";
import { computeConnectedInputSignature } from "@/lib/digital-twin-engine";
import {
  AiGuardError,
  executeGuardedAiGeneration,
} from "@/lib/security/ai-guard";
import type { PersistedInterviewPayload } from "@/schemas/interview";
import { GeminiDiscoveryError } from "@/services/ai/gemini-discovery";
import { generateInterview } from "@/services/ai/gemini-interview";
import { getUnifiedCareerReadinessForUser } from "@/services/db/readiness";
import { createClient } from "@/services/db/supabase/server";

function normalizeStoredInterview(
  raw: PersistedInterviewPayload | string[] | null
): PersistedInterviewPayload | null {
  if (!raw || Array.isArray(raw)) return null;
  if (!Array.isArray(raw.technicalQuestions)) return null;
  return raw;
}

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

  const { data: existing, error: fetchError } = await supabase
    .from("interview_preparation")
    .select("title, questions, model_used")
    .eq("user_id", user.id)
    .maybeSingle<{
      title: string;
      questions: PersistedInterviewPayload | string[];
      model_used: string;
    }>();

  if (fetchError) {
    return NextResponse.json({ error: fetchError.message }, { status: 500 });
  }

  const payload = normalizeStoredInterview(existing?.questions ?? null);
  const priorityGapSkills = (readiness.gapSummary?.priorityGaps ?? []).map(
    (g) => g.skill
  );
  const unassessedSkills = (readiness.gapSummary?.unassessedSkills ?? []).map(
    (u) => u.skill
  );
  const targetRole = payload?.targetRole ?? readiness.careerTitle;
  const targetCompany = payload?.targetCompany ?? "";

  const currentSignature = computeConnectedInputSignature({
    careerId: readiness.careerId,
    skills: readiness.profile.skills,
    targetRole,
    targetCompany,
    priorityGapSkills,
    unassessedSkills,
  });

  const isStale = payload ? payload.inputSignature !== currentSignature : true;

  return NextResponse.json({
    title: existing?.title ?? null,
    payload,
    modelUsed: existing?.model_used ?? null,
    cached: Boolean(payload),
    isStale,
  });
}

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: {
    targetCompany?: unknown;
    targetRole?: unknown;
    forceRefresh?: unknown;
  } = {};
  try {
    body = (await req.json()) as {
      targetCompany?: unknown;
      targetRole?: unknown;
      forceRefresh?: unknown;
    };
  } catch {
    body = {};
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

  const targetRole =
    typeof body.targetRole === "string" && body.targetRole.trim()
      ? body.targetRole.trim()
      : readiness.careerTitle;
  const targetCompany =
    typeof body.targetCompany === "string" ? body.targetCompany.trim() : "";
  const forceRefresh = Boolean(body.forceRefresh);

  const priorityGapSkills = (readiness.gapSummary?.priorityGaps ?? []).map(
    (g) => g.skill
  );
  const unassessedSkills = (readiness.gapSummary?.unassessedSkills ?? []).map(
    (u) => u.skill
  );

  const inputSignature = computeConnectedInputSignature({
    careerId: readiness.careerId,
    skills: readiness.profile.skills,
    targetRole,
    targetCompany,
    priorityGapSkills,
    unassessedSkills,
  });

  const readCached = async () => {
    const { data: existing } = await supabase
      .from("interview_preparation")
      .select("title, questions, model_used")
      .eq("user_id", user.id)
      .maybeSingle<{
        title: string;
        questions: PersistedInterviewPayload | string[];
        model_used: string;
      }>();

    const normalized = normalizeStoredInterview(existing?.questions ?? null);
    if (
      existing &&
      normalized &&
      normalized.inputSignature === inputSignature
    ) {
      return {
        title: existing.title,
        payload: normalized,
        modelUsed: existing.model_used,
      };
    }
    return null;
  };

  try {
    const guarded = await executeGuardedAiGeneration({
      userId: user.id,
      feature: "interview",
      inputSignature,
      forceRefresh,
      readCached,
      generate: async () => {
        const { interview, modelUsed } = await generateInterview({
          profile: readiness.profile!,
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
          throw new Error(upsertError.message);
        }

        return {
          title: interview.title,
          payload,
          modelUsed,
        };
      },
    });

    return NextResponse.json({
      title: guarded.value.title,
      payload: guarded.value.payload,
      modelUsed: guarded.value.modelUsed,
      cached: guarded.cached,
      isStale: false,
    });
  } catch (err) {
    if (err instanceof AiGuardError) {
      return NextResponse.json(
        { error: err.message, code: err.code, retryAfter: err.retryAfter },
        {
          status: err.status,
          headers: err.retryAfter
            ? { "Retry-After": String(err.retryAfter) }
            : undefined,
        }
      );
    }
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
