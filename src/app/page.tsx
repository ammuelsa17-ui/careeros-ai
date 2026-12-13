import Link from "next/link";
import { ArrowRight, Compass, Layers, Target } from "lucide-react";
import { CareerJourneyVisual } from "@/components/landing/career-journey-visual";
import { buttonVariants } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { cn } from "@/lib/utils";

const PILLARS = [
  {
    step: "01",
    title: "Diagnose your starting baseline",
    description:
      "Capture your academic background, projects, and target roles in one structured profile instead of scattered notes.",
    icon: Compass,
  },
  {
    step: "02",
    title: "Surface real skill & proof gaps",
    description:
      "Compare what you have built against what target roles actually evaluate—highlighting missing evidence clearly.",
    icon: Layers,
  },
  {
    step: "03",
    title: "Execute an adaptive roadmap",
    description:
      "Move through focused, milestone-driven steps that adjust as your skills grow and your career goals sharpen.",
    icon: Target,
  },
] as const;

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Header */}
      <header className="border-b border-border/80 bg-background/95">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-base font-bold tracking-tight text-teal-deep"
          >
            <span className="flex size-8 items-center justify-center rounded-lg bg-teal-deep text-warm-sand">
              <Compass className="size-4" aria-hidden="true" />
            </span>
            <span>CareerOS AI</span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-3 sm:gap-6"
          >
            <a
              href="#how-it-works"
              className="hidden text-sm font-medium text-muted-foreground transition-colors hover:text-foreground sm:inline-block"
            >
              How it works
            </a>
            <Link
              href="/dashboard"
              className="hidden text-sm font-medium text-muted-foreground transition-colors hover:text-foreground sm:inline-block"
            >
              Workspace
            </Link>
            <Link
              href="/dashboard"
              className={cn(
                buttonVariants({ size: "lg" }),
                "bg-teal-deep text-warm-sand hover:bg-emerald-brand px-4"
              )}
            >
              Get Started
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {/* Split Hero */}
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-24">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="flex flex-col items-start lg:col-span-6">
              <StatusBadge variant="ready" dot className="mb-5">
                Adaptive Career Intelligence
              </StatusBadge>

              <h1 className="text-4xl font-bold leading-[1.12] tracking-tight text-teal-deep sm:text-5xl">
                From Career Confusion to Career Readiness.
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                CareerOS AI helps students turn fragmented coursework, side
                projects, and ambitions into a structured, evidence-backed path
                toward real roles.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  href="/dashboard"
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "h-11 bg-teal-deep px-6 text-sm font-semibold text-warm-sand hover:bg-emerald-brand"
                  )}
                >
                  Get Started
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/match"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "lg" }),
                    "h-11 border-border bg-card px-5 text-sm font-medium text-teal-deep hover:bg-sage-tint/60"
                  )}
                >
                  Try internship match
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-border/80 pt-5 text-xs font-medium text-muted-foreground">
                <span className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="size-1.5 rounded-full bg-emerald-brand"
                  />
                  Role-aligned skill mapping
                </span>
                <span className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="size-1.5 rounded-full bg-amber-accent"
                  />
                  Built for students &amp; early-career builders
                </span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <CareerJourneyVisual />
            </div>
          </div>
        </section>

        {/* Product Explanation */}
        <section
          id="how-it-works"
          className="border-t border-border/80 bg-card/70 py-14 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-brand">
                How CareerOS AI Works
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-teal-deep sm:text-3xl">
                A structured operating system for student career clarity.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
                Instead of generic checklists, CareerOS AI connects what you
                already know with what your target roles require—one clear step
                at a time.
              </p>
            </div>

            <div className="mt-10 divide-y divide-border rounded-xl border border-border bg-card md:grid md:grid-cols-3 md:divide-x md:divide-y-0">
              {PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <div key={pillar.step} className="flex flex-col p-6 sm:p-7">
                    <div className="flex items-center justify-between">
                      <span className="flex size-9 items-center justify-center rounded-lg bg-sage-tint text-teal-deep">
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <span className="font-mono text-xs font-semibold text-emerald-brand">
                        {pillar.step}
                      </span>
                    </div>
                    <h3 className="mt-5 text-base font-semibold tracking-tight text-teal-deep">
                      {pillar.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {pillar.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/80 bg-background py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-3 px-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 font-medium text-teal-deep">
            <span>CareerOS AI</span>
            <span aria-hidden="true">·</span>
            <span className="font-normal text-muted-foreground">
              UnsaidTalks Hackathon
            </span>
          </div>
          <p>From Career Confusion to Career Readiness.</p>
        </div>
      </footer>
    </div>
  );
}
