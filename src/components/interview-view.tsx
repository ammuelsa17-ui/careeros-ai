"use client";

import * as React from "react";
import { Loader2, RefreshCw, Sparkles } from "lucide-react";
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
          </CardHeader>
          <CardContent className="pt-4">
            <ol className="list-decimal list-inside space-y-2 text-sm">
              {payload.technicalQuestions.map((q, i) => (
                <li key={i}>{q}</li>
              ))}
            </ol>
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardHeader className="border-b border-border/70">
            <CardTitle className="text-base text-teal-deep">
              Behavioral Interview Questions
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <ol className="list-decimal list-inside space-y-2 text-sm">
              {payload.behavioralQuestions.map((q, i) => (
                <li key={i}>{q}</li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
