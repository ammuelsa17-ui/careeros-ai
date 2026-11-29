import { Suspense } from "react";
import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ProgressView } from "@/components/progress/progress-view";
import { getAuthenticatedUser } from "@/services/db/profiles";

async function ProgressPageContent() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login?next=/dashboard/progress");
  }

  return (
    <DashboardShell
      title="Career Growth Analytics"
      subtitle="Verified assessment trends, competency growth, milestone execution, and weekly study plan."
      userEmail={user.email}
    >
      <ProgressView />
    </DashboardShell>
  );
}

export default function ProgressPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <ProgressPageContent />
    </Suspense>
  );
}
