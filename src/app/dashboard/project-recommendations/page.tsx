import { Suspense } from "react";
import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ProjectList } from "@/components/project-recommendations/project-list";
import { getAuthenticatedUser } from "@/services/db/profiles";

async function ProjectRecommendationsContent() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login?next=/dashboard/project-recommendations");
  }

  return (
    <DashboardShell
      title="Project Recommendations"
      subtitle="Hands-on portfolio projects aligned with your target career and interests."
      userEmail={user.email}
    >
      <ProjectList />
    </DashboardShell>
  );
}

export default function ProjectRecommendationsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <ProjectRecommendationsContent />
    </Suspense>
  );
}
