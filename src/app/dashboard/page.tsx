import Link from "next/link";
import { ArrowRight, Compass, Layers, Sparkles } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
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

export default function DashboardPage() {
  return (
    <DashboardShell
      title="Career Workspace"
      subtitle="Establish your baseline to unlock adaptive career guidance."
      headerAction={
        <Link
          href="/"
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "border-border bg-card text-teal-deep hover:bg-sage-tint/60"
          )}
        >
          Overview
        </Link>
      }
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Primary Empty State & Onboarding Entry Point */}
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
              Start by naming the target role you want to work toward. Once
              profile persistence and AI diagnostics are connected, CareerOS AI
              will map your skill baseline and generate your roadmap here.
            </CardDescription>
          </CardHeader>

          <CardContent className="pt-6">
            <div className="rounded-xl border border-dashed border-emerald-brand/40 bg-sage-tint/35 p-5">
              <div className="flex items-start gap-3.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-teal-deep text-warm-sand">
                  <Compass className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <label
                    htmlFor="target-role-preview"
                    className="block text-sm font-semibold text-teal-deep"
                  >
                    Target career direction
                  </label>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Example: Full-Stack Engineer, Product Analyst, ML Engineer
                  </p>
                  <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
                    <Input
                      id="target-role-preview"
                      placeholder="Enter your target role..."
                      disabled
                      aria-describedby="onboarding-stage-note"
                    />
                    <button
                      type="button"
                      disabled
                      className={cn(
                        buttonVariants({ size: "lg" }),
                        "h-10 shrink-0 bg-teal-deep px-4 text-warm-sand"
                      )}
                    >
                      Begin Setup
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                  <p
                    id="onboarding-stage-note"
                    className="mt-2.5 text-xs text-muted-foreground"
                  >
                    Interactive onboarding will activate once authentication and
                    database storage are enabled in upcoming stages.
                  </p>
                </div>
              </div>
            </div>
          </CardContent>

          <CardFooter className="justify-between gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Sparkles
                className="size-3.5 text-emerald-brand"
                aria-hidden="true"
              />
              No placeholder scores or synthetic metrics shown
            </span>
            <StatusBadge variant="upcoming">Stage 2 Shell</StatusBadge>
          </CardFooter>
        </Card>

        {/* Upcoming Workspace Modules */}
        <Card className="lg:col-span-5 border-border bg-card">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base text-teal-deep">
                <Layers className="size-4 text-emerald-brand" aria-hidden="true" />
                Upcoming Modules
              </CardTitle>
              <StatusBadge variant="upcoming" dot>
                In Roadmap
              </StatusBadge>
            </div>
            <CardDescription>
              Capabilities scheduled for upcoming implementation stages.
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
