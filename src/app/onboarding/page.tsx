import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";
import { buttonVariants } from "@/components/ui/button";
import {
  getAuthenticatedUser,
  getStudentProfileForUser,
} from "@/services/db/profiles";
import { cn } from "@/lib/utils";

async function OnboardingContent() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login?next=/onboarding");
  }

  const { profile } = await getStudentProfileForUser(user.id);

  return (
    <DashboardShell
      title="Profile Setup"
      subtitle="Establish your academic baseline, skills, and target direction."
      userEmail={user.email}
      headerAction={
        <Link
          href="/dashboard"
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "border-border bg-card text-teal-deep hover:bg-sage-tint/60"
          )}
        >
          Back to Dashboard
        </Link>
      }
    >
      <OnboardingWizard initialProfile={profile} />
    </DashboardShell>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <OnboardingContent />
    </Suspense>
  );
}
