import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { CareerDiscoveryView } from "@/components/discovery/career-discovery-view";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { rankAllCareerPaths } from "@/lib/career-compatibility";
import {
  computeProfileSignature,
  getCareerDiscoveryForUser,
} from "@/services/db/career-discovery";
import {
  getAuthenticatedUser,
  getStudentProfileForUser,
} from "@/services/db/profiles";
import { cn } from "@/lib/utils";

async function DiscoveryContent() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login?next=/dashboard/discovery");
  }

  const { profile, error: profileError } = await getStudentProfileForUser(
    user.id
  );

  if (profileError) {
    return (
      <DashboardShell
        title="Career Discovery"
        subtitle="Explore technology career paths tailored to your profile."
        userEmail={user.email}
      >
        <div
          role="alert"
          className="rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
        >
          Unable to load your student profile: {profileError}
        </div>
      </DashboardShell>
    );
  }

  if (!profile) {
    return (
      <DashboardShell
        title="Career Discovery"
        subtitle="Complete your baseline profile to unlock career matching."
        userEmail={user.email}
      >
        <Card className="max-w-xl border-border bg-card">
          <CardHeader>
            <CardTitle className="text-xl text-teal-deep">
              Student profile required
            </CardTitle>
            <CardDescription>
              Complete the 3-step onboarding first so CareerOS AI can evaluate
              your skills, interests, and timeline across 10 technology paths.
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

  const { discovery } = await getCareerDiscoveryForUser(user.id);
  const currentSignature = computeProfileSignature(profile);
  const isStale = discovery
    ? discovery.profileSignature !== currentSignature
    : true;
  const allPaths = rankAllCareerPaths(profile);

  return (
    <DashboardShell
      title="Career Discovery"
      subtitle="Explainable compatibility across 10 curated technology career paths."
      userEmail={user.email}
    >
      <CareerDiscoveryView
        profile={profile}
        initialDiscovery={discovery}
        initialIsStale={isStale}
        allPaths={allPaths}
      />
    </DashboardShell>
  );
}

export default function CareerDiscoveryPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <DiscoveryContent />
    </Suspense>
  );
}
