"use client";

import * as React from "react";
import { Loader2, MessageSquare, RefreshCw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import type { PersistedInterviewPayload } from "@/schemas/interview";
import type { AnswerEvaluationResult } from "@/services/ai/gemini-interview";

interface InterviewViewProps {
  initialTitle: string;
  initialPayload: PersistedInterviewPayload;
  initialModelUsed: string;
  defaultRole: string;
  unassessedSkills: string[];
  priorityGapSkills: string[];
}

export function InterviewView({
  initialTitle,
  initialPayload,
  initialModelUsed,
  defaultRole,
  unassessedSkills,
  priorityGapSkills,
}: InterviewViewProps) {
  const [title, setTitle] = React.useState(initialTitle);
  const [payload, setPayload] =
    React.useState<PersistedInterviewPayload>(initialPayload);
  const [modelUsed, setModelUsed] = React.useState(initialModelUsed);
  const [targetCompany, setTargetCompany] = React.useState(
    initialPayload.targetCompany ?? ""
  );
  const [targetRole, setTargetRole] = React.useState(
    initialPayload.targetRole || defaultRole
  );
  const [isGenerating, setIsGenerating] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [selectedQuestion, setSelectedQuestion] = React.useState<string>(
    initialPayload.technicalQuestions[0] ??
      initialPayload.behavioralQuestions[0] ??
      ""
  );
  const [studentAnswer, setStudentAnswer] = React.useState("");
  const [isEvaluating, setIsEvaluating] = React.useState(false);
  const [evalError, setEvalError] = React.useState<string | null>(null);
  const [evaluation, setEvaluation] = React.useState<{
    result: AnswerEvaluationResult;
    modelUsed: string;
  } | null>(null);

  async function handleEvaluateAnswer(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedQuestion || studentAnswer.trim().length < 10) {
      setEvalError("Please enter an answer of at least 10 characters.");
      return;
    }
    setIsEvaluating(true);
    setEvalError(null);

    try {
      const res = await fetch("/api/interview/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: selectedQuestion,
          answer: studentAnswer,
          targetRole,
        }),
      });
      const data = (await res.json()) as {
        evaluation?: AnswerEvaluationResult;
        modelUsed?: string;
        error?: string;
      };
      if (!res.ok || !data.evaluation) {
        setEvalError(data.error ?? "Unable to evaluate answer right now.");
        return;
      }
      setEvaluation({
        result: data.evaluation,
        modelUsed: data.modelUsed ?? "gemini-3.5-flash-lite",
      });
    } catch {
      setEvalError("Network error while evaluating your answer.");
    } finally {
      setIsEvaluating(false);
    }
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    setIsGenerating(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetCompany, targetRole }),
      });
      const data = (await res.json()) as {
        title?: string;
        payload?: PersistedInterviewPayload;
        modelUsed?: string;
        error?: string;
      };
      if (!res.ok || !data.payload || !data.title) {
        setErrorMessage(
          data.error ?? "Unable to generate placement preparation right now."
        );
        return;
      }
      setTitle(data.title);
      setPayload(data.payload);
      if (data.modelUsed) setModelUsed(data.modelUsed);
    } catch {
      setErrorMessage("Network error while updating placement preparation.");
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Target Role & Company Form */}
      <Card className="border-border bg-card">
        <CardHeader className="border-b border-border/70">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <StatusBadge variant="ready" dot>
              CareerOS AI · Independent Guidance
            </StatusBadge>
            <span className="font-mono text-xs text-muted-foreground">
              Model: {modelUsed || "gemini-3.5-flash-lite"}
            </span>
          </div>
          <CardTitle className="mt-2 text-xl text-teal-deep">{title}</CardTitle>
          <CardDescription>
            General interview &amp; recruitment-stage preparation tailored to
            your verified profile. Does not represent official company
            requirements or placement guarantees.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-5">
          <form
            onSubmit={handleGenerate}
            className="grid grid-cols-1 gap-3 sm:grid-cols-3"
          >
            <div className="space-y-1">
              <label
                htmlFor="target-role-input"
                className="text-xs font-medium text-teal-deep"
              >
                Target Role
              </label>
              <Input
                id="target-role-input"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="e.g. Full-Stack Software Engineer"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="target-company-input"
                className="text-xs font-medium text-teal-deep"
              >
                Target Company (Optional)
              </label>
              <Input
                id="target-company-input"
                value={targetCompany}
                onChange={(e) => setTargetCompany(e.target.value)}
                placeholder="e.g. Product Engineering Team"
              />
            </div>
            <div className="flex items-end">
              <Button
                type="submit"
                disabled={isGenerating}
                className="w-full bg-teal-deep text-warm-sand hover:bg-emerald-brand"
              >
                {isGenerating ? (
                  <>
                    <Loader2
                      className="size-3.5 animate-spin"
                      aria-hidden="true"
                    />
                    Generating...
                  </>
                ) : (
                  <>
                    <RefreshCw className="size-3.5" aria-hidden="true" />
                    Update Placement Prep
                  </>
                )}
              </Button>
            </div>
          </form>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/35 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {errorMessage}
            </div>
          )}

          {(unassessedSkills.length > 0 || priorityGapSkills.length > 0) && (
            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              {priorityGapSkills.length > 0 && (
                <div className="rounded-lg border border-amber-accent/40 bg-amber-accent/10 p-3">
                  <p className="font-semibold text-teal-deep">
                    Priority Skill Gaps to Reinforce
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    {priorityGapSkills.join(", ")}
                  </p>
                </div>
              )}
              {unassessedSkills.length > 0 && (
                <div className="rounded-lg border border-border bg-muted/30 p-3">
                  <p className="font-semibold text-teal-deep">
                    Unassessed Areas (Not Yet Verified)
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    {unassessedSkills.join(", ")}
                  </p>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recruitment Stages & Prep Strategies */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="border-border bg-card">
          <CardHeader className="border-b border-border/70">
            <CardTitle className="text-base text-teal-deep">
              Recruitment-Stage Guidance
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <ol className="list-decimal list-inside space-y-2 text-sm text-teal-deep/90">
              {payload.recruitmentStages.map((stage, i) => (
                <li key={i}>{stage}</li>
              ))}
            </ol>
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardHeader className="border-b border-border/70">
            <CardTitle className="flex items-center gap-2 text-base text-teal-deep">
              <Sparkles
                className="size-4 text-emerald-brand"
                aria-hidden="true"
              />
              Personalized Preparation Strategies
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <ul className="list-disc list-inside space-y-2 text-sm text-teal-deep/90">
              {payload.preparationStrategies.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      {/* Technical & Behavioral Questions */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="border-border bg-card">
          <CardHeader className="border-b border-border/70">
            <CardTitle className="text-base text-teal-deep">
              Technical Interview Questions
            </CardTitle>
            <CardDescription>
              Select any question below to practice and get advisory AI
              feedback.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            <ol className="space-y-2 text-sm">
              {payload.technicalQuestions.map((q, i) => (
                <li key={i} className="flex items-start justify-between gap-2">
                  <span>
                    {i + 1}. {q}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setSelectedQuestion(q);
                      setEvaluation(null);
                      setEvalError(null);
                    }}
                    className="shrink-0 text-xs"
                  >
                    Practice
                  </Button>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardHeader className="border-b border-border/70">
            <CardTitle className="text-base text-teal-deep">
              Behavioral Interview Questions
            </CardTitle>
            <CardDescription>
              Use STAR structure (Situation, Task, Action, Result).
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            <ol className="space-y-2 text-sm">
              {payload.behavioralQuestions.map((q, i) => (
                <li key={i} className="flex items-start justify-between gap-2">
                  <span>
                    {i + 1}. {q}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setSelectedQuestion(q);
                      setEvaluation(null);
                      setEvalError(null);
                    }}
                    className="shrink-0 text-xs"
                  >
                    Practice
                  </Button>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </div>

      {/* Interactive Advisory AI Answer Evaluation */}
      <Card className="border-emerald-brand/40 bg-card">
        <CardHeader className="border-b border-border/70">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base text-teal-deep">
              <MessageSquare
                className="size-4 text-emerald-brand"
                aria-hidden="true"
              />
              Interactive Answer Practice &amp; Advisory AI Evaluation
            </CardTitle>
            <StatusBadge variant="upcoming">Advisory AI Feedback</StatusBadge>
          </div>
          <CardDescription>
            AI feedback is advisory only for self-practice and does not
            represent an official hiring or placement score.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-4">
          <form onSubmit={handleEvaluateAnswer} className="space-y-3">
            <div className="rounded-lg border border-border bg-sage-tint/25 p-3 text-sm font-medium text-teal-deep">
              Question: {selectedQuestion}
            </div>
            <div className="space-y-1">
              <label
                htmlFor="practice-answer-input"
                className="text-xs font-medium text-teal-deep"
              >
                Your Answer
              </label>
              <textarea
                id="practice-answer-input"
                rows={4}
                value={studentAnswer}
                onChange={(e) => setStudentAnswer(e.target.value)}
                placeholder="Write your structured response here (minimum 10 characters)..."
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-emerald-brand"
              />
            </div>
            <Button
              type="submit"
              disabled={isEvaluating}
              className="bg-teal-deep text-warm-sand hover:bg-emerald-brand"
            >
              {isEvaluating ? (
                <>
                  <Loader2
                    className="size-3.5 animate-spin"
                    aria-hidden="true"
                  />
                  Evaluating Answer...
                </>
              ) : (
                <>
                  <Sparkles className="size-3.5" aria-hidden="true" />
                  Evaluate My Answer (Advisory)
                </>
              )}
            </Button>
          </form>

          {evalError && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/35 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {evalError}
            </div>
          )}

          {evaluation && (
            <div className="space-y-3 rounded-xl border border-emerald-brand/35 bg-sage-tint/20 p-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-teal-deep">
                  Advisory Evaluation (Model: {evaluation.modelUsed})
                </span>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-border bg-card p-3">
                  <p className="font-semibold text-emerald-brand">Strengths</p>
                  <ul className="mt-1 list-disc pl-4 space-y-0.5 text-muted-foreground">
                    {evaluation.result.strengths.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-lg border border-border bg-card p-3">
                  <p className="font-semibold text-teal-deep">
                    Missing Concepts
                  </p>
                  <ul className="mt-1 list-disc pl-4 space-y-0.5 text-muted-foreground">
                    {evaluation.result.missingConcepts.length > 0 ? (
                      evaluation.result.missingConcepts.map((m, i) => (
                        <li key={i}>{m}</li>
                      ))
                    ) : (
                      <li>No major concepts omitted</li>
                    )}
                  </ul>
                </div>
                <div className="rounded-lg border border-border bg-card p-3">
                  <p className="font-semibold text-teal-deep">
                    Improvement Suggestions
                  </p>
                  <ul className="mt-1 list-disc pl-4 space-y-0.5 text-muted-foreground">
                    {evaluation.result.improvementSuggestions.map((imp, i) => (
                      <li key={i}>{imp}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="rounded-lg border border-border bg-card p-3">
                <p className="font-semibold text-teal-deep">
                  Illustrative Model Answer
                </p>
                <p className="mt-1 text-muted-foreground">
                  {evaluation.result.illustrativeModelAnswer}
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
