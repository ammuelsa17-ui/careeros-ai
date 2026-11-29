import { Suspense } from "react";
import { redirect } from "next/navigation";
import { DigitalTwinView } from "@/components/digital-twin/digital-twin-view";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { getAuthenticatedUser } from "@/services/db/profiles";

async function DigitalTwinContent() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login?next=/dashboard/digital-twin");
  }

  return (
    <DashboardShell
      title="Career Digital Twin"
      subtitle="Your evolving skill, project, and readiness representation."
      userEmail={user.email}
    >
      <DigitalTwinView />
    </DashboardShell>
  );
}

export default function DigitalTwinPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <DigitalTwinContent />
    </Suspense>
  );
}
