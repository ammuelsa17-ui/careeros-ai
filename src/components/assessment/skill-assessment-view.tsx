"use client";

import * as React from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  History,
  Loader2,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import type { SanitizedAssessmentQuestion } from "@/lib/assessment-bank";
import type { CompetencyLevel } from "@/lib/assessment-engine";
import { CAREER_PATHS, type CareerPathDefinition } from "@/lib/career-paths";
import { computeSkillGrowth } from "@/lib/skill-growth";
import type { SkillAssessmentRecord } from "@/services/db/assessments";
import { cn } from "@/lib/utils";

interface SkillAssessmentViewProps {
  initialCareer: CareerPathDefinition;
  initialQuestions: SanitizedAssessmentQuestion[];
  initialHistory: SkillAssessmentRecord[];
  selfReportedSkills: string[];
}

function getCompetencyBadgeVariant(
  level: CompetencyLevel
): "ready" | "active" | "upcoming" | "neutral" {
  if (level === "Proficient") return "ready";
  if (level === "Developing") return "active";
  if (level === "Foundational") return "upcoming";
  return "neutral";
}

export function SkillAssessmentView({
  initialCareer,
  initialQuestions,
  initialHistory,
  selfReportedSkills,
}: SkillAssessmentViewProps) {
  const [career, setCareer] = React.useState<CareerPathDefinition>(initialCareer);
  const [questions, setQuestions] =
    React.useState<SanitizedAssessmentQuestion[]>(initialQuestions);
  const [history, setHistory] =
    React.useState<SkillAssessmentRecord[]>(initialHistory);

  const [currentIndex, setCurrentIndex] = React.useState(0);
  const [answers, setAnswers] = React.useState<Record<string, number>>({});
  const [activeResult, setActiveResult] =
    React.useState<SkillAssessmentRecord | null>(null);

  const [isLoadingQuiz, setIsLoadingQuiz] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const currentQuestion = questions[currentIndex];
  const answeredCount = questions.filter(
    (q) => answers[q.id] !== undefined
  ).length;
  const progressPct =
    questions.length > 0
      ? Math.round((answeredCount / questions.length) * 100)
      : 0;

  async function loadCareerQuiz(nextCareerId: string) {
    setIsLoadingQuiz(true);
    setErrorMsg(null);
    setActiveResult(null);

    try {
      const res = await fetch(
        `/api/assessments?careerId=${encodeURIComponent(nextCareerId)}`
      );
      const data = (await res.json()) as {
        career?: CareerPathDefinition;
        questions?: SanitizedAssessmentQuestion[];
        history?: SkillAssessmentRecord[];
        error?: string;
      };

      if (!res.ok || !data.career || !data.questions) {
        setErrorMsg(data.error ?? "Failed to load assessment questions.");
        return;
      }

      setCareer(data.career);
      setQuestions(data.questions);
      if (data.history) setHistory(data.history);
      setAnswers({});
      setCurrentIndex(0);
    } catch {
      setErrorMsg("Network error while loading assessment.");
    } finally {
      setIsLoadingQuiz(false);
    }
  }

  async function handleSubmit() {
    if (answeredCount < questions.length) {
      setErrorMsg(
        `Please answer all ${questions.length} questions before submitting (${questions.length - answeredCount} remaining).`
      );
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      const responses = questions.map((q) => ({
        questionId: q.id,
        selectedOptionIndex: answers[q.id],
      }));

      const res = await fetch("/api/assessments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          careerId: career.id,
          responses,
        }),
      });

      const data = (await res.json()) as {
        assessment?: SkillAssessmentRecord;
        error?: string;
      };

      if (!res.ok || !data.assessment) {
        setErrorMsg(data.error ?? "Failed to grade and save assessment.");
        return;
      }

      setActiveResult(data.assessment);
      setHistory((prev) => [data.assessment!, ...prev]);
    } catch {
      setErrorMsg("Network error while submitting assessment.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleRetake() {
    setActiveResult(null);
    setAnswers({});
    setCurrentIndex(0);
    setErrorMsg(null);
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Top Context & Career Selector */}
      <Card className="border-border bg-card">
        <CardHeader className="border-b border-border/70">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge variant="ready" dot>
                  Deterministic Grading
                </StatusBadge>
                <StatusBadge variant="neutral">
                  {questions.length} Questions
                </StatusBadge>
              </div>
              <CardTitle className="mt-2.5 text-xl text-teal-deep">
                Skill Diagnostic: {career.title}
              </CardTitle>
              <CardDescription>
                Evaluates conceptual understanding, code output, and practical
                scenarios. Self-reported skills:{" "}
                {selfReportedSkills.length > 0
                  ? selfReportedSkills.join(", ")
                  : "None listed"}
                .
              </CardDescription>
            </div>

            <div className="flex flex-col gap-1.5 sm:w-64">
              <label
                htmlFor="assessment-career-select"
                className="text-xs font-semibold text-teal-deep"
              >
                Target Career Track
              </label>
              <select
                id="assessment-career-select"
                value={career.id}
                disabled={isLoadingQuiz || isSubmitting}
                onChange={(e) => loadCareerQuiz(e.target.value)}
                className="h-9 rounded-lg border border-input bg-background px-3 text-xs font-medium text-foreground focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
              >
                {CAREER_PATHS.map((path) => (
                  <option key={path.id} value={path.id}>
                    {path.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </CardHeader>
      </Card>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
        >
          <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Main Interactive Area (Quiz or Results) */}
        <div className="lg:col-span-8">
          {isLoadingQuiz ? (
            <Card className="border-border bg-card">
              <CardContent className="flex items-center justify-center gap-2.5 py-16 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>Preparing assessment questions...</span>
              </CardContent>
            </Card>
          ) : activeResult ? (
            /* Post-Submission / History Result View */
            <div className="flex flex-col gap-6">
              <Card className="border-border bg-card">
                <CardHeader className="border-b border-border/70">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <StatusBadge variant="ready" dot>
                        Assessment Completed
                      </StatusBadge>
                      <CardTitle className="mt-2.5 text-2xl text-teal-deep">
                        {activeResult.careerTitle} — {activeResult.overallScore}%
                      </CardTitle>
                      <CardDescription>
                        Completed{" "}
                        {new Date(activeResult.createdAt).toLocaleString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                          timeZone: "UTC",
                        })}{" "}
                        UTC
                      </CardDescription>
                    </div>
                    <Button
                      type="button"
                      onClick={handleRetake}
                      className="bg-teal-deep text-warm-sand hover:bg-emerald-brand"
                    >
                      <RotateCcw className="size-4" aria-hidden="true" />
                      Retake Assessment
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="flex flex-col gap-5 pt-5">
                  {/* Measurable Skill Growth (Real Historical Attempts) */}
                  {(() => {
                    const growth = computeSkillGrowth(
                      history,
                      activeResult.careerId
                    );
                    if (!growth) return null;
                    return (
                      <div className="rounded-lg border border-emerald-brand/35 bg-sage-tint/25 p-4 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-semibold uppercase tracking-wider text-teal-deep">
                            Measurable Skill Growth ({growth.careerTitle})
                          </p>
                          <span className="rounded-full bg-teal-deep px-2.5 py-0.5 font-mono text-xs font-semibold text-warm-sand">
                            {growth.previousAttemptScore}% →{" "}
                            {growth.currentAttemptScore}% (
                            {growth.overallDelta >= 0 ? "+" : ""}
                            {growth.overallDelta} percentage points)
                          </span>
                        </div>
                        <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                          <div>
                            <span className="font-semibold text-teal-deep">
                              Improved Competencies:{" "}
                            </span>
                            <span className="text-muted-foreground">
                              {growth.improvedCompetencies.length > 0
                                ? growth.improvedCompetencies
                                    .map(
                                      (c) =>
                                        `${c.skill} (${c.previousScore}% → ${c.currentScore}%)`
                                    )
                                    .join(", ")
                                : "No positive score deltas yet"}
                            </span>
                          </div>
                          <div>
                            <span className="font-semibold text-teal-deep">
                              Remaining Weaknesses (&lt;80%):{" "}
                            </span>
                            <span className="text-muted-foreground">
                              {growth.remainingWeaknesses.length > 0
                                ? growth.remainingWeaknesses
                                    .map((c) => `${c.skill} (${c.currentScore}%)`)
                                    .join(", ")
                                : "All assessed skills ≥ 80%"}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Strengths, Weaknesses, Next Actions */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-lg border border-border bg-sage-tint/35 p-4">
                      <p className="text-xs font-semibold uppercase tracking-wider text-teal-deep">
                        Verified Strengths
                      </p>
                      <p className="mt-1.5 text-sm text-foreground">
                        {activeResult.strengths.length > 0
                          ? activeResult.strengths.join(", ")
                          : "No skills reached Proficient (≥80%) yet."}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-amber-accent/10 p-4">
                      <p className="text-xs font-semibold uppercase tracking-wider text-teal-deep">
                        Priority Growth Areas
                      </p>
                      <p className="mt-1.5 text-sm text-foreground">
                        {activeResult.weaknesses.length > 0
                          ? activeResult.weaknesses.join(", ")
                          : "No foundational gaps flagged in assessed skills."}
                      </p>
                    </div>
                  </div>

                  {/* Self-Reported vs Assessment-Supported Competencies */}
                  <div>
                    <h3 className="mb-2.5 text-sm font-bold text-teal-deep">
                      Self-Reported vs. Assessment-Supported Competencies
                    </h3>
                    <div className="overflow-x-auto rounded-lg border border-border">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-muted/60 text-muted-foreground">
                          <tr>
                            <th className="px-3.5 py-2.5 font-semibold">
                              Skill
                            </th>
                            <th className="px-3.5 py-2.5 font-semibold">
                              Profile Claim
                            </th>
                            <th className="px-3.5 py-2.5 font-semibold">
                              Assessment Score
                            </th>
                            <th className="px-3.5 py-2.5 font-semibold">
                              Classification
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/70 bg-card">
                          {activeResult.competencyResults.map((comp) => (
                            <tr key={comp.skill}>
                              <td className="px-3.5 py-2.5 font-semibold text-teal-deep">
                                {comp.skill}
                              </td>
                              <td className="px-3.5 py-2.5 text-muted-foreground">
                                {comp.selfReported
                                  ? "Self-reported"
                                  : "Not listed"}
                              </td>
                              <td className="px-3.5 py-2.5 font-mono">
                                {comp.score !== null
                                  ? `${comp.score}% (${comp.correctCount}/${comp.questionsAnswered})`
                                  : "—"}
                              </td>
                              <td className="px-3.5 py-2.5">
                                <StatusBadge
                                  variant={getCompetencyBadgeVariant(
                                    comp.level
                                  )}
                                >
                                  {comp.level}
                                </StatusBadge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Suggested Next Actions */}
                  <div>
                    <h3 className="mb-2 text-sm font-bold text-teal-deep">
                      Suggested Next Actions
                    </h3>
                    <ul className="flex flex-col gap-1.5 text-xs text-foreground">
                      {activeResult.suggestedNextActions.map((action) => (
                        <li key={action} className="flex items-start gap-2">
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
              </Card>

              {/* Question-by-Question Review */}
              <Card className="border-border bg-card">
                <CardHeader className="border-b border-border/70">
                  <CardTitle className="text-base text-teal-deep">
                    Answer Review &amp; Explanations
                  </CardTitle>
                </CardHeader>
                <CardContent className="divide-y divide-border/70 pt-2">
                  {activeResult.answers.map((item, idx) => (
                    <div key={item.questionId} className="py-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-teal-deep">
                          Q{idx + 1} · {item.skill} ({item.difficulty})
                        </span>
                        {item.isCorrect ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-brand">
                            <CheckCircle2 className="size-3.5" aria-hidden="true" />
                            Correct
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-destructive">
                            <XCircle className="size-3.5" aria-hidden="true" />
                            Incorrect
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-sm font-medium text-foreground">
                        {item.prompt}
                      </p>
                      <p className="mt-2 text-xs text-muted-foreground">
                        <strong>Your answer:</strong>{" "}
                        {item.options[item.selectedOptionIndex] ?? "None"}
                      </p>
                      {!item.isCorrect && (
                        <p className="mt-1 text-xs text-emerald-brand">
                          <strong>Correct answer:</strong>{" "}
                          {item.options[item.correctOptionIndex]}
                        </p>
                      )}
                      <p className="mt-1.5 rounded-md bg-background/80 p-2.5 text-xs text-foreground">
                        {item.explanation}
                      </p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          ) : currentQuestion ? (
            /* Interactive Question Card */
            <Card className="border-border bg-card">
              <CardHeader className="border-b border-border/70">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <StatusBadge variant="active">
                      Question {currentIndex + 1} of {questions.length}
                    </StatusBadge>
                    <StatusBadge variant="ready">
                      {currentQuestion.skill}
                    </StatusBadge>
                    <StatusBadge variant="neutral">
                      {currentQuestion.difficulty} ·{" "}
                      {currentQuestion.questionType}
                    </StatusBadge>
                  </div>
                  <span className="font-mono text-xs text-muted-foreground">
                    {answeredCount}/{questions.length} answered ({progressPct}%)
                  </span>
                </div>

                {/* Progress Bar */}
                <div
                  aria-label="Assessment progress"
                  className="mt-3 h-2 w-full overflow-hidden rounded-full bg-sage-tint"
                >
                  <div
                    className="h-full bg-emerald-brand transition-all duration-200"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </CardHeader>

              <CardContent className="flex flex-col gap-4 pt-6">
                <p className="text-base font-semibold leading-snug text-teal-deep">
                  {currentQuestion.prompt}
                </p>

                {currentQuestion.codeSnippet && (
                  <pre className="overflow-x-auto rounded-lg border border-border bg-teal-deep p-4 font-mono text-xs leading-relaxed text-warm-sand">
                    <code>{currentQuestion.codeSnippet}</code>
                  </pre>
                )}

                <fieldset className="flex flex-col gap-2.5">
                  <legend className="sr-only">
                    Options for question {currentIndex + 1}
                  </legend>
                  {currentQuestion.options.map((opt, optIndex) => {
                    const isSelected = answers[currentQuestion.id] === optIndex;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          setAnswers((prev) => ({
                            ...prev,
                            [currentQuestion.id]: optIndex,
                          }));
                          setErrorMsg(null);
                        }}
                        aria-pressed={isSelected}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-lg border px-4 py-3 text-left text-sm transition-colors",
                          isSelected
                            ? "border-emerald-brand bg-sage-tint/70 font-semibold text-teal-deep"
                            : "border-border bg-background/70 text-foreground hover:border-emerald-brand/40 hover:bg-sage-tint/30"
                        )}
                      >
                        <span
                          className={cn(
                            "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                            isSelected
                              ? "border-teal-deep bg-teal-deep text-warm-sand"
                              : "border-border bg-card text-muted-foreground"
                          )}
                        >
                          {String.fromCharCode(65 + optIndex)}
                        </span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </fieldset>

                {/* Question Number Navigation Pills */}
                <div className="flex flex-wrap items-center gap-1.5 border-t border-border/70 pt-4">
                  <span className="mr-1 text-xs text-muted-foreground">
                    Jump to:
                  </span>
                  {questions.map((q, idx) => {
                    const isAnswered = answers[q.id] !== undefined;
                    const isCurrent = idx === currentIndex;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setCurrentIndex(idx)}
                        aria-label={`Question ${idx + 1}${isAnswered ? " (answered)" : ""}`}
                        className={cn(
                          "size-7 rounded-md border text-xs font-semibold transition-colors",
                          isCurrent &&
                            "border-teal-deep bg-teal-deep text-warm-sand",
                          !isCurrent &&
                            isAnswered &&
                            "border-emerald-brand/40 bg-sage-tint text-teal-deep",
                          !isCurrent &&
                            !isAnswered &&
                            "border-border bg-background text-muted-foreground hover:bg-muted"
                        )}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
              </CardContent>

              <CardFooter className="justify-between gap-3">
                <Button
                  type="button"
                  variant="outline"
                  disabled={currentIndex === 0 || isSubmitting}
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                  className="border-border bg-card text-teal-deep hover:bg-sage-tint/60"
                >
                  <ArrowLeft className="size-4" aria-hidden="true" />
                  Previous
                </Button>

                {currentIndex < questions.length - 1 ? (
                  <Button
                    key="next-question"
                    type="button"
                    onClick={() =>
                      setCurrentIndex((i) =>
                        Math.min(questions.length - 1, i + 1)
                      )
                    }
                    className="bg-teal-deep text-warm-sand hover:bg-emerald-brand"
                  >
                    Next
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Button>
                ) : (
                  <Button
                    key="submit-assessment"
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleSubmit}
                    className="bg-teal-deep text-warm-sand hover:bg-emerald-brand"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2
                          className="size-4 animate-spin"
                          aria-hidden="true"
                        />
                        <span>Grading...</span>
                      </>
                    ) : (
                      <>
                        <ClipboardCheck
                          className="size-4"
                          aria-hidden="true"
                        />
                        <span>Submit Assessment</span>
                      </>
                    )}
                  </Button>
                )}
              </CardFooter>
            </Card>
          ) : null}
        </div>

        {/* Assessment History Sidebar */}
        <div className="lg:col-span-4">
          <Card className="border-border bg-card">
            <CardHeader className="border-b border-border/70">
              <CardTitle className="flex items-center gap-2 text-base text-teal-deep">
                <History
                  className="size-4 text-emerald-brand"
                  aria-hidden="true"
                />
                Assessment History ({history.length})
              </CardTitle>
              <CardDescription>
                Select any past attempt to review competencies and answers.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2.5 pt-4">
              {history.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No completed assessments yet. Submit your first diagnostic to
                  record baseline competencies.
                </p>
              ) : (
                history.map((item) => {
                  const isViewing = activeResult?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveResult(item)}
                      className={cn(
                        "flex w-full flex-col gap-1 rounded-lg border p-3 text-left transition-colors",
                        isViewing
                          ? "border-emerald-brand bg-sage-tint/60"
                          : "border-border bg-background/70 hover:bg-sage-tint/30"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-teal-deep">
                          {item.careerTitle}
                        </span>
                        <StatusBadge variant="ready">
                          {item.overallScore}%
                        </StatusBadge>
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        {new Date(item.createdAt).toLocaleString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                          timeZone: "UTC",
                        })}{" "}
                        UTC
                      </span>
                    </button>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
