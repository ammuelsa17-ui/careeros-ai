"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  Compass,
  Loader2,
  RefreshCw,
  Scale,
  Sparkles,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import type { EvaluatedCareerPath } from "@/lib/career-compatibility";
import { UNDECIDED_CAREER_VALUE } from "@/schemas/profile";
import type { CareerDiscoveryRecord } from "@/services/db/career-discovery";
import type { StudentProfile } from "@/types/profile";
import { cn } from "@/lib/utils";

interface CareerDiscoveryViewProps {
  profile: StudentProfile;
  initialDiscovery: CareerDiscoveryRecord | null;
  initialIsStale: boolean;
  allPaths: EvaluatedCareerPath[];
}

export function CareerDiscoveryView({
  profile,
  initialDiscovery,
  initialIsStale,
  allPaths,
}: CareerDiscoveryViewProps) {
  const [discovery, setDiscovery] =
    React.useState<CareerDiscoveryRecord | null>(initialDiscovery);
  const [isStale, setIsStale] = React.useState(initialIsStale);
  const [cachedFlag, setCachedFlag] = React.useState<boolean | null>(
    initialDiscovery ? true : null
  );
  const [isGenerating, setIsGenerating] = React.useState(false);
  const [selectingId, setSelectingId] = React.useState<string | null>(null);
  const [errorState, setErrorState] = React.useState<{
    message: string;
    retryable: boolean;
  } | null>(null);

  const [compareIds, setCompareIds] = React.useState<string[]>(() =>
    initialDiscovery?.recommendations.slice(0, 2).map((r) => r.careerId) ?? []
  );

  const isUndecided =
    profile.targetCareer === UNDECIDED_CAREER_VALUE ||
    profile.targetCareer.toLowerCase().includes("undecided");

  async function handleGenerate(forceRefresh: boolean) {
    setIsGenerating(true);
    setErrorState(null);

    try {
      const res = await fetch("/api/career-discovery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ forceRefresh }),
      });

      const data = (await res.json()) as {
        discovery?: CareerDiscoveryRecord;
        cached?: boolean;
        isStale?: boolean;
        error?: string;
        retryable?: boolean;
      };

      if (!res.ok || !data.discovery) {
        setErrorState({
          message:
            data.error ?? "Unable to generate career recommendations right now.",
          retryable: data.retryable ?? true,
        });
        return;
      }

      setDiscovery(data.discovery);
      setIsStale(Boolean(data.isStale));
      setCachedFlag(Boolean(data.cached));
      setCompareIds(
        data.discovery.recommendations.slice(0, 2).map((r) => r.careerId)
      );
    } catch {
      setErrorState({
        message: "Network error while contacting Career Discovery. Please retry.",
        retryable: true,
      });
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleSelectCareer(careerId: string) {
    setSelectingId(careerId);
    setErrorState(null);

    try {
      const res = await fetch("/api/career-discovery", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ careerId }),
      });

      const data = (await res.json()) as {
        selectedCareerId?: string;
        error?: string;
      };

      if (!res.ok || !data.selectedCareerId) {
        setErrorState({
          message: data.error ?? "Could not save selected career.",
          retryable: true,
        });
        return;
      }

      setDiscovery((prev) =>
        prev
          ? { ...prev, selectedCareerId: data.selectedCareerId ?? careerId }
          : prev
      );
    } catch {
      setErrorState({
        message: "Network error while saving career selection.",
        retryable: true,
      });
    } finally {
      setSelectingId(null);
    }
  }

  function toggleCompare(careerId: string) {
    setCompareIds((prev) => {
      if (prev.includes(careerId)) {
        return prev.filter((id) => id !== careerId);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), careerId];
      }
      return [...prev, careerId];
    });
  }

  const comparedPaths = allPaths.filter((item) =>
    compareIds.includes(item.career.id)
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Profile Context & Action Bar */}
      <Card className="border-border bg-card">
        <CardHeader className="border-b border-border/70">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <StatusBadge variant="ready" dot>
                10-Path Competency Framework
              </StatusBadge>
              {isUndecided && (
                <StatusBadge variant="upcoming">
                  Undecided Mode Active
                </StatusBadge>
              )}
              {cachedFlag && discovery && !isStale && (
                <StatusBadge variant="neutral">
                  Cached for Current Profile
                </StatusBadge>
              )}
              {discovery && isStale && (
                <StatusBadge variant="upcoming">
                  Profile Updated — Refresh Available
                </StatusBadge>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/onboarding"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "border-border bg-background text-teal-deep hover:bg-sage-tint/60"
                )}
              >
                Edit Profile
              </Link>
              <Button
                type="button"
                size="sm"
                disabled={isGenerating}
                onClick={() => handleGenerate(Boolean(discovery))}
                className="bg-teal-deep text-warm-sand hover:bg-emerald-brand"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                    <span>Analyzing Profile...</span>
                  </>
                ) : discovery ? (
                  <>
                    <RefreshCw className="size-3.5" aria-hidden="true" />
                    <span>Regenerate Insights</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="size-3.5" aria-hidden="true" />
                    <span>Generate Recommendations</span>
                  </>
                )}
              </Button>
            </div>
          </div>

          <CardTitle className="mt-3 text-xl text-teal-deep">
            Personalized Career Discovery
          </CardTitle>
          <CardDescription>
            {isUndecided
              ? "Because you are currently undecided, CareerOS AI evaluates all 10 technology paths against your skills and interests using a neutral aspiration baseline."
              : `Evaluated against your profile (${profile.education}, ${profile.academicYear}) and stated direction (${profile.targetCareer}).`}
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-4">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
            <span>
              <strong className="text-teal-deep">Skills:</strong>{" "}
              {profile.skills.join(", ")}
            </span>
            <span>
              <strong className="text-teal-deep">Interests:</strong>{" "}
              {profile.interests.join(", ")}
            </span>
            <span>
              <strong className="text-teal-deep">Pace:</strong>{" "}
              {profile.weeklyLearningHours} hrs/week ({profile.targetTimeline})
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Error State */}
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
              onClick={() => handleGenerate(Boolean(discovery))}
              className="border-destructive/40 bg-card text-destructive hover:bg-destructive/15"
            >
              Retry
            </Button>
          )}
        </div>
      )}

      {/* Top 3 Personalized Recommendations */}
      {discovery && discovery.recommendations.length > 0 ? (
        <section aria-label="Recommended career paths">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold tracking-tight text-teal-deep">
              Top 3 Personalized Matches
            </h2>
            <p className="text-xs text-muted-foreground">
              Compatibility = Skills (55) + Interests (30) + Aspiration (15)
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {discovery.recommendations.map((rec, idx) => {
              const isSelected = discovery.selectedCareerId === rec.careerId;
              const isCompared = compareIds.includes(rec.careerId);

              return (
                <Card
                  key={rec.careerId}
                  className={cn(
                    "flex flex-col border-border bg-card",
                    isSelected && "border-emerald-brand ring-2 ring-emerald-brand/20"
                  )}
                >
                  <CardHeader className="border-b border-border/70">
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge variant={isSelected ? "active" : "ready"} dot>
                        #{idx + 1} · {rec.compatibility.totalScore}/100 Match
                      </StatusBadge>
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {rec.category}
                      </span>
                    </div>
                    <CardTitle className="mt-2.5 text-lg text-teal-deep">
                      {rec.title}
                    </CardTitle>
                    <CardDescription className="text-xs">
                      {rec.summary}
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="flex flex-1 flex-col gap-4 pt-4">
                    {/* Deterministic Score Breakdown */}
                    <div className="rounded-lg border border-border bg-background/80 p-2.5 text-[11px]">
                      <p className="font-semibold text-teal-deep">
                        Score Breakdown
                      </p>
                      <div className="mt-1 grid grid-cols-3 gap-2 text-muted-foreground">
                        <span>Skills: {rec.compatibility.skillScore}/55</span>
                        <span>Interests: {rec.compatibility.interestScore}/30</span>
                        <span>Goal: {rec.compatibility.aspirationScore}/15</span>
                      </div>
                    </div>

                    {/* Gemini Explanation */}
                    <p className="text-xs leading-relaxed text-foreground">
                      {rec.explanation}
                    </p>

                    {/* Relevant Existing Skills */}
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Relevant Skills ({rec.relevantSkills.length})
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {rec.relevantSkills.length > 0 ? (
                          rec.relevantSkills.map((skill) => (
                            <span
                              key={skill}
                              className="rounded-full border border-emerald-brand/30 bg-sage-tint px-2 py-0.5 text-[11px] font-medium text-teal-deep"
                            >
                              {skill}
                            </span>
                          ))
                        ) : (
                          <span className="text-[11px] text-muted-foreground">
                            Foundational transferrable profile
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Missing Core Skills */}
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Missing Core Skills ({rec.missingSkills.length})
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {rec.missingSkills.map((skill) => (
                          <span
                            key={skill}
                            className="rounded-full border border-amber-accent/40 bg-amber-accent/15 px-2 py-0.5 text-[11px] font-medium text-teal-deep"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Suggested Next Actions */}
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Suggested Next Actions
                      </p>
                      <ul className="mt-1.5 flex flex-col gap-1.5 text-xs text-foreground">
                        {rec.suggestedNextActions.map((action) => (
                          <li key={action} className="flex items-start gap-1.5">
                            <span
                              aria-hidden="true"
                              className="mt-1.5 size-1.5 shrink-0 rounded-full bg-emerald-brand"
                            />
                            <span>{action}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </CardContent>

                  <CardFooter className="justify-between gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={isCompared}
                        onChange={() => toggleCompare(rec.careerId)}
                        className="size-3.5 accent-teal-deep"
                      />
                      <span>Compare</span>
                    </label>

                    <Button
                      type="button"
                      size="sm"
                      disabled={selectingId === rec.careerId}
                      variant={isSelected ? "secondary" : "default"}
                      onClick={() => handleSelectCareer(rec.careerId)}
                      className={cn(
                        isSelected
                          ? "bg-sage-tint text-teal-deep hover:bg-sage-tint"
                          : "bg-teal-deep text-warm-sand hover:bg-emerald-brand"
                      )}
                    >
                      {selectingId === rec.careerId ? (
                        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                      ) : isSelected ? (
                        <>
                          <Check className="size-3.5" aria-hidden="true" />
                          <span>Selected</span>
                        </>
                      ) : (
                        <span>Select Career</span>
                      )}
                    </Button>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        </section>
      ) : (
        <Card className="border-dashed border-emerald-brand/40 bg-sage-tint/25">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-10 text-center">
            <span className="flex size-10 items-center justify-center rounded-lg bg-teal-deep text-warm-sand">
              <Compass className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-semibold text-teal-deep">
                Generate your personalized career recommendations
              </p>
              <p className="mt-1 max-w-md text-xs text-muted-foreground">
                CareerOS AI will score all 10 technology paths against your
                saved profile and use Gemini to explain your top 3 matches and
                next actions.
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
                  <span>Generate Recommendations</span>
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Side-by-Side Comparison */}
      {comparedPaths.length >= 2 && (
        <Card className="border-border bg-card">
          <CardHeader className="border-b border-border/70">
            <CardTitle className="flex items-center gap-2 text-base text-teal-deep">
              <Scale className="size-4 text-emerald-brand" aria-hidden="true" />
              Side-by-Side Career Comparison ({comparedPaths.length})
            </CardTitle>
            <CardDescription>
              Compare deterministic compatibility scores, core skill coverage,
              and typical readiness horizons.
            </CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto pt-4">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-4 font-semibold">Metric</th>
                  {comparedPaths.map((item) => (
                    <th
                      key={item.career.id}
                      className="py-2 px-3 font-semibold text-teal-deep"
                    >
                      {item.career.title}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                <tr>
                  <td className="py-2.5 pr-4 font-medium text-muted-foreground">
                    Compatibility
                  </td>
                  {comparedPaths.map((item) => (
                    <td
                      key={item.career.id}
                      className="py-2.5 px-3 font-semibold text-teal-deep"
                    >
                      {item.compatibility.totalScore}/100 (S:
                      {item.compatibility.skillScore} · I:
                      {item.compatibility.interestScore} · G:
                      {item.compatibility.aspirationScore})
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 font-medium text-muted-foreground">
                    Matched Core Skills
                  </td>
                  {comparedPaths.map((item) => (
                    <td key={item.career.id} className="py-2.5 px-3">
                      {item.compatibility.matchedCoreSkills.length > 0
                        ? item.compatibility.matchedCoreSkills.join(", ")
                        : "None yet"}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 font-medium text-muted-foreground">
                    Missing Core Skills
                  </td>
                  {comparedPaths.map((item) => (
                    <td key={item.career.id} className="py-2.5 px-3">
                      {item.compatibility.missingCoreSkills.join(", ")}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 font-medium text-muted-foreground">
                    Typical Timeline
                  </td>
                  {comparedPaths.map((item) => (
                    <td key={item.career.id} className="py-2.5 px-3">
                      {item.career.typicalTimeline}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* All 10 Curated Technology Paths */}
      <Card className="border-border bg-card">
        <CardHeader className="border-b border-border/70">
          <CardTitle className="text-base text-teal-deep">
            All 10 Curated Technology Career Paths
          </CardTitle>
          <CardDescription>
            Deterministic compatibility indicators across the full CareerOS
            competency framework. Select up to 3 paths to compare above.
          </CardDescription>
        </CardHeader>
        <CardContent className="divide-y divide-border/70 pt-2">
          {allPaths.map((item) => {
            const isCompared = compareIds.includes(item.career.id);
            const isSelected = discovery?.selectedCareerId === item.career.id;

            return (
              <div
                key={item.career.id}
                className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-teal-deep">
                      {item.career.title}
                    </p>
                    <StatusBadge variant="ready">
                      {item.compatibility.totalScore}/100
                    </StatusBadge>
                    {isSelected && (
                      <StatusBadge variant="active">Selected</StatusBadge>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {item.career.category} · Core:{" "}
                    {item.career.coreSkills.join(", ")}
                  </p>
                </div>

                <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 text-xs font-medium text-teal-deep">
                  <input
                    type="checkbox"
                    checked={isCompared}
                    onChange={() => toggleCompare(item.career.id)}
                    className="size-3.5 accent-teal-deep"
                  />
                  <span>Compare</span>
                </label>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
