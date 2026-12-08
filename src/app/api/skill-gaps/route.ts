import { NextResponse } from "next/server";
import {
  AiGuardError,
  executeGuardedAiGeneration,
} from "@/lib/security/ai-guard";
import { computeDeterministicSkillGaps } from "@/lib/skill-gap-engine";
import { GeminiDiscoveryError } from "@/services/ai/gemini-discovery";
import { generateSkillGapInsights } from "@/services/ai/gemini-skill-gap";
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
  computeGapInputSignature,
  getSkillGapAnalysisForUser,
  saveSkillGapAnalysisForUser,
} from "@/services/db/skill-gaps";

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [
    { profile, error: profileError },
    { discovery },
    { assessments, error: assessError },
    { analysis: cachedAnalysis, error: gapError },
  ] = await Promise.all([
    getStudentProfileForUser(user.id),
    getCareerDiscoveryForUser(user.id),
    getSkillAssessmentsForUser(user.id),
    getSkillGapAnalysisForUser(user.id),
  ]);

  if (profileError || assessError || gapError) {
    return NextResponse.json(
      {
        error:
          profileError ??
          assessError ??
          gapError ??
          "Failed to load skill gap data.",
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

  const deterministic = computeDeterministicSkillGaps({
    career,
    profile,
    latestAssessment,
  });

  const currentSignature = computeGapInputSignature({
    careerId: career.id,
    profile,
    latestAssessment,
  });

  const isStale = cachedAnalysis
    ? cachedAnalysis.inputSignature !== currentSignature
    : true;

  return NextResponse.json({
    career,
    hasAssessment: Boolean(latestAssessment),
    deterministic,
    analysis: cachedAnalysis,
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
    { analysis: existing },
  ] = await Promise.all([
    getStudentProfileForUser(user.id),
    getCareerDiscoveryForUser(user.id),
    getSkillAssessmentsForUser(user.id),
    getSkillGapAnalysisForUser(user.id),
  ]);

  if (profileError || assessError) {
    return NextResponse.json(
      { error: profileError ?? assessError ?? "Failed to load profile." },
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

  if (!latestAssessment) {
    return NextResponse.json(
      {
        error: `Complete a Skill Assessment for ${career.title} before running Skill Gap Analysis.`,
      },
      { status: 400 }
    );
  }

  const deterministic = computeDeterministicSkillGaps({
    career,
    profile,
    latestAssessment,
  });

  const currentSignature = computeGapInputSignature({
    careerId: career.id,
    profile,
    latestAssessment,
  });

  if (
    existing &&
    existing.inputSignature === currentSignature &&
    !forceRefresh
  ) {
    return NextResponse.json({
      analysis: existing,
      cached: true,
      isStale: false,
    });
  }

  try {
    const guarded = await executeGuardedAiGeneration({
      userId: user.id,
      feature: "skill-gaps",
      inputSignature: currentSignature,
      forceRefresh,
      readCached: async () => {
        const { analysis: latest } = await getSkillGapAnalysisForUser(user.id);
        if (latest && latest.inputSignature === currentSignature) {
          return latest;
        }
        return null;
      },
      generate: async () => {
        const { insights, modelUsed } = await generateSkillGapInsights(
          profile,
          deterministic
        );

        const { analysis, error: saveError } = await saveSkillGapAnalysisForUser(
          {
            userId: user.id,
            careerId: career.id,
            inputSignature: currentSignature,
            analysisData: {
              summary: insights.summary,
              deterministic,
              skillInsights: insights.skillInsights,
            },
            modelUsed,
          }
        );

        if (saveError || !analysis) {
          throw new Error(saveError ?? "Failed to save skill gap analysis.");
        }
        return analysis;
      },
    });

    return NextResponse.json({
      analysis: guarded.value,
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
        error: "Unexpected error generating skill gap analysis.",
        retryable: true,
      },
      { status: 500 }
    );
  }
}
