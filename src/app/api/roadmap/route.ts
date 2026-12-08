import { NextResponse } from "next/server";
import {
  computeCoverageMetrics,
  computeRoadmapDiff,
  validateRoadmapWorkload,
} from "@/lib/roadmap-engine";
import {
  AiGuardError,
  executeGuardedAiGeneration,
} from "@/lib/security/ai-guard";
import { computeDeterministicSkillGaps } from "@/lib/skill-gap-engine";
import { toggleMilestoneSchema } from "@/schemas/roadmap";
import { GeminiDiscoveryError } from "@/services/ai/gemini-discovery";
import { generateAdaptiveRoadmap } from "@/services/ai/gemini-roadmap";
import {
  getSkillAssessmentsForUser,
  resolveCareerForAssessment,
} from "@/services/db/assessments";
import { getCareerDiscoveryForUser } from "@/services/db/career-discovery";
import {
  getAuthenticatedUser,
  getStudentProfileForUser,
} from "@/services/db/profiles";
import {
  computeRoadmapInputSignature,
  createRoadmapVersionForUser,
  getRoadmapHistoryForUser,
  selectLatestRoadmapForCareer,
  toggleMilestoneCompletionForUser,
} from "@/services/db/roadmaps";

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [
    { profile, error: profileError },
    { discovery },
    { assessments, error: assessError },
    { roadmaps, error: roadmapError },
  ] = await Promise.all([
    getStudentProfileForUser(user.id),
    getCareerDiscoveryForUser(user.id),
    getSkillAssessmentsForUser(user.id),
    getRoadmapHistoryForUser(user.id),
  ]);

  if (profileError || assessError || roadmapError) {
    return NextResponse.json(
      {
        error:
          profileError ??
          assessError ??
          roadmapError ??
          "Failed to load roadmap.",
      },
      { status: 500 }
    );
  }

  if (!profile) {
    return NextResponse.json(
      { error: "Complete student profile onboarding first." },
      { status: 400 }
    );
  }

  const career = resolveCareerForAssessment({
    selectedCareerId: discovery?.selectedCareerId ?? null,
    profile,
  });
  const latestAssessment =
    assessments.find((a) => a.careerId === career.id) ?? null;
  const gapSummary = computeDeterministicSkillGaps({
    career,
    profile,
    latestAssessment,
  });
  const coverageMetrics = computeCoverageMetrics(gapSummary);
  const currentSignature = computeRoadmapInputSignature({
    careerId: career.id,
    profile,
    latestAssessment,
  });

  const latestRoadmap = selectLatestRoadmapForCareer(roadmaps, career.id);
  const isStale = latestRoadmap
    ? latestRoadmap.inputSignature !== currentSignature
    : true;

  return NextResponse.json({
    career,
    latestRoadmap,
    history: roadmaps,
    coverageMetrics,
    isStale,
  });
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let forceRefresh = false;
  try {
    const body = (await request.json()) as { forceRefresh?: boolean };
    forceRefresh = Boolean(body?.forceRefresh);
  } catch {
    forceRefresh = false;
  }

  const [
    { profile, error: profileError },
    { discovery },
    { assessments, error: assessError },
    { roadmaps, error: roadmapError },
  ] = await Promise.all([
    getStudentProfileForUser(user.id),
    getCareerDiscoveryForUser(user.id),
    getSkillAssessmentsForUser(user.id),
    getRoadmapHistoryForUser(user.id),
  ]);

  if (profileError || assessError || roadmapError) {
    return NextResponse.json(
      {
        error:
          profileError ??
          assessError ??
          roadmapError ??
          "Failed to load prerequisites.",
      },
      { status: 500 }
    );
  }

  if (!profile) {
    return NextResponse.json(
      { error: "Complete student profile onboarding first." },
      { status: 400 }
    );
  }

  const career = resolveCareerForAssessment({
    selectedCareerId: discovery?.selectedCareerId ?? null,
    profile,
  });
  const latestAssessment =
    assessments.find((a) => a.careerId === career.id) ?? null;
  const gapSummary = computeDeterministicSkillGaps({
    career,
    profile,
    latestAssessment,
  });
  const coverageMetrics = computeCoverageMetrics(gapSummary);
  const currentSignature = computeRoadmapInputSignature({
    careerId: career.id,
    profile,
    latestAssessment,
  });

  const previousRoadmap = selectLatestRoadmapForCareer(roadmaps, career.id);

  if (
    previousRoadmap &&
    previousRoadmap.inputSignature === currentSignature &&
    !forceRefresh
  ) {
    return NextResponse.json({
      roadmap: previousRoadmap,
      cached: true,
      isStale: false,
    });
  }

  const preservedCompletedKeys = previousRoadmap?.completedMilestoneKeys ?? [];

  try {
    const guarded = await executeGuardedAiGeneration({
      userId: user.id,
      feature: "roadmap",
      inputSignature: currentSignature,
      forceRefresh,
      readCached: async () => {
        const { roadmaps: latestHistory } = await getRoadmapHistoryForUser(
          user.id
        );
        const latest = selectLatestRoadmapForCareer(latestHistory, career.id);
        if (latest && latest.inputSignature === currentSignature) {
          return latest;
        }
        return null;
      },
      generate: async () => {
        const { phases, modelUsed } = await generateAdaptiveRoadmap({
          profile,
          gapSummary,
          completedMilestoneKeys: preservedCompletedKeys,
        });

        const { normalizedPhases, validation } = validateRoadmapWorkload({
          phases,
          weeklyLearningHours: profile.weeklyLearningHours,
          targetTimeline: profile.targetTimeline,
        });

        let changeReason = "Initial personalized roadmap generated.";
        if (previousRoadmap) {
          if (previousRoadmap.careerId !== career.id) {
            changeReason = `Target career updated to ${career.title}.`;
          } else if (previousRoadmap.inputSignature !== currentSignature) {
            changeReason =
              "Adapted to updated assessment results, profile skills, or weekly learning hours.";
          } else {
            changeReason =
              "Manually regenerated roadmap with preserved completions.";
          }
        }

        const validKeys = new Set(
          normalizedPhases.flatMap((p) =>
            p.milestones.map((m) => m.milestoneKey)
          )
        );
        const validPreservedKeys = preservedCompletedKeys.filter((k) =>
          validKeys.has(k)
        );

        const versionDiff = previousRoadmap
          ? computeRoadmapDiff({
              previousVersion: previousRoadmap.version,
              previousData: previousRoadmap.roadmapData,
              nextPhases: normalizedPhases,
              preservedCompletedKeys: validPreservedKeys,
              changeReason,
            })
          : null;

        const nextVersion = (roadmaps[0]?.version ?? 0) + 1;

        const { roadmap, error: saveError } =
          await createRoadmapVersionForUser({
            userId: user.id,
            version: nextVersion,
            careerId: career.id,
            inputSignature: currentSignature,
            roadmapData: {
              careerId: career.id,
              careerTitle: career.title,
              phases: normalizedPhases,
              workloadValidation: validation,
              coverageMetrics,
              versionDiff,
            },
            completedMilestoneKeys: validPreservedKeys,
            modelUsed,
          });

        if (saveError || !roadmap) {
          throw new Error(saveError ?? "Failed to persist learning roadmap.");
        }
        return roadmap;
      },
    });

    return NextResponse.json({
      roadmap: guarded.value,
      cached: guarded.cached,
      isStale: false,
    });
  } catch (err) {
    if (err instanceof AiGuardError) {
      return NextResponse.json(
        {
          error: err.message,
          code: err.code,
          retryAfter: err.retryAfter,
          retryable: true,
        },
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
        {
          error: err.message,
          code: err.code,
          retryable: err.retryable,
        },
        { status: err.status }
      );
    }

    return NextResponse.json(
      {
        error: "Unexpected error generating learning roadmap.",
        retryable: true,
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = toggleMilestoneSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid milestone update." },
      { status: 400 }
    );
  }

  const result = await toggleMilestoneCompletionForUser({
    userId: user.id,
    roadmapId: parsed.data.roadmapId,
    milestoneKey: parsed.data.milestoneKey,
    completed: parsed.data.completed,
  });

  if (result.error || !result.completedMilestoneKeys) {
    return NextResponse.json(
      { error: result.error ?? "Failed to update milestone." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    completedMilestoneKeys: result.completedMilestoneKeys,
  });
}
