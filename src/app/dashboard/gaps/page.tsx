import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { SkillGapView } from "@/components/gaps/skill-gap-view";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
  computeGapInputSignature,
  getSkillGapAnalysisForUser,
} from "@/services/db/skill-gaps";
import { cn } from "@/lib/utils";

async function SkillGapsContent() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login?next=/dashboard/gaps");
  }

  const [
    { profile, error: profileError },
    { discovery },
    { assessments, error: assessError },
    { analysis, error: gapError },
  ] = await Promise.all([
    getStudentProfileForUser(user.id),
    getCareerDiscoveryForUser(user.id),
    getSkillAssessmentsForUser(user.id),
    getSkillGapAnalysisForUser(user.id),
  ]);

  if (profileError || assessError || gapError) {
    return (
      <DashboardShell
        title="Skill Gap Analysis"
        subtitle="Compare target competencies against assessment-verified skills."
        userEmail={user.email}
      >
        <div
          role="alert"
          className="rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
        >
          Unable to load skill gap analysis:{" "}
          {profileError ?? assessError ?? gapError}
        </div>
      </DashboardShell>
    );
  }

  if (!profile) {
    return (
      <DashboardShell
        title="Skill Gap Analysis"
        subtitle="Complete your baseline profile to unlock skill gap analysis."
        userEmail={user.email}
      >
        <Card className="max-w-xl border-border bg-card">
          <CardHeader>
            <CardTitle className="text-xl text-teal-deep">
              Student profile required
            </CardTitle>
            <CardDescription>
              Complete the 3-step onboarding and a Skill Assessment first to
              view your competency gaps.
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

  const isStale = analysis ? analysis.inputSignature !== currentSignature : true;

  return (
    <DashboardShell
      title="Skill Gap Analysis"
      subtitle="Required competencies vs. assessment-supported proficiency."
      userEmail={user.email}
    >
      <SkillGapView
        career={career}
        hasAssessment={Boolean(latestAssessment)}
        deterministic={deterministic}
        initialAnalysis={analysis}
        initialIsStale={isStale}
      />
    </DashboardShell>
  );
}

export default function SkillGapsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <SkillGapsContent />
    </Suspense>
  );
}
