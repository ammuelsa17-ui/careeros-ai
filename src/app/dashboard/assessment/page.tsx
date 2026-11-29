import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { SkillAssessmentView } from "@/components/assessment/skill-assessment-view";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { selectQuestionsForCareer } from "@/lib/assessment-engine";
import {
  getSkillAssessmentsForUser,
  resolveCareerForAssessment,
} from "@/services/db/assessments";
import { getCareerDiscoveryForUser } from "@/services/db/career-discovery";
import {
  getAuthenticatedUser,
  getStudentProfileForUser,
} from "@/services/db/profiles";
import { cn } from "@/lib/utils";

async function AssessmentContent() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login?next=/dashboard/assessment");
  }

  const [
    { profile, error: profileError },
    { discovery },
    { assessments, error: historyError },
  ] = await Promise.all([
    getStudentProfileForUser(user.id),
    getCareerDiscoveryForUser(user.id),
    getSkillAssessmentsForUser(user.id),
  ]);

  if (profileError || historyError) {
    return (
      <DashboardShell
        title="Skill Assessment"
        subtitle="Deterministic skill diagnostic and competency verification."
        userEmail={user.email}
      >
        <div
          role="alert"
          className="rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
        >
          Unable to load assessment data: {profileError ?? historyError}
        </div>
      </DashboardShell>
    );
  }

  if (!profile) {
    return (
      <DashboardShell
        title="Skill Assessment"
        subtitle="Complete your baseline profile to unlock skill diagnostics."
        userEmail={user.email}
      >
        <Card className="max-w-xl border-border bg-card">
          <CardHeader>
            <CardTitle className="text-xl text-teal-deep">
              Student profile required
            </CardTitle>
            <CardDescription>
              Complete the 3-step onboarding first so CareerOS AI can tailor
              assessment questions to your target career and self-reported
              skills.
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

  const questions = selectQuestionsForCareer(career, profile.skills, 8);

  return (
    <DashboardShell
      title="Skill Assessment"
      subtitle="Verify self-reported skills against curated, deterministic diagnostics."
      userEmail={user.email}
    >
      <SkillAssessmentView
        initialCareer={career}
        initialQuestions={questions}
        initialHistory={assessments}
        selfReportedSkills={profile.skills}
      />
    </DashboardShell>
  );
}

export default function SkillAssessmentPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <AssessmentContent />
    </Suspense>
  );
}
