import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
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
import { calculateRoadmapProgress } from "@/lib/progress-engine";
import { executeGuardedAiGeneration } from "@/lib/security/ai-guard";
import { computeSkillGrowth } from "@/lib/skill-growth";
import type { ProgressSummary } from "@/schemas/progress";
import { generateProgressTracking } from "@/services/ai/gemini-progress-tracking";
import { getSkillAssessmentsForUser } from "@/services/db/assessments";
import { getAuthenticatedUser } from "@/services/db/profiles";
import { getUnifiedCareerReadinessForUser } from "@/services/db/readiness";
import {
  getRoadmapHistoryForUser,
  selectLatestRoadmapForCareer,
} from "@/services/db/roadmaps";
import { createClient } from "@/services/db/supabase/server";

function formatShortUtcDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export async function ProgressView() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login?next=/dashboard/progress");
  }

  const [readiness, { assessments, error: assessError }, { roadmaps, error: roadmapError }] =
    await Promise.all([
      getUnifiedCareerReadinessForUser(user.id),
      getSkillAssessmentsForUser(user.id),
      getRoadmapHistoryForUser(user.id),
    ]);

  if (readiness.error || assessError || roadmapError) {
    return (
      <div className="text-destructive">
        Failed to load progress:{" "}
        {readiness.error ?? assessError ?? roadmapError}
      </div>
    );
  }

  const profile = readiness.profile;
  if (!profile) {
    return (
      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle className="text-teal-deep">
            Complete onboarding to unlock Career Growth Analytics
          </CardTitle>
          <CardDescription>
            Record your academic baseline, skills, and weekly study hours to
            track verified readiness, assessments, and roadmap milestones.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link href="/onboarding" className={buttonVariants({ size: "sm" })}>
            Complete Onboarding
            <ArrowRight className="ml-1 size-3.5" aria-hidden="true" />
          </Link>
        </CardContent>
      </Card>
    );
  }

  const activeCareerId = readiness.careerId ?? "full-stack-engineer";
  const latestRoadmap = selectLatestRoadmapForCareer(roadmaps, activeCareerId);
  const deterministic = calculateRoadmapProgress(latestRoadmap);
  const careerAssessments = assessments
    .filter((a) => a.careerId === activeCareerId)
    .slice(0, 6)
    .reverse();
  const growth = computeSkillGrowth(assessments, activeCareerId);

  const currentSignature = computeConnectedInputSignature({
    careerId: activeCareerId,
    skills: profile.skills,
    latestAssessmentId: careerAssessments[careerAssessments.length - 1]?.id ?? null,
    completedCount: deterministic.completedCount,
    totalMilestones: deterministic.totalMilestones,
    milestonesCompleted: deterministic.milestonesCompleted,
  });

  const supabase = await createClient();
  const { data: existing, error: fetchError } = await supabase
    .from("progress_tracking")
    .select("progress, model_used")
    .eq("user_id", user.id)
    .maybeSingle<{ progress: ProgressSummary; model_used: string }>();

  if (fetchError) {
    return (
      <div className="text-destructive">
        Failed to load progress: {fetchError.message}
      </div>
    );
  }

  let progress: ProgressSummary | null = existing?.progress ?? null;
  let modelUsed = existing?.model_used ?? "";

  if (!progress || progress.inputSignature !== currentSignature) {
    try {
      const guarded = await executeGuardedAiGeneration({
        userId: user.id,
        feature: "progress-tracking",
        inputSignature: currentSignature,
        generate: async () => {
          const generated = await generateProgressTracking({
            profile,
            roadmap: latestRoadmap,
          });
          const nextProgress: ProgressSummary = {
            ...generated.progress,
            inputSignature: currentSignature,
          };

          const { error: upsertError } = await supabase
            .from("progress_tracking")
            .upsert(
              {
                user_id: user.id,
                progress: nextProgress,
                model_used: generated.modelUsed,
                created_at: new Date().toISOString(),
              },
              { onConflict: "user_id" }
            );

          if (upsertError) {
            throw new Error(`Failed to save progress: ${upsertError.message}`);
          }

          return { progress: nextProgress, modelUsed: generated.modelUsed };
        },
      });
      progress = guarded.value.progress;
      modelUsed = guarded.value.modelUsed;
    } catch (err) {
      if (!progress) {
        return (
          <div className="text-destructive">
            {err instanceof Error ? err.message : "Failed to load progress."}
          </div>
        );
      }
    }
  }

  const dailyHours = Math.max(
    1,
    Math.round((profile.weeklyLearningHours / 5) * 10) / 10
  );
  const nextPriorityMilestone = deterministic.pendingMilestones[0] ?? null;
  const upcomingMilestones = deterministic.pendingMilestones.slice(1, 5);

  return (
    <div className="space-y-6">
      {/* 1. Summary KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-xl border border-border bg-card p-3.5">
          <p className="text-xs font-medium text-muted-foreground">
            Assessed Readiness
          </p>
          <p className="mt-1 text-2xl font-bold text-teal-deep">
            {readiness.hasAssessment && readiness.gapSummary
              ? `${readiness.gapSummary.demonstratedReadinessPct}%`
              : "—"}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {readiness.careerTitle}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-3.5">
          <p className="text-xs font-medium text-muted-foreground">
            Assessment Coverage
          </p>
          <p className="mt-1 text-2xl font-bold text-teal-deep">
            {readiness.coverageMetrics
              ? `${readiness.coverageMetrics.assessmentCoveragePct}%`
              : "0%"}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {readiness.coverageMetrics
              ? `${readiness.coverageMetrics.assessedSkillsCount}/${readiness.coverageMetrics.totalRequiredSkillsCount} skills verified`
              : "No skills assessed"}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-3.5">
          <p className="text-xs font-medium text-muted-foreground">
            Roadmap Completion
          </p>
          <p className="mt-1 text-2xl font-bold text-teal-deep">
            {deterministic.completionPercentage}%
          </p>
          <p className="text-[11px] text-muted-foreground">
            {deterministic.completedCount}/{deterministic.totalMilestones} tasks
            completed
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-3.5">
          <p className="text-xs font-medium text-muted-foreground">
            Assessment Growth
          </p>
          <p className="mt-1 text-2xl font-bold text-teal-deep">
            {growth
              ? `${growth.overallDelta >= 0 ? "+" : ""}${growth.overallDelta} pts`
              : "Baseline"}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {growth
              ? `${growth.previousAttemptScore}% → ${growth.currentAttemptScore}%`
              : `${careerAssessments.length} attempt recorded`}
          </p>
        </div>

        <div className="col-span-2 rounded-xl border border-border bg-card p-3.5 sm:col-span-1">
          <p className="text-xs font-medium text-muted-foreground">
            Planned Study Pace
          </p>
          <p className="mt-1 text-2xl font-bold text-teal-deep">
            {profile.weeklyLearningHours}h/wk
          </p>
          <p className="text-[11px] text-muted-foreground">
            ~{dailyHours}h/day (5-day plan)
          </p>
        </div>
      </div>

      {/* 2. Assessment Growth Visualization & 3. Competency Comparison */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="border-border bg-card">
          <CardHeader className="border-b border-border/70">
            <CardTitle className="flex items-center gap-2 text-base text-teal-deep">
              <BarChart3
                className="size-4 text-emerald-brand"
                aria-hidden="true"
              />
              Assessment Score History ({readiness.careerTitle})
            </CardTitle>
            <CardDescription>
              Verified diagnostic scores across your historical attempts for
              this career track.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-5">
            {careerAssessments.length === 0 ? (
              <div className="space-y-3 rounded-lg border border-dashed border-border bg-background/60 p-4 text-xs text-muted-foreground">
                <p>
                  No assessment attempts recorded yet for {readiness.careerTitle}.
                  Complete an assessment to establish your verified baseline.
                </p>
                <Link
                  href="/dashboard/assessment"
                  className={buttonVariants({ size: "sm" })}
                >
                  Take Skill Assessment
                  <ArrowRight className="ml-1 size-3.5" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex h-36 items-end gap-3 border-b border-border/70 pb-2">
                  {careerAssessments.map((attempt, idx) => (
                    <div
                      key={attempt.id}
                      className="flex flex-1 flex-col items-center gap-1"
                    >
                      <span className="font-mono text-[11px] font-semibold text-teal-deep">
                        {attempt.overallScore}%
                      </span>
                      <div className="flex w-full max-w-12 items-end justify-center rounded-t-md bg-sage-tint/40 h-24">
                        <div
                          className="w-full rounded-t-md bg-emerald-brand transition-all"
                          style={{
                            height: `${Math.max(8, attempt.overallScore)}%`,
                          }}
                        />
                      </div>
                      <span className="text-[10px] text-muted-foreground">
                        #{idx + 1} · {formatShortUtcDate(attempt.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Showing {careerAssessments.length} attempt(s)</span>
                  <Link
                    href="/dashboard/assessment"
                    className="font-medium text-emerald-brand hover:underline"
                  >
                    Retake / View History
                  </Link>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardHeader className="border-b border-border/70">
            <CardTitle className="flex items-center gap-2 text-base text-teal-deep">
              <TrendingUp
                className="size-4 text-emerald-brand"
                aria-hidden="true"
              />
              Competency Improvement &amp; Remaining Gaps
            </CardTitle>
            <CardDescription>
              Percentage-point changes between previous and latest attempts,
              plus remaining gaps below 80%.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 pt-5 text-xs">
            {growth ? (
              <div className="space-y-2">
                {growth.improvedCompetencies.length > 0 && (
                  <div className="rounded-lg border border-emerald-brand/30 bg-sage-tint/25 p-3">
                    <p className="font-semibold text-teal-deep">
                      Improved Competencies
                    </p>
                    <ul className="mt-1 space-y-1 text-teal-deep/90">
                      {growth.improvedCompetencies.map((c) => (
                        <li
                          key={c.skill}
                          className="flex items-center justify-between"
                        >
                          <span>{c.skill}</span>
                          <span className="font-mono font-semibold text-emerald-brand">
                            {c.previousScore}% → {c.currentScore}% (+{c.delta}{" "}
                            pts)
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <div className="rounded-lg border border-amber-accent/40 bg-amber-accent/10 p-3">
                  <p className="font-semibold text-teal-deep">
                    Remaining Skill Gaps (&lt;80%)
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    {growth.remainingWeaknesses.length > 0
                      ? growth.remainingWeaknesses
                          .map((w) => `${w.skill} (${w.currentScore}%)`)
                          .join(", ")
                      : "No assessed competencies below 80%."}
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-border bg-background/60 p-4 text-muted-foreground">
                Complete at least two assessments for {readiness.careerTitle} to
                compare competency score changes over time.
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 4. Visual Milestone Tracking & 5. Weekly/Daily Action Plan */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="border-border bg-card">
          <CardHeader className="border-b border-border/70">
            <CardTitle className="flex items-center gap-2 text-base text-teal-deep">
              <Target
                className="size-4 text-emerald-brand"
                aria-hidden="true"
              />
              Milestone Execution Tracker
            </CardTitle>
            <CardDescription>
              Task completion tracks roadmap progress separately from assessed
              skill mastery.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 pt-5 text-xs">
            {deterministic.totalMilestones === 0 ? (
              <div className="space-y-3 rounded-lg border border-dashed border-border bg-background/60 p-4 text-muted-foreground">
                <p>
                  No adaptive roadmap generated yet for {readiness.careerTitle}.
                </p>
                <Link
                  href="/dashboard/roadmap"
                  className={buttonVariants({ size: "sm" })}
                >
                  Generate Adaptive Roadmap
                  <ArrowRight className="ml-1 size-3.5" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <>
                {nextPriorityMilestone && (
                  <div className="rounded-lg border border-emerald-brand/40 bg-sage-tint/35 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge variant="active" dot>
                        Next Priority Task
                      </StatusBadge>
                      <span className="font-mono text-muted-foreground">
                        Week {nextPriorityMilestone.weekNumber} ·{" "}
                        {nextPriorityMilestone.estimatedHours}h
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-teal-deep">
                      {nextPriorityMilestone.title} (
                      {nextPriorityMilestone.skill})
                    </p>
                  </div>
                )}

                {deterministic.completedMilestones.length > 0 && (
                  <div>
                    <p className="font-semibold text-teal-deep">
                      Completed ({deterministic.completedMilestones.length})
                    </p>
                    <ul className="mt-1 space-y-1 text-muted-foreground">
                      {deterministic.completedMilestones.map((m) => (
                        <li
                          key={m.milestoneKey}
                          className="flex items-center gap-1.5"
                        >
                          <CheckCircle2
                            className="size-3.5 shrink-0 text-emerald-brand"
                            aria-hidden="true"
                          />
                          <span>
                            {m.title} ({m.skill})
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {upcomingMilestones.length > 0 && (
                  <div>
                    <p className="font-semibold text-teal-deep">
                      Upcoming ({upcomingMilestones.length})
                    </p>
                    <ul className="mt-1 list-disc pl-4 space-y-1 text-muted-foreground">
                      {upcomingMilestones.map((m) => (
                        <li key={m.milestoneKey}>
                          Week {m.weekNumber}: {m.title} ({m.skill} ·{" "}
                          {m.estimatedHours}h)
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardHeader className="border-b border-border/70">
            <CardTitle className="flex items-center gap-2 text-base text-teal-deep">
              <Clock
                className="size-4 text-emerald-brand"
                aria-hidden="true"
              />
              Weekly &amp; Daily Action Plan ({profile.weeklyLearningHours}
              h/week)
            </CardTitle>
            <CardDescription>
              Planned schedule (~{dailyHours}h/study day) grounded in your
              profile commitment and pending milestones.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-5 text-xs">
            {deterministic.pendingMilestones.length > 0 ? (
              <ul className="space-y-2">
                {deterministic.pendingMilestones.slice(0, 3).map((m) => (
                  <li
                    key={m.milestoneKey}
                    className="rounded-lg border border-border bg-background/70 p-3"
                  >
                    <div className="flex items-center justify-between font-semibold text-teal-deep">
                      <span>
                        Week {m.weekNumber}: {m.title}
                      </span>
                      <span className="font-mono">{m.estimatedHours}h</span>
                    </div>
                    <p className="mt-0.5 text-muted-foreground">
                      Suggested split: ~
                      {Math.min(
                        dailyHours,
                        Math.round((m.estimatedHours / 5) * 10) / 10
                      )}
                      h/day across 5 sessions ({m.skill}).
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">
                {deterministic.totalMilestones > 0
                  ? "All current roadmap milestones are completed. Proceed to Placement Readiness or Projects."
                  : "Generate a roadmap to populate weekly and daily study tasks."}
              </p>
            )}

            <Link
              href="/dashboard/roadmap"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Open Adaptive Roadmap
              <ArrowRight className="ml-1 size-3.5" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* 6. Advisory AI Progress Coach */}
      <Card className="border-border bg-card">
        <CardHeader className="border-b border-border/70">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base text-teal-deep">
              <Sparkles
                className="size-4 text-emerald-brand"
                aria-hidden="true"
              />
              AI Progress Coach (Model: {modelUsed})
            </CardTitle>
            <StatusBadge variant="upcoming">Advisory Guidance</StatusBadge>
          </div>
          <CardDescription>{progress.summary}</CardDescription>
        </CardHeader>
        <CardContent className="pt-4 text-sm">
          <p className="font-semibold text-teal-deep">
            Recommended Next Steps
          </p>
          <ul className="mt-1.5 list-disc pl-5 space-y-1 text-muted-foreground">
            {progress.nextSteps?.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
