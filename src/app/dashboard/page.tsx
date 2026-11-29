import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Clock,
  Compass,
  GraduationCap,
  Layers,
  Pencil,
  Sparkles,
  Target,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  getAuthenticatedUser,
} from "@/services/db/profiles";
import { getUnifiedCareerReadinessForUser } from "@/services/db/readiness";
import { cn } from "@/lib/utils";

const UPCOMING_MODULES = [
  {
    title: "Skill Baseline Diagnostic",
    description:
      "Structured intake for coursework, projects, and technical strengths.",
    status: "Upcoming",
  },
  {
    title: "Adaptive Career Roadmap",
    description:
      "Prioritized milestones tailored to your target role and current gaps.",
    status: "Upcoming",
  },
  {
    title: "Readiness Proof Ledger",
    description:
      "Track verified projects and artifacts demonstrating role readiness.",
    status: "Upcoming",
  },
] as const;

async function DashboardContent() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login?next=/dashboard");
  }

  const readiness = await getUnifiedCareerReadinessForUser(user.id);
  const { profile, error: profileError } = readiness;

  return (
    <DashboardShell
      title="Career Workspace"
      subtitle={
        profile
          ? "Your saved career baseline and active direction."
          : "Establish your baseline to unlock adaptive career guidance."
      }
      userEmail={user.email}
      headerAction={
        <Link
          href="/onboarding"
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "border-border bg-card text-teal-deep hover:bg-sage-tint/60"
          )}
        >
          {profile ? (
            <>
              <Pencil className="size-3.5" aria-hidden="true" />
              Edit Profile
            </>
          ) : (
            <>
              Begin Setup
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </>
          )}
        </Link>
      }
    >
      {profileError && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
        >
          Unable to load profile: {profileError}
        </div>
      )}

      {profile && readiness.gapSummary && readiness.coverageMetrics && (
        <section
          aria-label="Unified Career Readiness"
          className="mb-6 space-y-4"
        >
          {/* Next Best Action Callout */}
          <Card className="border-emerald-brand/40 bg-sage-tint/40">
            <CardHeader className="pb-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <StatusBadge
                      variant={
                        readiness.nextBestAction.urgency === "high"
                          ? "active"
                          : readiness.nextBestAction.urgency === "ready"
                            ? "ready"
                            : "upcoming"
                      }
                      dot
                    >
                      Next Best Action · {readiness.nextBestAction.category}
                    </StatusBadge>
                  </div>
                  <CardTitle className="text-lg text-teal-deep">
                    {readiness.nextBestAction.title}
                  </CardTitle>
                  <CardDescription className="text-teal-deep/80">
                    {readiness.nextBestAction.reason}
                  </CardDescription>
                </div>
                <Link
                  href={readiness.nextBestAction.href}
                  className={cn(
                    buttonVariants({ variant: "default", size: "sm" }),
                    "shrink-0 bg-teal-deep text-warm-sand hover:bg-emerald-brand hover:text-warm-sand"
                  )}
                >
                  <Sparkles className="size-3.5" aria-hidden="true" />
                  {readiness.nextBestAction.ctaLabel}
                  <ArrowRight className="ml-1 size-3.5" aria-hidden="true" />
                </Link>
              </div>
            </CardHeader>
          </Card>

          {/* Unified Readiness KPI Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="rounded-xl border border-border bg-card p-3.5">
              <p className="text-xs font-medium text-muted-foreground">
                Target Role
              </p>
              <p className="mt-1 truncate text-sm font-semibold text-teal-deep">
                {readiness.careerTitle}
              </p>
              <Link
                href="/dashboard/discovery"
                className="mt-1 inline-block text-[11px] font-medium text-emerald-brand hover:underline"
              >
                Change role
              </Link>
            </div>
            <div className="rounded-xl border border-border bg-card p-3.5">
              <p className="text-xs font-medium text-muted-foreground">
                Assessed Readiness
              </p>
              <p className="mt-1 text-2xl font-bold text-teal-deep">
                {readiness.hasAssessment
                  ? `${readiness.gapSummary.demonstratedReadinessPct}%`
                  : "—"}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {readiness.hasAssessment
                  ? "Verified competencies"
                  : "No assessment yet"}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-3.5">
              <p className="text-xs font-medium text-muted-foreground">
                Assessment Coverage
              </p>
              <p className="mt-1 text-2xl font-bold text-teal-deep">
                {readiness.coverageMetrics.assessmentCoveragePct}%
              </p>
              <p className="text-[11px] text-muted-foreground">
                {readiness.coverageMetrics.assessedSkillsCount} of{" "}
                {readiness.coverageMetrics.totalRequiredSkillsCount} skills
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-3.5">
              <p className="text-xs font-medium text-muted-foreground">
                Priority Skill Gaps
              </p>
              <p className="mt-1 text-2xl font-bold text-teal-deep">
                {readiness.gapSummary.priorityGaps.length}
              </p>
              <Link
                href="/dashboard/gaps"
                className="mt-0.5 inline-block text-[11px] font-medium text-emerald-brand hover:underline"
              >
                {readiness.gapSummary.priorityGaps.length > 0
                  ? `Top: ${readiness.gapSummary.priorityGaps[0].skill}`
                  : "View breakdown"}
              </Link>
            </div>
            <div className="col-span-2 rounded-xl border border-border bg-card p-3.5 sm:col-span-1">
              <p className="text-xs font-medium text-muted-foreground">
                Roadmap Progress
              </p>
              <p className="mt-1 text-2xl font-bold text-teal-deep">
                {readiness.roadmapProgress.completionPercentage}%
              </p>
              <p className="text-[11px] text-muted-foreground">
                {readiness.roadmapProgress.completedCount}/
                {readiness.roadmapProgress.totalMilestones} milestones
              </p>
            </div>
          </div>
          {/* 4-Step CareerOS AI Placement Journey */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: "1",
                title: "Discover Your Potential",
                desc: "Explore 10 curated career tracks",
                href: "/dashboard/discovery",
              },
              {
                step: "2",
                title: "Evaluate Your Readiness",
                desc: "Verify skills & inspect gaps",
                href: "/dashboard/assessment",
              },
              {
                step: "3",
                title: "Build Your Strategy",
                desc: "Follow adaptive roadmap & projects",
                href: "/dashboard/roadmap",
              },
              {
                step: "4",
                title: "Prepare for Opportunities",
                desc: "Digital Twin & Placement Center",
                href: "/dashboard/interview",
              },
            ].map((item) => (
              <Link
                key={item.step}
                href={item.href}
                className="group flex items-center gap-3 rounded-xl border border-border bg-card p-3 transition-colors hover:border-emerald-brand/50 hover:bg-sage-tint/25"
              >
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-teal-deep text-xs font-bold text-warm-sand">
                  {item.step}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-teal-deep group-hover:text-emerald-brand">
                    {item.title}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {item.desc}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Main Profile View or Empty State */}
        {profile ? (
          <Card className="lg:col-span-7 border-border bg-card">
            <CardHeader className="border-b border-border/70">
              <div className="flex items-center justify-between gap-3">
                <StatusBadge variant="ready" dot>
                  Profile Active
                </StatusBadge>
                <span className="font-mono text-xs text-muted-foreground">
                  Saved in PostgreSQL
                </span>
              </div>
              <CardTitle className="mt-3 text-2xl text-teal-deep">
                {profile.targetCareer}
              </CardTitle>
              <CardDescription>
                Your career profile is persisted and isolated to your account.
              </CardDescription>
            </CardHeader>

            <CardContent className="flex flex-col gap-5 pt-6">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-border bg-background/70 p-3.5">
                  <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <GraduationCap
                      className="size-3.5 text-emerald-brand"
                      aria-hidden="true"
                    />
                    <span>Education</span>
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-teal-deep">
                    {profile.education}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {profile.academicYear}
                  </p>
                </div>

                <div className="rounded-lg border border-border bg-background/70 p-3.5">
                  <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <Clock
                      className="size-3.5 text-emerald-brand"
                      aria-hidden="true"
                    />
                    <span>Weekly Pace</span>
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-teal-deep">
                    {profile.weeklyLearningHours} hrs / week
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Committed learning time
                  </p>
                </div>

                <div className="rounded-lg border border-border bg-background/70 p-3.5">
                  <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <Target
                      className="size-3.5 text-amber-accent"
                      aria-hidden="true"
                    />
                    <span>Timeline</span>
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-teal-deep">
                    {profile.targetTimeline}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Target horizon
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Current Skills ({profile.skills.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {profile.skills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-full border border-emerald-brand/30 bg-sage-tint px-2.5 py-1 text-xs font-medium text-teal-deep"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Career Interests ({profile.interests.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {profile.interests.map((interest) => (
                    <span
                      key={interest}
                      className="rounded-full border border-teal-deep/20 bg-teal-deep px-2.5 py-1 text-xs font-medium text-warm-sand"
                    >
                      {interest}
                    </span>
                  ))}
                </div>
              </div>
            </CardContent>

            <CardFooter className="justify-between gap-3 text-xs text-muted-foreground">
              <Link
                href="/dashboard/discovery"
                className={cn(
                  buttonVariants({ size: "sm" }),
                  "bg-teal-deep text-warm-sand hover:bg-emerald-brand"
                )}
              >
                <Compass className="size-3.5" aria-hidden="true" />
                Open Career Discovery
              </Link>
              <Link
                href="/onboarding"
                className="font-semibold text-emerald-brand underline-offset-4 hover:underline"
              >
                Update profile
              </Link>
            </CardFooter>
          </Card>
        ) : (
          <Card className="lg:col-span-7 border-border bg-card">
            <CardHeader className="border-b border-border/70">
              <div className="flex items-center justify-between gap-3">
                <StatusBadge variant="active" dot>
                  Onboarding Entry Point
                </StatusBadge>
                <span className="font-mono text-xs text-muted-foreground">
                  Step 0 of 3
                </span>
              </div>
              <CardTitle className="mt-3 text-2xl text-teal-deep">
                Your career profile is not configured yet
              </CardTitle>
              <CardDescription>
                Complete the 3-step setup to record your academic background,
                skills, interests, and target career direction.
              </CardDescription>
            </CardHeader>

            <CardContent className="pt-6">
              <div className="rounded-xl border border-dashed border-emerald-brand/40 bg-sage-tint/35 p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3.5">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-teal-deep text-warm-sand">
                      <Compass className="size-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-teal-deep">
                        3-Step Student Baseline
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Education &amp; year · Skills &amp; interests · Target
                        career &amp; weekly hours
                      </p>
                    </div>
                  </div>

                  <Link
                    href="/onboarding"
                    className={cn(
                      buttonVariants({ size: "lg" }),
                      "h-10 shrink-0 bg-teal-deep px-5 text-warm-sand hover:bg-emerald-brand"
                    )}
                  >
                    Begin Setup
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </CardContent>

            <CardFooter className="justify-between gap-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Sparkles
                  className="size-3.5 text-emerald-brand"
                  aria-hidden="true"
                />
                Protected by Supabase Row Level Security
              </span>
              <StatusBadge variant="ready">Ready</StatusBadge>
            </CardFooter>
          </Card>
        )}

        <Card className="lg:col-span-5 border-border bg-card">
          <CardHeader className="border-b border-border/70">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base text-teal-deep">
                <Layers className="size-4 text-emerald-brand" aria-hidden="true" />
                Digital Twin
              </CardTitle>
              <Link
                href="/dashboard/digital-twin"
                className={cn(
                  buttonVariants({ variant: "default", size: "sm" }),
                  "bg-teal-deep text-warm-sand hover:bg-emerald-brand hover:text-warm-sand"
                )}
              >
                View Twin
                <ArrowRight className="ml-1 size-3.5" aria-hidden="true" />
              </Link>
            </div>
            <CardDescription>
              Visual representation of your career persona with skills and projects.
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="lg:col-span-5 border-border bg-card">
          <CardHeader className="border-b border-border/70">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base text-teal-deep">
                <Layers className="size-4 text-emerald-brand" aria-hidden="true" />
                Interview Preparation
              </CardTitle>
              <Link
                href="/dashboard/interview"
                className={cn(
                  buttonVariants({ variant: "default", size: "sm" }),
                  "bg-teal-deep text-warm-sand hover:bg-emerald-brand hover:text-warm-sand"
                )}
              >
                Practice
                <ArrowRight className="ml-1 size-3.5" aria-hidden="true" />
              </Link>
            </div>
            <CardDescription>
              Mock interview questions tailored to your target role.
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="lg:col-span-5 border-border bg-card">
          <CardHeader className="border-b border-border/70">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base text-teal-deep">
                <Layers className="size-4 text-emerald-brand" aria-hidden="true" />
                Project Recommendations
              </CardTitle>
              <Link
                href="/dashboard/project-recommendations"
                className={cn(
                  buttonVariants({ variant: "default", size: "sm" }),
                  "bg-teal-deep text-warm-sand hover:bg-emerald-brand hover:text-warm-sand"
                )}
              >
                View Recommendations
                <ArrowRight className="ml-1 size-3.5" aria-hidden="true" />
              </Link>
            </div>
            <CardDescription>
              AI‑generated projects matching your interests, education and weekly learning capacity.
            </CardDescription>
          </CardHeader>
        </Card>

<Card className="lg:col-span-5 border-border bg-card">
  <CardHeader className="border-b border-border/70">
    <div className="flex items-center justify-between">
      <CardTitle className="flex items-center gap-2 text-base text-teal-deep">
        <Layers className="size-4 text-emerald-brand" aria-hidden="true" />
        Adaptive Career Roadmap
      </CardTitle>
      <Link
        href="/dashboard/roadmap"
        className={cn(
          buttonVariants({ variant: "outline", size: "sm" }),
          "bg-teal-deep text-warm-sand hover:bg-emerald-brand"
        )}
      >
        Open Roadmap
        <ArrowRight className="ml-1 size-3.5" aria-hidden="true" />
      </Link>
    </div>
    <CardDescription>
      Prioritized milestones tailored to your target role and current gaps.
    </CardDescription>
  </CardHeader>
</Card>

{/* Upcoming Workspace Modules */}
        <Card className="lg:col-span-5 border-border bg-card">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base text-teal-deep">
                <Layers
                  className="size-4 text-emerald-brand"
                  aria-hidden="true"
                />
                Upcoming Modules
              </CardTitle>
              <StatusBadge variant="upcoming" dot>
                In Roadmap
              </StatusBadge>
            </div>
            <CardDescription>
              AI-powered capabilities scheduled for upcoming stages.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex flex-col gap-3">
            {UPCOMING_MODULES.map((mod) => (
              <div
                key={mod.title}
                className="rounded-lg border border-border bg-background/70 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-teal-deep">
                    {mod.title}
                  </p>
                  <StatusBadge variant="upcoming">{mod.status}</StatusBadge>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {mod.description}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <DashboardContent />
    </Suspense>
  );
}
