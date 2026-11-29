"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  HelpCircle,
  Loader2,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import type { CareerPathDefinition } from "@/lib/career-paths";
import type {
  CompetencyGapItem,
  DeterministicSkillGapSummary,
  GapClassification,
} from "@/lib/skill-gap-engine";
import type { SkillGapAnalysisRecord } from "@/services/db/skill-gaps";
import { cn } from "@/lib/utils";

interface SkillGapViewProps {
  career: CareerPathDefinition;
  hasAssessment: boolean;
  deterministic: DeterministicSkillGapSummary;
  initialAnalysis: SkillGapAnalysisRecord | null;
  initialIsStale: boolean;
}

function getBadgeVariant(
  classification: GapClassification
): "ready" | "active" | "upcoming" | "neutral" {
  if (classification === "Proficient") return "ready";
  if (classification === "Developing") return "upcoming";
  if (classification === "Missing") return "active";
  return "neutral";
}

function getBarColorClass(classification: GapClassification): string {
  if (classification === "Proficient") return "bg-emerald-brand";
  if (classification === "Developing") return "bg-amber-accent";
  if (classification === "Missing") return "bg-destructive";
  return "bg-muted-foreground/30";
}

export function SkillGapView({
  career,
  hasAssessment,
  deterministic,
  initialAnalysis,
  initialIsStale,
}: SkillGapViewProps) {
  const [analysis, setAnalysis] = React.useState<SkillGapAnalysisRecord | null>(
    initialAnalysis
  );
  const [isStale, setIsStale] = React.useState(initialIsStale);
  const [cachedFlag, setCachedFlag] = React.useState<boolean | null>(
    initialAnalysis ? true : null
  );
  const [isGenerating, setIsGenerating] = React.useState(false);
  const [skillFilter, setSkillFilter] = React.useState<
    "all" | "gaps" | "assessed" | "unassessed"
  >("all");
  const [selectedSkill, setSelectedSkill] = React.useState<string | null>(null);
  const [errorState, setErrorState] = React.useState<{
    message: string;
    retryable: boolean;
  } | null>(null);

  async function handleGenerate(forceRefresh: boolean) {
    setIsGenerating(true);
    setErrorState(null);

    try {
      const res = await fetch("/api/skill-gaps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ forceRefresh }),
      });

      const data = (await res.json()) as {
        analysis?: SkillGapAnalysisRecord;
        cached?: boolean;
        isStale?: boolean;
        error?: string;
        retryable?: boolean;
      };

      if (!res.ok || !data.analysis) {
        setErrorState({
          message:
            data.error ?? "Unable to generate skill gap insights right now.",
          retryable: data.retryable ?? true,
        });
        return;
      }

      setAnalysis(data.analysis);
      setIsStale(Boolean(data.isStale));
      setCachedFlag(Boolean(data.cached));
    } catch {
      setErrorState({
        message: "Network error while generating skill gap analysis.",
        retryable: true,
      });
    } finally {
      setIsGenerating(false);
    }
  }

  if (!hasAssessment) {
    return (
      <Card className="max-w-2xl border-dashed border-emerald-brand/40 bg-sage-tint/25">
        <CardHeader>
          <StatusBadge variant="upcoming" dot className="w-fit">
            Assessment Required
          </StatusBadge>
          <CardTitle className="mt-2.5 text-xl text-teal-deep">
            Complete a Skill Assessment for {career.title}
          </CardTitle>
          <CardDescription>
            Skill Gap Analysis compares your target career&apos;s competencies
            against assessment-supported skills rather than relying solely on
            self-reported claims. Complete your diagnostic first to unlock gap
            scoring and AI improvement strategies.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link
            href="/dashboard/assessment"
            className={cn(
              buttonVariants({ size: "lg" }),
              "bg-teal-deep text-warm-sand hover:bg-emerald-brand"
            )}
          >
            Take Skill Assessment
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </CardContent>
      </Card>
    );
  }

  const activeData = analysis?.analysisData.deterministic ?? deterministic;
  const insightBySkill = new Map(
    (analysis?.analysisData.skillInsights ?? []).map((item) => [
      item.skill.toLowerCase(),
      item,
    ])
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Header & Action Bar */}
      <Card className="border-border bg-card">
        <CardHeader className="border-b border-border/70">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge variant="ready" dot>
                {career.title}
              </StatusBadge>
              {cachedFlag && analysis && !isStale && (
                <StatusBadge variant="neutral">
                  Cached for Latest Assessment
                </StatusBadge>
              )}
              {analysis && isStale && (
                <StatusBadge variant="upcoming">
                  New Data Available — Refresh Recommended
                </StatusBadge>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/dashboard/assessment"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "border-border bg-background text-teal-deep hover:bg-sage-tint/60"
                )}
              >
                Reassess Skills
              </Link>
              <Button
                type="button"
                size="sm"
                disabled={isGenerating}
                onClick={() => handleGenerate(Boolean(analysis) && !isStale)}
                className="bg-teal-deep text-warm-sand hover:bg-emerald-brand"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                    <span>Analyzing Gaps...</span>
                  </>
                ) : analysis ? (
                  <>
                    <RefreshCw className="size-3.5" aria-hidden="true" />
                    <span>{isStale ? "Update Gap Analysis" : "Regenerate AI Insights"}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="size-3.5" aria-hidden="true" />
                    <span>Generate AI Gap Explanations</span>
                  </>
                )}
              </Button>
            </div>
          </div>

          <CardTitle className="mt-3 text-xl text-teal-deep">
            Skill Gap Analysis &amp; Learning Priorities
          </CardTitle>
          <CardDescription>
            {analysis?.analysisData.summary ??
              "Deterministic comparison of required career competencies against your latest verified assessment. Generate AI explanations to receive tailored improvement strategies."}
          </CardDescription>
        </CardHeader>

        {/* Summary KPI Strip */}
        <CardContent className="grid grid-cols-2 gap-3 pt-5 sm:grid-cols-4">
          <div className="rounded-lg border border-border bg-background/70 p-3.5">
            <p className="text-xs font-medium text-muted-foreground">
              Assessed Readiness
            </p>
            <p className="mt-1 text-2xl font-bold text-teal-deep">
              {activeData.demonstratedReadinessPct}%
            </p>
            <p className="text-[11px] text-muted-foreground">
              Weighted across assessed skills
            </p>
          </div>
          <div className="rounded-lg border border-border bg-sage-tint/40 p-3.5">
            <p className="text-xs font-medium text-muted-foreground">
              Proficient
            </p>
            <p className="mt-1 text-2xl font-bold text-emerald-brand">
              {activeData.proficientCount}
            </p>
            <p className="text-[11px] text-muted-foreground">≥ 80% verified</p>
          </div>
          <div className="rounded-lg border border-border bg-amber-accent/15 p-3.5">
            <p className="text-xs font-medium text-muted-foreground">
              Developing / Missing
            </p>
            <p className="mt-1 text-2xl font-bold text-teal-deep">
              {activeData.developingCount + activeData.missingCount}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {activeData.missingCount} missing · {activeData.developingCount}{" "}
              developing
            </p>
          </div>
          <div className="rounded-lg border border-border bg-background/70 p-3.5">
            <p className="text-xs font-medium text-muted-foreground">
              Unassessed
            </p>
            <p className="mt-1 text-2xl font-bold text-teal-deep">
              {activeData.unassessedCount}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Not treated as proven gaps
            </p>
          </div>
        </CardContent>
      </Card>

      {errorState && (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-3 rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-sm text-destructive sm:flex-row sm:items-center"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
            <span>{errorState.message}</span>
          </div>
          {errorState.retryable && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isGenerating}
              onClick={() => handleGenerate(Boolean(analysis))}
              className="border-destructive/40 bg-card text-destructive hover:bg-destructive/15"
            >
              Retry
            </Button>
          )}
        </div>
      )}

      {/* Required vs. Demonstrated Competency Visualization */}
      <Card className="border-border bg-card">
        <CardHeader className="border-b border-border/70">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base text-teal-deep">
                <BarChart3 className="size-4 text-emerald-brand" aria-hidden="true" />
                Required vs. Demonstrated Competencies
              </CardTitle>
              <CardDescription className="mt-1">
                Core competencies require an 80% target; secondary competencies
                require 65%. Dashed bars indicate unassessed skills (excluded from
                readiness %). Click any skill for details.
              </CardDescription>
            </div>
            <div
              role="tablist"
              aria-label="Filter competencies"
              className="flex flex-wrap gap-1.5"
            >
              {(
                [
                  { id: "all", label: `All (${activeData.items.length})` },
                  {
                    id: "gaps",
                    label: `Priority Gaps (${activeData.developingCount + activeData.missingCount})`,
                  },
                  {
                    id: "assessed",
                    label: `Assessed (${activeData.items.length - activeData.unassessedCount})`,
                  },
                  {
                    id: "unassessed",
                    label: `Unassessed (${activeData.unassessedCount})`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={skillFilter === tab.id}
                  onClick={() => setSkillFilter(tab.id)}
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                    skillFilter === tab.id
                      ? "border-teal-deep bg-teal-deep text-warm-sand"
                      : "border-border bg-background text-teal-deep hover:bg-sage-tint/60"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-emerald-brand" />
              Proficient
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-amber-accent" />
              Developing
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-destructive" />
              Missing
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-4 rounded-sm border border-dashed border-muted-foreground/60 bg-muted/40" />
              Unassessed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-0.5 bg-teal-deep" />
              Target Benchmark
            </span>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 pt-5">
          {activeData.items
            .filter((item: CompetencyGapItem) => {
              if (skillFilter === "gaps") {
                return (
                  item.classification === "Developing" ||
                  item.classification === "Missing"
                );
              }
              if (skillFilter === "assessed") {
                return item.classification !== "Unassessed";
              }
              if (skillFilter === "unassessed") {
                return item.classification === "Unassessed";
              }
              return true;
            })
            .map((item: CompetencyGapItem) => {
              const scoreWidth =
                item.demonstratedScore !== null ? item.demonstratedScore : 0;
              const isSelected = selectedSkill === item.skill;

              return (
                <button
                  key={item.skill}
                  type="button"
                  onClick={() =>
                    setSelectedSkill(isSelected ? null : item.skill)
                  }
                  className={cn(
                    "flex w-full flex-col gap-1.5 rounded-lg border p-2.5 text-left transition-colors",
                    isSelected
                      ? "border-emerald-brand bg-sage-tint/35"
                      : "border-transparent hover:border-border hover:bg-background/60"
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-teal-deep">
                        {item.skill}
                      </span>
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase text-muted-foreground">
                        {item.tier}
                      </span>
                      {item.selfReported && (
                        <span className="text-[11px] text-muted-foreground">
                          (Self-reported)
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {item.demonstratedScore !== null
                          ? `${item.demonstratedScore}% / ${item.requiredTargetPct}% target`
                          : `Unassessed (${item.requiredTargetPct}% target)`}
                      </span>
                      <StatusBadge variant={getBadgeVariant(item.classification)}>
                        {item.classification}
                      </StatusBadge>
                    </div>
                  </div>

                  {/* Progress Track with Target Marker */}
                  <div className="relative h-3 w-full overflow-hidden rounded-full border border-border/70 bg-background">
                    {item.demonstratedScore !== null ? (
                      <div
                        className={cn(
                          "h-full transition-all duration-300",
                          getBarColorClass(item.classification)
                        )}
                        style={{ width: `${scoreWidth}%` }}
                      />
                    ) : (
                      <div className="h-full w-full border border-dashed border-muted-foreground/35 bg-muted/30" />
                    )}
                    <div
                      title={`Target: ${item.requiredTargetPct}%`}
                      aria-hidden="true"
                      className="absolute top-0 bottom-0 w-0.5 bg-teal-deep"
                      style={{ left: `${item.requiredTargetPct}%` }}
                    />
                  </div>

                  {isSelected && (
                    <div className="mt-1 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
                      <span>
                        {item.demonstratedScore !== null
                          ? `Assessed: ${item.demonstratedScore}% · Target: ${item.requiredTargetPct}% · Gap: ${item.gapPoints > 0 ? `${item.gapPoints} pts below target` : "Meets target"}`
                          : `Not covered in latest assessment (${item.requiredTargetPct}% ${item.tier} target).`}
                      </span>
                      <span className="font-medium text-teal-deep">
                        Priority: {item.priority.toUpperCase()}
                      </span>
                    </div>
                  )}
                </button>
              );
            })}
        </CardContent>
      </Card>

      {/* Priority Gaps & AI Improvement Strategies */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7 border-border bg-card">
          <CardHeader className="border-b border-border/70">
            <CardTitle className="text-base text-teal-deep">
              Priority Skill Gaps ({activeData.priorityGaps.length})
            </CardTitle>
            <CardDescription>
              Ordered deterministically by competency tier and verified gap
              severity.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3.5 pt-4">
            {activeData.priorityGaps.length === 0 ? (
              <div className="flex items-center gap-2.5 rounded-lg border border-emerald-brand/30 bg-sage-tint/40 p-4 text-sm text-teal-deep">
                <CheckCircle2
                  className="size-4 shrink-0 text-emerald-brand"
                  aria-hidden="true"
                />
                <span>
                  All assessed competencies currently meet or exceed target
                  thresholds.
                </span>
              </div>
            ) : (
              activeData.priorityGaps.map((gap) => {
                const ai = insightBySkill.get(gap.skill.toLowerCase());
                return (
                  <div
                    key={gap.skill}
                    className="rounded-lg border border-border bg-background/70 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-teal-deep">
                          {gap.skill}
                        </span>
                        <StatusBadge variant={getBadgeVariant(gap.classification)}>
                          {gap.classification} ({gap.demonstratedScore}%)
                        </StatusBadge>
                      </div>
                      <span className="text-[11px] font-semibold uppercase text-muted-foreground">
                        {gap.priority} priority
                      </span>
                    </div>

                    {ai ? (
                      <div className="mt-2.5 flex flex-col gap-1.5 text-xs text-foreground">
                        <p>
                          <strong className="text-teal-deep">
                            Why it matters:
                          </strong>{" "}
                          {ai.importance}
                        </p>
                        <p>
                          <strong className="text-emerald-brand">
                            Improvement strategy:
                          </strong>{" "}
                          {ai.improvementStrategy}
                        </p>
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-muted-foreground">
                        Target: {gap.requiredTargetPct}% ({gap.gapPoints} pts
                        below target). Click &ldquo;Generate AI Gap
                        Explanations&rdquo; above for a tailored improvement
                        strategy.
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* Unassessed Skills (Explicitly Separated) */}
        <Card className="lg:col-span-5 border-border bg-card">
          <CardHeader className="border-b border-border/70">
            <CardTitle className="flex items-center gap-2 text-base text-teal-deep">
              <HelpCircle
                className="size-4 text-muted-foreground"
                aria-hidden="true"
              />
              Unassessed Competencies ({activeData.unassessedSkills.length})
            </CardTitle>
            <CardDescription>
              Skills not covered in your latest diagnostic are not treated as
              proven weaknesses.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 pt-4">
            {activeData.unassessedSkills.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Every competency in this career track has been assessed.
              </p>
            ) : (
              activeData.unassessedSkills.map((item) => {
                const ai = insightBySkill.get(item.skill.toLowerCase());
                return (
                  <div
                    key={item.skill}
                    className="rounded-lg border border-dashed border-border bg-background/60 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-teal-deep">
                        {item.skill} ({item.tier})
                      </span>
                      <StatusBadge variant="neutral">
                        {item.selfReported
                          ? "Self-Reported · Unverified"
                          : "Not Assessed"}
                      </StatusBadge>
                    </div>
                    {ai && (
                      <p className="mt-1.5 text-xs text-muted-foreground">
                        {ai.improvementStrategy}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
