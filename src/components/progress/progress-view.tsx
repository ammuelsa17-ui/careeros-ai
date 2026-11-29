import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { calculateRoadmapProgress } from "@/lib/progress-engine";
import { computeConnectedInputSignature } from "@/lib/digital-twin-engine";
import type { ProgressSummary } from "@/schemas/progress";
import { generateProgressTracking } from "@/services/ai/gemini-progress-tracking";
import {
  getAuthenticatedUser,
  getStudentProfileForUser,
} from "@/services/db/profiles";
import { getCareerDiscoveryForUser } from "@/services/db/career-discovery";
import { resolveCareerForAssessment } from "@/services/db/assessments";
import {
  getRoadmapHistoryForUser,
  selectLatestRoadmapForCareer,
} from "@/services/db/roadmaps";
import { createClient } from "@/services/db/supabase/server";

export async function ProgressView() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login?next=/dashboard/progress");
  }

  const [
    { profile, error: profileError },
    { discovery },
    { roadmaps, error: roadmapError },
  ] = await Promise.all([
    getStudentProfileForUser(user.id),
    getCareerDiscoveryForUser(user.id),
    getRoadmapHistoryForUser(user.id),
  ]);

  if (profileError || roadmapError) {
    return (
      <div className="text-destructive">
        Failed to load progress: {profileError ?? roadmapError}
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Complete onboarding to track your career progress.
        </p>
        <Link href="/onboarding" className={buttonVariants({ size: "sm" })}>
          Complete Onboarding
          <ArrowRight className="ml-1 size-3.5" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  const activeCareer = resolveCareerForAssessment({
    selectedCareerId: discovery?.selectedCareerId ?? null,
    profile,
  });
  const latestRoadmap = selectLatestRoadmapForCareer(roadmaps, activeCareer.id);
  const deterministic = calculateRoadmapProgress(latestRoadmap);
  const currentSignature = computeConnectedInputSignature({
    careerId: latestRoadmap?.careerId ?? null,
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
      const generated = await generateProgressTracking({
        profile,
        roadmap: latestRoadmap,
      });
      progress = { ...generated.progress, inputSignature: currentSignature };
      modelUsed = generated.modelUsed;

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
        return (
          <div className="text-destructive">
            Failed to save progress: {upsertError.message}
          </div>
        );
      }
    } catch (err) {
      return (
        <div className="text-destructive">
          {err instanceof Error ? err.message : "Failed to load progress."}
        </div>
      );
    }
  }

  const milestonesCompleted = deterministic.milestonesCompleted;

  return (
    <Card className="border-border bg-card">
      <CardHeader className="border-b border-border/70">
        <CardTitle className="text-teal-deep">
          Progress Summary ({deterministic.completedCount}/{deterministic.totalMilestones} milestones · {deterministic.completionPercentage}% · Model: {modelUsed})
        </CardTitle>
        <CardDescription>{progress.summary}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 pt-4">
        <div>
          <strong>Completed Milestones:</strong>
          {milestonesCompleted.length > 0 ? (
            <ul className="list-disc pl-5 mt-1 space-y-1">
              {milestonesCompleted.map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground mt-1">
              No roadmap milestones completed yet.
            </p>
          )}
        </div>
        <div>
          <strong>Next Steps:</strong>
          <ul className="list-disc pl-5 mt-1 space-y-1">
            {progress.nextSteps?.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
        {deterministic.pendingMilestones.length > 0 && (
          <div className="rounded-lg border border-emerald-brand/30 bg-sage-tint/30 p-3.5 text-xs">
            <p className="font-semibold text-teal-deep">
              Weekly &amp; Daily Action Plan ({profile.weeklyLearningHours}h/week · ~
              {Math.max(1, Math.round((profile.weeklyLearningHours / 5) * 10) / 10)}h/study day)
            </p>
            <ul className="mt-1.5 list-disc pl-4 space-y-1 text-teal-deep/90">
              {deterministic.pendingMilestones.slice(0, 2).map((m) => (
                <li key={m.milestoneKey}>
                  <strong>Week {m.weekNumber} ({m.skill}):</strong> {m.title} —{" "}
                  {m.estimatedHours}h target
                </li>
              ))}
            </ul>
          </div>
        )}
        <Link
          href="/dashboard/roadmap"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          Open Roadmap
          <ArrowRight className="ml-1 size-3.5" aria-hidden="true" />
        </Link>
      </CardContent>
    </Card>
  );
}
