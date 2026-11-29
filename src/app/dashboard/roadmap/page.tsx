import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { RoadmapView } from "@/components/roadmap/roadmap-view";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { computeCoverageMetrics } from "@/lib/roadmap-engine";
import { computeDeterministicSkillGaps } from "@/lib/skill-gap-engine";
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
  getRoadmapHistoryForUser,
  selectLatestRoadmapForCareer,
} from "@/services/db/roadmaps";
import { cn } from "@/lib/utils";

async function RoadmapContent() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login?next=/dashboard/roadmap");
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
    return (
      <DashboardShell
        title="Career Roadmap"
        subtitle="Personalised, prerequisite-aware weekly learning plan."
        userEmail={user.email}
      >
        <div
          role="alert"
          className="rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
        >
          Unable to load roadmap: {profileError ?? assessError ?? roadmapError}
        </div>
      </DashboardShell>
    );
  }

  if (!profile) {
    return (
      <DashboardShell
        title="Career Roadmap"
        subtitle="Complete your baseline profile to unlock your adaptive roadmap."
        userEmail={user.email}
      >
        <Card className="max-w-xl border-border bg-card">
          <CardHeader>
            <CardTitle className="text-xl text-teal-deep">
              Student profile required
            </CardTitle>
            <CardDescription>
              Complete the 3-step onboarding first so CareerOS AI can tailor
              weekly milestones to your available hours and timeline.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/onboarding"
              className={cn(
                buttonVariants({ size: "lg" }),
                "bg-teal-deep text-warm-sand hover:bg-emerald-brand"
              )}
            >
              Begin Setup
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>
      </DashboardShell>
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

  return (
    <DashboardShell
      title="Career Roadmap"
      subtitle="Personalised, prerequisite-aware weekly learning milestones."
      userEmail={user.email}
    >
      <RoadmapView
        career={career}
        initialRoadmap={latestRoadmap}
        initialHistory={roadmaps}
        coverageMetrics={coverageMetrics}
        initialIsStale={isStale}
      />
    </DashboardShell>
  );
}

export default function RoadmapPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <RoadmapContent />
    </Suspense>
  );
}
