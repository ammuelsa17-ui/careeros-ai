import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CheckCircle2, Layers } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { computeConnectedInputSignature } from "@/lib/digital-twin-engine";
import { executeGuardedAiGeneration } from "@/lib/security/ai-guard";
import type {
  PersistedProjectRecommendations,
  ProjectRecommendationItem,
} from "@/schemas/project-recommendations";
import { generateProjectRecommendations } from "@/services/ai/gemini-project-recommendations";
import { getAuthenticatedUser } from "@/services/db/profiles";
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

export async function ProjectList() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login?next=/dashboard/project-recommendations");
  }

  const readiness = await getUnifiedCareerReadinessForUser(user.id);
  if (readiness.error) {
    return (
      <div className="text-destructive">
        Failed to load profile: {readiness.error}
      </div>
    );
  }
  if (!readiness.profile) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Complete onboarding to generate personalised project recommendations.
        </p>
        <Link href="/onboarding" className={buttonVariants({ size: "sm" })}>
          Complete Onboarding
          <ArrowRight className="ml-1 size-3.5" aria-hidden="true" />
        </Link>
      </div>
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

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("project_recommendations")
    .select("recommendations, model_used")
    .eq("user_id", user.id)
    .maybeSingle<{
      recommendations:
        | ProjectRecommendationItem[]
        | PersistedProjectRecommendations;
      model_used: string;
    }>();

  if (error) {
    return (
      <div className="text-destructive">
        Failed to load project recommendations: {error.message}
      </div>
    );
  }

  const normalized = normalizeStoredProjects(data?.recommendations ?? null);
  let recommendations = normalized.projects;
  let modelUsed = data?.model_used ?? "";
  let refreshedFromCache = false;

  const hasEnrichedFields =
    recommendations &&
    recommendations.length > 0 &&
    Array.isArray(recommendations[0].milestones) &&
    recommendations[0].milestones.length > 0;

  if (
    !recommendations ||
    !hasEnrichedFields ||
    normalized.inputSignature !== currentSignature
  ) {
    try {
      const guarded = await executeGuardedAiGeneration({
        userId: user.id,
        feature: "project-recommendations",
        inputSignature: currentSignature,
        forceRefresh: !hasEnrichedFields && Boolean(recommendations),
        generate: async () => {
          const generated = await generateProjectRecommendations({
            profile: readiness.profile!,
            interests: readiness.profile!.interests ?? [],
            careerTitle: readiness.careerTitle,
            priorityGapSkills,
          });

          const { error: upsertError } = await supabase
            .from("project_recommendations")
            .upsert(
              {
                user_id: user.id,
                recommendations: {
                  inputSignature: currentSignature,
                  projects: generated.projects,
                },
                model_used: generated.modelUsed,
                created_at: new Date().toISOString(),
              },
              { onConflict: "user_id" }
            );

          if (upsertError) {
            throw new Error(
              `Failed to save project recommendations: ${upsertError.message}`
            );
          }

          return {
            projects: generated.projects,
            modelUsed: generated.modelUsed,
          };
        },
      });
      recommendations = guarded.value.projects;
      modelUsed = guarded.value.modelUsed;
      refreshedFromCache = Boolean(normalized.projects);
    } catch (err) {
      if (!recommendations) {
        return (
          <div className="text-destructive">
            {err instanceof Error
              ? err.message
              : "Failed to load project recommendations."}
          </div>
        );
      }
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <h2 className="text-lg font-semibold text-teal-deep">
            Gap-Aligned Project Recommendations (Model: {modelUsed})
          </h2>
          <p className="text-xs text-muted-foreground">
            Targeting {readiness.careerTitle}
            {priorityGapSkills.length > 0
              ? ` · Priority gaps: ${priorityGapSkills.join(", ")}`
              : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {refreshedFromCache && (
            <span className="inline-flex items-center gap-1 text-xs text-emerald-brand">
              <CheckCircle2 className="size-3.5" aria-hidden="true" />
              Updated for latest skill gaps
            </span>
          )}
          <Link
            href="/dashboard/gaps"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Skill Gaps
            <ArrowRight className="ml-1 size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {recommendations.map((proj, idx) => (
        <Card key={idx} className="border-border bg-card">
          <CardHeader className="border-b border-border/70">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-teal-deep">{proj.projectTitle}</CardTitle>
              <div className="flex items-center gap-2">
                <StatusBadge variant="ready">
                  {proj.relevanceScore}% fit
                </StatusBadge>
                <span className="font-mono text-xs text-muted-foreground">
                  ~{proj.estimatedHours} hrs
                </span>
              </div>
            </div>
            <CardDescription>{proj.description}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 pt-4 text-xs">
            {proj.targetSkillGaps && proj.targetSkillGaps.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-teal-deep">
                  Addresses Gaps:
                </span>
                {proj.targetSkillGaps.map((gap) => (
                  <span
                    key={gap}
                    className="rounded-full border border-emerald-brand/30 bg-sage-tint px-2 py-0.5 font-medium text-teal-deep"
                  >
                    {gap}
                  </span>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {proj.prerequisites && proj.prerequisites.length > 0 && (
                <div className="rounded-lg border border-border bg-background/60 p-3">
                  <p className="font-semibold text-teal-deep">Prerequisites</p>
                  <ul className="mt-1 list-disc pl-4 space-y-0.5 text-muted-foreground">
                    {proj.prerequisites.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                </div>
              )}
              {proj.milestones && proj.milestones.length > 0 && (
                <div className="rounded-lg border border-border bg-background/60 p-3">
                  <p className="font-semibold text-teal-deep">
                    Implementation Milestones
                  </p>
                  <ul className="mt-1 list-decimal pl-4 space-y-0.5 text-muted-foreground">
                    {proj.milestones.map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                </div>
              )}
              {proj.deliverables && proj.deliverables.length > 0 && (
                <div className="rounded-lg border border-border bg-background/60 p-3">
                  <p className="font-semibold text-teal-deep">
                    Expected Deliverables
                  </p>
                  <ul className="mt-1 list-disc pl-4 space-y-0.5 text-muted-foreground">
                    {proj.deliverables.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {proj.portfolioRelevance && (
              <div className="flex items-start gap-2 rounded-lg border border-emerald-brand/25 bg-sage-tint/25 p-2.5 text-teal-deep">
                <Layers
                  className="mt-0.5 size-3.5 shrink-0 text-emerald-brand"
                  aria-hidden="true"
                />
                <span>
                  <strong>Portfolio Relevance:</strong> {proj.portfolioRelevance}
                </span>
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
