import { NextResponse } from "next/server";
import { computeConnectedInputSignature } from "@/lib/digital-twin-engine";
import {
  AiGuardError,
  executeGuardedAiGeneration,
} from "@/lib/security/ai-guard";
import type {
  PersistedProjectRecommendations,
  ProjectRecommendationItem,
} from "@/schemas/project-recommendations";
import { GeminiDiscoveryError } from "@/services/ai/gemini-discovery";
import { generateProjectRecommendations } from "@/services/ai/gemini-project-recommendations";
import { getUnifiedCareerReadinessForUser } from "@/services/db/readiness";
import { createClient } from "@/services/db/supabase/server";

function normalizeStoredProjects(
  raw: ProjectRecommendationItem[] | PersistedProjectRecommendations | null
): { projects: ProjectRecommendationItem[] | null; inputSignature?: string } {
  if (!raw) return { projects: null };
  if (Array.isArray(raw)) return { projects: raw };
  return {
    projects: raw.projects ?? null,
    inputSignature: raw.inputSignature,
  };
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

  const priorityGapSkills = (readiness.gapSummary?.priorityGaps ?? []).map(
    (g) => g.skill
  );
  const currentSignature = computeConnectedInputSignature({
    careerId: readiness.careerId,
    priorityGapSkills,
    skills: readiness.profile.skills,
  });

  const { data: existing, error: fetchError } = await supabase
    .from("project_recommendations")
    .select("recommendations, model_used")
    .eq("user_id", user.id)
    .maybeSingle<{
      recommendations:
        | ProjectRecommendationItem[]
        | PersistedProjectRecommendations;
      model_used: string;
    }>();

  if (fetchError) {
    return NextResponse.json({ error: fetchError.message }, { status: 500 });
  }

  const normalized = normalizeStoredProjects(existing?.recommendations ?? null);
  const isStale = normalized.projects
    ? normalized.inputSignature !== currentSignature
    : true;

  return NextResponse.json({
    projects: normalized.projects,
    modelUsed: existing?.model_used ?? null,
    cached: Boolean(normalized.projects),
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

  const priorityGapSkills = (readiness.gapSummary?.priorityGaps ?? []).map(
    (g) => g.skill
  );
  const inputSignature = computeConnectedInputSignature({
    careerId: readiness.careerId,
    priorityGapSkills,
    skills: readiness.profile.skills,
  });

  const readCached = async () => {
    const { data: existing } = await supabase
      .from("project_recommendations")
      .select("recommendations, model_used")
      .eq("user_id", user.id)
      .maybeSingle<{
        recommendations:
          | ProjectRecommendationItem[]
          | PersistedProjectRecommendations;
        model_used: string;
      }>();

    const normalized = normalizeStoredProjects(
      existing?.recommendations ?? null
    );
    if (
      normalized.projects &&
      normalized.projects.length > 0 &&
      normalized.inputSignature === inputSignature
    ) {
      return {
        projects: normalized.projects,
        modelUsed: existing?.model_used ?? "",
      };
    }
    return null;
  };

  try {
    const guarded = await executeGuardedAiGeneration({
      userId: user.id,
      feature: "project-recommendations",
      inputSignature,
      forceRefresh,
      readCached,
      generate: async () => {
        const interests = readiness.profile!.interests ?? [];
        const { projects, modelUsed } = await generateProjectRecommendations({
          profile: readiness.profile!,
          interests,
          careerTitle: readiness.careerTitle,
          priorityGapSkills,
        });

        const { error: upsertError } = await supabase
          .from("project_recommendations")
          .upsert(
            {
              user_id: user.id,
              recommendations: { inputSignature, projects },
              model_used: modelUsed,
              created_at: new Date().toISOString(),
            },
            { onConflict: "user_id" }
          );

        if (upsertError) {
          throw new Error(upsertError.message);
        }

        return { projects, modelUsed };
      },
    });

    return NextResponse.json({
      projects: guarded.value.projects,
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
      { error: "Failed to generate project recommendations." },
      { status: 500 }
    );
  }
}
