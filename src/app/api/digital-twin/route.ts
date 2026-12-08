import { NextResponse } from "next/server";
import {
  buildDigitalTwinSnapshot,
  computeConnectedInputSignature,
} from "@/lib/digital-twin-engine";
import {
  AiGuardError,
  executeGuardedAiGeneration,
} from "@/lib/security/ai-guard";
import type { DigitalTwinData } from "@/schemas/digital-twin";
import { GeminiDiscoveryError } from "@/services/ai/gemini-discovery";
import { generateDigitalTwin } from "@/services/ai/gemini-digital-twin";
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

  const snapshot = buildDigitalTwinSnapshot(readiness);
  const currentSignature = computeConnectedInputSignature({
    careerId: readiness.careerId,
    skills: readiness.profile.skills,
    readinessPct: snapshot.verifiedReadinessPct,
    coveragePct: snapshot.assessmentCoveragePct,
    completedCount: snapshot.completedMilestonesCount,
  });

  const { data: existing, error: fetchError } = await supabase
    .from("digital_twin")
    .select("twin, model_used")
    .eq("user_id", user.id)
    .maybeSingle<{ twin: DigitalTwinData; model_used: string }>();

  if (fetchError) {
    return NextResponse.json({ error: fetchError.message }, { status: 500 });
  }

  const twin = existing?.twin ?? null;
  const isStale = twin ? twin.inputSignature !== currentSignature : true;

  return NextResponse.json({
    twin,
    snapshot,
    modelUsed: existing?.model_used ?? null,
    cached: Boolean(twin),
    isStale,
  });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let forceRefresh = false;
  try {
    const body = (await request.json()) as { forceRefresh?: boolean };
    forceRefresh = Boolean(body?.forceRefresh);
  } catch {
    forceRefresh = false;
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

  const snapshot = buildDigitalTwinSnapshot(readiness);
  const inputSignature = computeConnectedInputSignature({
    careerId: readiness.careerId,
    skills: readiness.profile.skills,
    readinessPct: snapshot.verifiedReadinessPct,
    coveragePct: snapshot.assessmentCoveragePct,
    completedCount: snapshot.completedMilestonesCount,
  });

  const readCached = async () => {
    const { data: existing } = await supabase
      .from("digital_twin")
      .select("twin, model_used")
      .eq("user_id", user.id)
      .maybeSingle<{ twin: DigitalTwinData; model_used: string }>();

    if (existing?.twin && existing.twin.inputSignature === inputSignature) {
      return {
        twin: existing.twin,
        modelUsed: existing.model_used,
      };
    }
    return null;
  };

  try {
    const guarded = await executeGuardedAiGeneration({
      userId: user.id,
      feature: "digital-twin",
      inputSignature,
      forceRefresh,
      readCached,
      generate: async () => {
        const { twin, modelUsed } = await generateDigitalTwin({
          profile: readiness.profile!,
          snapshot,
        });
        const payload = { ...twin, inputSignature };

        const { error: upsertError } = await supabase
          .from("digital_twin")
          .upsert(
            {
              user_id: user.id,
              twin: payload,
              model_used: modelUsed,
              created_at: new Date().toISOString(),
            },
            { onConflict: "user_id" }
          );

        if (upsertError) {
          throw new Error(upsertError.message);
        }

        return { twin: payload, modelUsed };
      },
    });

    return NextResponse.json({
      twin: guarded.value.twin,
      snapshot,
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
      { error: "Failed to generate digital twin." },
      { status: 500 }
    );
  }
}
