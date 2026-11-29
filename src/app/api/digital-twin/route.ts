import { NextResponse } from "next/server";
import {
  buildDigitalTwinSnapshot,
  computeConnectedInputSignature,
} from "@/lib/digital-twin-engine";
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
  const inputSignature = computeConnectedInputSignature({
    careerId: readiness.careerId,
    readinessPct: snapshot.verifiedReadinessPct,
    coveragePct: snapshot.assessmentCoveragePct,
    completedCount: snapshot.completedMilestonesCount,
  });

  try {
    const { twin, modelUsed } = await generateDigitalTwin({
      profile: readiness.profile,
      snapshot,
    });
    const payload = { ...twin, inputSignature };

    const { error: upsertError } = await supabase.from("digital_twin").upsert(
      {
        user_id: user.id,
        twin: payload,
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

    return NextResponse.json({ twin: payload, snapshot, modelUsed });
  } catch (err) {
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
