import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CheckCircle2, Sparkles, TrendingUp } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  buildDigitalTwinSnapshot,
  computeConnectedInputSignature,
} from "@/lib/digital-twin-engine";
import { executeGuardedAiGeneration } from "@/lib/security/ai-guard";
import type { DigitalTwinData } from "@/schemas/digital-twin";
import { generateDigitalTwin } from "@/services/ai/gemini-digital-twin";
import { getAuthenticatedUser } from "@/services/db/profiles";
import { getUnifiedCareerReadinessForUser } from "@/services/db/readiness";
import { createClient } from "@/services/db/supabase/server";

export async function DigitalTwinView() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login?next=/dashboard/digital-twin");
  }

  const readiness = await getUnifiedCareerReadinessForUser(user.id);
  if (readiness.error) {
    return (
      <div className="text-destructive">
        Failed to load digital twin: {readiness.error}
      </div>
    );
  }

  if (!readiness.profile) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Complete onboarding to generate your career digital twin.
        </p>
        <Link href="/onboarding" className={buttonVariants({ size: "sm" })}>
          Complete Onboarding
          <ArrowRight className="ml-1 size-3.5" aria-hidden="true" />
        </Link>
      </div>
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

  const supabase = await createClient();
  const { data: existing, error: fetchError } = await supabase
    .from("digital_twin")
    .select("twin, model_used")
    .eq("user_id", user.id)
    .maybeSingle<{ twin: DigitalTwinData; model_used: string }>();

  if (fetchError) {
    return (
      <div className="text-destructive">
        Failed to load digital twin: {fetchError.message}
      </div>
    );
  }

  let twin: DigitalTwinData | null = existing?.twin ?? null;
  let modelUsed = existing?.model_used ?? "";
  let refreshedFromCache = false;

  if (!twin || twin.inputSignature !== currentSignature) {
    try {
      const guarded = await executeGuardedAiGeneration({
        userId: user.id,
        feature: "digital-twin",
        inputSignature: currentSignature,
        generate: async () => {
          const generated = await generateDigitalTwin({
            profile: readiness.profile!,
            snapshot,
          });
          const nextTwin = { ...generated.twin, inputSignature: currentSignature };

          const { error: upsertError } = await supabase
            .from("digital_twin")
            .upsert(
              {
                user_id: user.id,
                twin: nextTwin,
                model_used: generated.modelUsed,
                created_at: new Date().toISOString(),
              },
              { onConflict: "user_id" }
            );

          if (upsertError) {
            throw new Error(
              `Failed to save digital twin: ${upsertError.message}`
            );
          }

          return { twin: nextTwin, modelUsed: generated.modelUsed };
        },
      });
      twin = guarded.value.twin;
      modelUsed = guarded.value.modelUsed;
      refreshedFromCache = Boolean(existing?.twin);
    } catch (err) {
      if (!twin) {
        return (
          <div className="text-destructive">
            {err instanceof Error ? err.message : "Failed to load digital twin."}
          </div>
        );
      }
    }
  }

  return (
    <div className="space-y-6">
      {/* Verified Baseline vs Target Comparison */}
      <Card className="border-border bg-card">
        <CardHeader className="border-b border-border/70">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <StatusBadge variant="ready" dot>
              Verified Baseline · {snapshot.careerTitle}
            </StatusBadge>
            <span className="font-mono text-xs text-muted-foreground">
              Deterministic Evidence
            </span>
          </div>
          <CardTitle className="mt-2 text-xl text-teal-deep">
            Current vs. Target Career Readiness
          </CardTitle>
          <CardDescription>
            Verified metrics are computed from your latest assessment and
            completed roadmap milestones—separate from projected scenarios.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-border bg-background/70 p-3.5">
              <p className="text-xs font-medium text-muted-foreground">
                Verified Readiness
              </p>
              <p className="mt-1 text-2xl font-bold text-teal-deep">
                {snapshot.verifiedReadinessPct}%
              </p>
              <p className="text-[11px] text-muted-foreground">
                Target benchmark: 80% core / 65% secondary
              </p>
            </div>
            <div className="rounded-lg border border-border bg-background/70 p-3.5">
              <p className="text-xs font-medium text-muted-foreground">
                Assessment Coverage
              </p>
              <p className="mt-1 text-2xl font-bold text-teal-deep">
                {snapshot.assessmentCoveragePct}%
              </p>
              <p className="text-[11px] text-muted-foreground">
                {snapshot.unassessedSkills.length} unassessed skills excluded
              </p>
            </div>
            <div className="rounded-lg border border-border bg-background/70 p-3.5">
              <p className="text-xs font-medium text-muted-foreground">
                Roadmap Execution
              </p>
              <p className="mt-1 text-2xl font-bold text-teal-deep">
                {snapshot.roadmapCompletionPct}%
              </p>
              <p className="text-[11px] text-muted-foreground">
                {snapshot.completedMilestonesCount}/
                {snapshot.totalMilestonesCount} milestones completed
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-lg border border-emerald-brand/30 bg-sage-tint/30 p-3">
              <p className="font-semibold text-teal-deep">
                Verified Proficient ({snapshot.verifiedProficientSkills.length})
              </p>
              <p className="mt-1 text-muted-foreground">
                {snapshot.verifiedProficientSkills.join(", ") || "None yet"}
              </p>
            </div>
            <div className="rounded-lg border border-amber-accent/40 bg-amber-accent/10 p-3">
              <p className="font-semibold text-teal-deep">
                Priority Gaps ({snapshot.priorityGapSkills.length})
              </p>
              <p className="mt-1 text-muted-foreground">
                {snapshot.priorityGapSkills.join(", ") || "None"}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 p-3">
              <p className="font-semibold text-teal-deep">
                Unassessed ({snapshot.unassessedSkills.length})
              </p>
              <p className="mt-1 text-muted-foreground">
                {snapshot.unassessedSkills.join(", ") || "All skills assessed"}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Explainable What-If Improvement Scenarios */}
      {snapshot.whatIfScenarios.length > 0 && (
        <Card className="border-border bg-card">
          <CardHeader className="border-b border-border/70">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base text-teal-deep">
                <TrendingUp
                  className="size-4 text-emerald-brand"
                  aria-hidden="true"
                />
                What-If Improvement Scenarios (Projected)
              </CardTitle>
              <StatusBadge variant="upcoming">Projected</StatusBadge>
            </div>
            <CardDescription>
              Explainable readiness simulations showing how closing verified skill
              gaps impacts your weighted readiness score.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 pt-5 sm:grid-cols-2">
            {snapshot.whatIfScenarios.map((scenario) => (
              <div
                key={scenario.id}
                className="rounded-lg border border-dashed border-emerald-brand/40 bg-sage-tint/25 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-teal-deep">
                    {scenario.label}
                  </p>
                  <span className="rounded-full bg-teal-deep px-2 py-0.5 font-mono text-xs font-semibold text-warm-sand">
                    {scenario.currentReadinessPct}% → {scenario.projectedReadinessPct}% (+{scenario.deltaPct} pts)
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  {scenario.assumption}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* AI Digital Twin Persona Summary */}
      <Card className="border-border bg-card">
        <CardHeader className="border-b border-border/70">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base text-teal-deep">
              <Sparkles
                className="size-4 text-emerald-brand"
                aria-hidden="true"
              />
              AI Digital Twin Profile (Model: {modelUsed})
            </CardTitle>
            {refreshedFromCache && (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-brand">
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                Synced with latest profile &amp; roadmap
              </span>
            )}
          </div>
          <CardDescription>{twin.summary}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 pt-4 text-sm">
          <div>
            <strong>Skills:</strong> {twin.skills?.join(", ")}
          </div>
          <div>
            <strong>Applied Projects:</strong> {twin.projects?.join(", ")}
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <Link
              href="/dashboard/roadmap"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Open Roadmap
              <ArrowRight className="ml-1 size-3.5" aria-hidden="true" />
            </Link>
            <Link
              href="/dashboard/interview"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Placement Readiness
              <ArrowRight className="ml-1 size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
