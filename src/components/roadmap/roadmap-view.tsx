"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  GitCompare,
  Loader2,
  Map,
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
import type { CoverageMetrics } from "@/lib/roadmap-engine";
import type { LearningRoadmapRecord } from "@/services/db/roadmaps";
import { cn } from "@/lib/utils";

interface RoadmapViewProps {
  career: CareerPathDefinition;
  initialRoadmap: LearningRoadmapRecord | null;
  initialHistory: LearningRoadmapRecord[];
  coverageMetrics: CoverageMetrics;
  initialIsStale: boolean;
}

export function RoadmapView({
  career,
  initialRoadmap,
  initialHistory,
  coverageMetrics,
  initialIsStale,
}: RoadmapViewProps) {
  const [roadmap, setRoadmap] = React.useState<LearningRoadmapRecord | null>(
    initialRoadmap
  );
  const [history, setHistory] =
    React.useState<LearningRoadmapRecord[]>(initialHistory);
  const [isStale, setIsStale] = React.useState(initialIsStale);
  const [cachedFlag, setCachedFlag] = React.useState<boolean | null>(
    initialRoadmap ? true : null
  );
  const [expandedKeys, setExpandedKeys] = React.useState<Set<string>>(() => {
    const firstKey =
      initialRoadmap?.roadmapData.phases[0]?.milestones[0]?.milestoneKey;
    return firstKey ? new Set([firstKey]) : new Set();
  });

  const [isGenerating, setIsGenerating] = React.useState(false);
  const [togglingKey, setTogglingKey] = React.useState<string | null>(null);
  const [errorState, setErrorState] = React.useState<{
    message: string;
    retryable: boolean;
  } | null>(null);

  const allMilestones =
    roadmap?.roadmapData.phases.flatMap((p) => p.milestones) ?? [];
  const completedSet = new Set(roadmap?.completedMilestoneKeys ?? []);
  const completedCount = allMilestones.filter((m) =>
    completedSet.has(m.milestoneKey)
  ).length;
  const taskProgressPct =
    allMilestones.length > 0
      ? Math.round((completedCount / allMilestones.length) * 100)
      : 0;

  function toggleExpand(key: string) {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function handleGenerate(forceRefresh: boolean) {
    setIsGenerating(true);
    setErrorState(null);

    try {
      const res = await fetch("/api/roadmap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ forceRefresh }),
      });

      const data = (await res.json()) as {
        roadmap?: LearningRoadmapRecord;
        cached?: boolean;
        isStale?: boolean;
        error?: string;
        retryable?: boolean;
      };

      if (!res.ok || !data.roadmap) {
        setErrorState({
          message: data.error ?? "Unable to generate learning roadmap.",
          retryable: data.retryable ?? true,
        });
        return;
      }

      setRoadmap(data.roadmap);
      if (!data.cached) {
        setHistory((prev) => [data.roadmap!, ...prev]);
      }
      setIsStale(Boolean(data.isStale));
      setCachedFlag(Boolean(data.cached));

      const firstKey =
        data.roadmap.roadmapData.phases[0]?.milestones[0]?.milestoneKey;
      if (firstKey) setExpandedKeys(new Set([firstKey]));
    } catch {
      setErrorState({
        message: "Network error while generating roadmap. Please retry.",
        retryable: true,
      });
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleToggleMilestone(
    milestoneKey: string,
    completed: boolean
  ) {
    if (!roadmap) return;
    setTogglingKey(milestoneKey);
    setErrorState(null);

    try {
      const res = await fetch("/api/roadmap", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roadmapId: roadmap.id,
          milestoneKey,
          completed,
        }),
      });

      const data = (await res.json()) as {
        completedMilestoneKeys?: string[];
        error?: string;
      };

      if (!res.ok || !data.completedMilestoneKeys) {
        setErrorState({
          message: data.error ?? "Failed to update milestone progress.",
          retryable: false,
        });
        return;
      }

      const updatedKeys = data.completedMilestoneKeys;
      setRoadmap((prev) =>
        prev ? { ...prev, completedMilestoneKeys: updatedKeys } : prev
      );
      setHistory((prev) =>
        prev.map((item) =>
          item.id === roadmap.id
            ? { ...item, completedMilestoneKeys: updatedKeys }
            : item
        )
      );
    } catch {
      setErrorState({
        message: "Network error while updating milestone.",
        retryable: false,
      });
    } finally {
      setTogglingKey(null);
    }
  }

  const activeCoverage =
    roadmap?.roadmapData.coverageMetrics ?? coverageMetrics;

  return (
    <div className="flex flex-col gap-6">
      {/* Header & Dual-Metric Strip (Task Progress vs Verified Readiness) */}
      <Card className="border-border bg-card">
        <CardHeader className="border-b border-border/70">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge variant="ready" dot>
                {career.title}
              </StatusBadge>
              {roadmap && (
                <StatusBadge variant="active">
                  Version {roadmap.version}
                </StatusBadge>
              )}
              {cachedFlag && roadmap && !isStale && (
                <StatusBadge variant="neutral">Cached</StatusBadge>
              )}
              {roadmap && isStale && (
                <StatusBadge variant="upcoming">
                  New Profile/Assessment Data — Adapt Roadmap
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
                Verify Skills
              </Link>
              <Button
                type="button"
                size="sm"
                disabled={isGenerating}
                onClick={() => handleGenerate(Boolean(roadmap) && !isStale)}
                className="bg-teal-deep text-warm-sand hover:bg-emerald-brand"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                    <span>Generating Roadmap...</span>
                  </>
                ) : roadmap ? (
                  <>
                    <RefreshCw className="size-3.5" aria-hidden="true" />
                    <span>{isStale ? "Adapt Roadmap" : "Regenerate Roadmap"}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="size-3.5" aria-hidden="true" />
                    <span>Generate Adaptive Roadmap</span>
                  </>
                )}
              </Button>
            </div>
          </div>

          <CardTitle className="mt-3 text-xl text-teal-deep">
            Personalised Adaptive Learning Roadmap
          </CardTitle>
          <CardDescription>
            Completing learning tasks tracks study progress, while demonstrated
            skill mastery is verified only through Skill Assessments.
          </CardDescription>
        </CardHeader>

        <CardContent className="grid grid-cols-1 gap-3 pt-5 sm:grid-cols-3">
          <div className="rounded-lg border border-border bg-background/70 p-3.5">
            <p className="text-xs font-medium text-muted-foreground">
              Milestone Task Progress
            </p>
            <p className="mt-1 text-2xl font-bold text-teal-deep">
              {taskProgressPct}%
            </p>
            <p className="text-[11px] text-muted-foreground">
              {completedCount} of {allMilestones.length} tasks completed (not
              mastery)
            </p>
          </div>
          <div className="rounded-lg border border-border bg-sage-tint/40 p-3.5">
            <p className="text-xs font-medium text-muted-foreground">
              Verified Skill Readiness
            </p>
            <p className="mt-1 text-2xl font-bold text-emerald-brand">
              {activeCoverage.demonstratedReadinessPct}%
            </p>
            <p className="text-[11px] text-muted-foreground">
              Based on assessed competencies only
            </p>
          </div>
          <div className="rounded-lg border border-border bg-background/70 p-3.5">
            <p className="text-xs font-medium text-muted-foreground">
              Assessment Coverage
            </p>
            <p className="mt-1 text-2xl font-bold text-teal-deep">
              {activeCoverage.assessmentCoveragePct}%
            </p>
            <p className="text-[11px] text-muted-foreground">
              {activeCoverage.assessedSkillsCount} of{" "}
              {activeCoverage.totalRequiredSkillsCount} required skills assessed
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
              onClick={() => handleGenerate(Boolean(roadmap))}
              className="border-destructive/40 bg-card text-destructive hover:bg-destructive/15"
            >
              Retry
            </Button>
          )}
        </div>
      )}

      {/* Workload & Timeline Validation Warning */}
      {roadmap?.roadmapData.workloadValidation.warningMessage && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-amber-accent/50 bg-amber-accent/15 px-4 py-3 text-xs text-teal-deep"
        >
          <AlertTriangle
            className="mt-0.5 size-4 shrink-0 text-amber-accent"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold">Timeline &amp; Workload Advisory</p>
            <p className="mt-0.5 leading-relaxed">
              {roadmap.roadmapData.workloadValidation.warningMessage}
            </p>
          </div>
        </div>
      )}

      {/* Version Diff ("What Changed & Why") */}
      {roadmap?.roadmapData.versionDiff && (
        <Card className="border-emerald-brand/30 bg-sage-tint/30">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm text-teal-deep">
              <GitCompare
                className="size-4 text-emerald-brand"
                aria-hidden="true"
              />
              Adapted from Version{" "}
              {roadmap.roadmapData.versionDiff.previousVersion} → Version{" "}
              {roadmap.version}
            </CardTitle>
            <CardDescription className="text-xs text-teal-deep/85">
              {roadmap.roadmapData.versionDiff.changeReason} · Preserved{" "}
              {roadmap.roadmapData.versionDiff.preservedCompletedCount} completed
              milestone(s).
            </CardDescription>
          </CardHeader>
          {(roadmap.roadmapData.versionDiff.addedMilestones.length > 0 ||
            roadmap.roadmapData.versionDiff.removedMilestones.length > 0) && (
            <CardContent className="flex flex-col gap-1.5 pt-0 text-xs">
              {roadmap.roadmapData.versionDiff.addedMilestones.length > 0 && (
                <p className="text-emerald-brand">
                  <strong>Added:</strong>{" "}
                  {roadmap.roadmapData.versionDiff.addedMilestones.join(", ")}
                </p>
              )}
              {roadmap.roadmapData.versionDiff.removedMilestones.length > 0 && (
                <p className="text-muted-foreground">
                  <strong>Removed / Replaced:</strong>{" "}
                  {roadmap.roadmapData.versionDiff.removedMilestones.join(", ")}
                </p>
              )}
            </CardContent>
          )}
        </Card>
      )}

      {/* Interactive Roadmap Timeline */}
      {roadmap ? (
        <div className="flex flex-col gap-6">
          {roadmap.roadmapData.phases.map((phase) => (
            <Card key={phase.phaseNumber} className="border-border bg-card">
              <CardHeader className="border-b border-border/70">
                <div className="flex items-center justify-between gap-2">
                  <StatusBadge variant="active">
                    Phase {phase.phaseNumber}
                  </StatusBadge>
                  <span className="text-xs text-muted-foreground">
                    {phase.milestones.length} weekly milestone(s)
                  </span>
                </div>
                <CardTitle className="mt-2 text-lg text-teal-deep">
                  {phase.phaseTitle}
                </CardTitle>
                <CardDescription>{phase.phaseGoal}</CardDescription>
              </CardHeader>

              <CardContent className="flex flex-col gap-3 pt-4">
                {phase.milestones.map((m) => {
                  const isCompleted = completedSet.has(m.milestoneKey);
                  const isExpanded = expandedKeys.has(m.milestoneKey);
                  const isToggling = togglingKey === m.milestoneKey;

                  return (
                    <div
                      key={m.milestoneKey}
                      className={cn(
                        "rounded-xl border transition-colors",
                        isCompleted
                          ? "border-emerald-brand/45 bg-sage-tint/35"
                          : "border-border bg-background/70"
                      )}
                    >
                      <div className="flex items-center justify-between gap-3 p-4">
                        <div className="flex min-w-0 items-center gap-3">
                          <button
                            type="button"
                            disabled={isToggling}
                            onClick={() =>
                              handleToggleMilestone(
                                m.milestoneKey,
                                !isCompleted
                              )
                            }
                            aria-label={
                              isCompleted
                                ? `Mark ${m.title} incomplete`
                                : `Mark ${m.title} complete`
                            }
                            className={cn(
                              "flex size-6 shrink-0 items-center justify-center rounded-md border transition-colors",
                              isCompleted
                                ? "border-emerald-brand bg-emerald-brand text-warm-sand"
                                : "border-input bg-card hover:border-emerald-brand"
                            )}
                          >
                            {isToggling ? (
                              <Loader2
                                className="size-3.5 animate-spin"
                                aria-hidden="true"
                              />
                            ) : isCompleted ? (
                              <Check className="size-3.5" aria-hidden="true" />
                            ) : null}
                          </button>

                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-[11px] font-semibold text-emerald-brand">
                                Week {m.weekNumber}
                              </span>
                              <StatusBadge variant="neutral">{m.skill}</StatusBadge>
                              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                                <Clock className="size-3" aria-hidden="true" />
                                {m.estimatedHours} hrs
                              </span>
                            </div>
                            <p
                              className={cn(
                                "mt-1 text-sm font-semibold text-teal-deep",
                                isCompleted && "line-through opacity-75"
                              )}
                            >
                              {m.title}
                            </p>
                          </div>
                        </div>

                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => toggleExpand(m.milestoneKey)}
                          aria-expanded={isExpanded}
                          aria-label={
                            isExpanded
                              ? `Collapse ${m.title}`
                              : `Expand ${m.title}`
                          }
                          className="shrink-0 text-teal-deep"
                        >
                          {isExpanded ? (
                            <ChevronUp className="size-4" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="size-4" aria-hidden="true" />
                          )}
                        </Button>
                      </div>

                      {isExpanded && (
                        <div className="flex flex-col gap-3 border-t border-border/70 px-4 py-3.5 text-xs">
                          <div>
                            <p className="font-semibold text-teal-deep">
                              Topics
                            </p>
                            <ul className="mt-1 flex flex-wrap gap-1.5">
                              {m.topics.map((topic) => (
                                <li
                                  key={topic}
                                  className="rounded-full border border-border bg-card px-2.5 py-0.5 text-[11px] text-foreground"
                                >
                                  {topic}
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div>
                            <p className="font-semibold text-teal-deep">
                              Practical Exercise
                            </p>
                            <p className="mt-0.5 leading-relaxed text-foreground">
                              {m.practicalExercise}
                            </p>
                          </div>

                          <div>
                            <p className="font-semibold text-emerald-brand">
                              Assessment Checkpoint
                            </p>
                            <p className="mt-0.5 leading-relaxed text-foreground">
                              {m.assessmentCheckpoint}
                            </p>
                          </div>

                          <div>
                            <p className="font-semibold text-teal-deep">
                              Verified Learning Resources
                            </p>
                            <div className="mt-1 flex flex-wrap gap-2">
                              {m.resources.map((res) => (
                                <a
                                  key={res.url}
                                  href={res.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-brand/35 bg-card px-2.5 py-1 text-[11px] font-medium text-teal-deep hover:bg-sage-tint/50"
                                >
                                  <span>
                                    {res.title} ({res.provider})
                                  </span>
                                  <ExternalLink
                                    className="size-3"
                                    aria-hidden="true"
                                  />
                                </a>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          ))}

          {/* Version History */}
          {history.length > 1 && (
            <Card className="border-border bg-card">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm text-teal-deep">
                  Roadmap Version History ({history.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {history.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setRoadmap(v)}
                    className={cn(
                      "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                      roadmap.id === v.id
                        ? "border-emerald-brand bg-sage-tint text-teal-deep"
                        : "border-border bg-background text-muted-foreground hover:bg-muted"
                    )}
                  >
                    v{v.version} · {v.roadmapData.careerTitle}
                  </button>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      ) : (
        <Card className="border-dashed border-emerald-brand/40 bg-sage-tint/25">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-10 text-center">
            <span className="flex size-10 items-center justify-center rounded-lg bg-teal-deep text-warm-sand">
              <Map className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-semibold text-teal-deep">
                Generate your personalised learning roadmap
              </p>
              <p className="mt-1 max-w-md text-xs text-muted-foreground">
                CareerOS AI will sequence prerequisites, weekly milestones,
                practical exercises, and verified resources tailored to your{" "}
                {career.title} goals.
              </p>
            </div>
            <Button
              type="button"
              disabled={isGenerating}
              onClick={() => handleGenerate(false)}
              className="mt-1 bg-teal-deep text-warm-sand hover:bg-emerald-brand"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  <span>Generating...</span>
                </>
              ) : (
                <>
                  <Sparkles className="size-4" aria-hidden="true" />
                  <span>Generate Adaptive Roadmap</span>
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
