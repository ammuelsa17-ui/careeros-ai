import { NextResponse } from "next/server";
import { computeConnectedInputSignature } from "@/lib/digital-twin-engine";
import { calculateRoadmapProgress } from "@/lib/progress-engine";
import {
  AiGuardError,
  executeGuardedAiGeneration,
} from "@/lib/security/ai-guard";
import type { ProgressSummary } from "@/schemas/progress";
import { GeminiDiscoveryError } from "@/services/ai/gemini-discovery";
import { generateProgressTracking } from "@/services/ai/gemini-progress-tracking";
import {
  getSkillAssessmentsForUser,
  resolveCareerForAssessment,
} from "@/services/db/assessments";
import { getCareerDiscoveryForUser } from "@/services/db/career-discovery";
import { getStudentProfileForUser } from "@/services/db/profiles";
import {
  getRoadmapHistoryForUser,
  selectLatestRoadmapForCareer,
} from "@/services/db/roadmaps";
import { createClient } from "@/services/db/supabase/server";

async function loadProgressContext(userId: string) {
  const [
    { profile, error: profileError },
    { discovery },
    { assessments, error: assessError },
    { roadmaps, error: roadmapError },
  ] = await Promise.all([
    getStudentProfileForUser(userId),
    getCareerDiscoveryForUser(userId),
    getSkillAssessmentsForUser(userId),
    getRoadmapHistoryForUser(userId),
  ]);

  if (profileError || assessError || roadmapError) {
    return {
      error:
        profileError ?? assessError ?? roadmapError ?? "Failed to load data.",
    };
  }
  if (!profile) {
    return { notFound: true as const };
  }

  const activeCareer = resolveCareerForAssessment({
    selectedCareerId: discovery?.selectedCareerId ?? null,
    profile,
  });
  const latestRoadmap = selectLatestRoadmapForCareer(
    roadmaps,
    activeCareer.id
  );
  const deterministic = calculateRoadmapProgress(latestRoadmap);
  const careerAssessments = assessments
    .filter((a) => a.careerId === activeCareer.id)
    .slice(0, 6)
    .reverse();

  const inputSignature = computeConnectedInputSignature({
    careerId: activeCareer.id,
    skills: profile.skills,
    latestAssessmentId:
      careerAssessments[careerAssessments.length - 1]?.id ?? null,
    completedCount: deterministic.completedCount,
    totalMilestones: deterministic.totalMilestones,
    milestonesCompleted: deterministic.milestonesCompleted,
  });

  return { profile, latestRoadmap, inputSignature };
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

  const ctx = await loadProgressContext(user.id);
  if ("error" in ctx && ctx.error) {
    return NextResponse.json({ error: ctx.error }, { status: 500 });
  }
  if (!("profile" in ctx) || !ctx.profile) {
    return NextResponse.json(
      { error: "Student profile not found" },
      { status: 404 }
    );
  }
  const { inputSignature } = ctx;

  const { data: existing, error: fetchError } = await supabase
    .from("progress_tracking")
    .select("progress, model_used")
    .eq("user_id", user.id)
    .maybeSingle<{ progress: ProgressSummary; model_used: string }>();

  if (fetchError) {
    return NextResponse.json({ error: fetchError.message }, { status: 500 });
  }

  const progress = existing?.progress ?? null;
  const isStale = progress ? progress.inputSignature !== inputSignature : true;

  return NextResponse.json({
    progress,
    modelUsed: existing?.model_used ?? null,
    cached: Boolean(progress),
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

  const ctx = await loadProgressContext(user.id);
  if ("error" in ctx && ctx.error) {
    return NextResponse.json({ error: ctx.error }, { status: 500 });
  }
  if (!("profile" in ctx) || !ctx.profile) {
    return NextResponse.json(
      { error: "Student profile not found" },
      { status: 404 }
    );
  }
  const { profile, latestRoadmap, inputSignature } = ctx;

  const readCached = async () => {
    const { data: existing } = await supabase
      .from("progress_tracking")
      .select("progress, model_used")
      .eq("user_id", user.id)
      .maybeSingle<{ progress: ProgressSummary; model_used: string }>();

    if (
      existing?.progress &&
      existing.progress.inputSignature === inputSignature
    ) {
      return {
        progress: existing.progress,
        modelUsed: existing.model_used,
      };
    }
    return null;
  };

  try {
    const guarded = await executeGuardedAiGeneration({
      userId: user.id,
      feature: "progress-tracking",
      inputSignature,
      forceRefresh,
      readCached,
      generate: async () => {
        const { progress: generated, modelUsed } =
          await generateProgressTracking({
            profile,
            roadmap: latestRoadmap,
          });

        const progress: ProgressSummary = {
          ...generated,
          inputSignature,
        };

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
          throw new Error(upsertError.message);
        }

        return { progress, modelUsed };
      },
    });

    return NextResponse.json({
      progress: guarded.value.progress,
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
      { error: "Failed to generate progress tracking." },
      { status: 500 }
    );
  }
}
