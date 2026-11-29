"use client";

import * as React from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  Plus,
  X,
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
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  ACADEMIC_YEAR_OPTIONS,
  EDUCATION_OPTIONS,
  TARGET_TIMELINE_OPTIONS,
  UNDECIDED_CAREER_VALUE,
  onboardingStep1Schema,
  onboardingStep2Schema,
  onboardingStep3Schema,
} from "@/schemas/profile";
import { saveStudentProfileAction } from "@/services/db/profile-actions";
import type { StudentProfile } from "@/types/profile";
import { cn } from "@/lib/utils";

interface OnboardingWizardProps {
  initialProfile?: StudentProfile | null;
}

const STEPS = [
  { id: 1, title: "Academic Background", description: "Education & current year" },
  { id: 2, title: "Skills & Interests", description: "Strengths & focus areas" },
  { id: 3, title: "Career & Commitment", description: "Direction, hours & timeline" },
] as const;

const SUGGESTED_SKILLS = [
  "Python",
  "TypeScript",
  "SQL",
  "React",
  "Data Analysis",
  "Communication",
] as const;

const SUGGESTED_INTERESTS = [
  "Software Engineering",
  "AI & Machine Learning",
  "Product Management",
  "Data Science",
  "Cloud & DevOps",
  "UX Design",
] as const;

export function OnboardingWizard({ initialProfile }: OnboardingWizardProps) {
  const [step, setStep] = React.useState<1 | 2 | 3>(1);
  const [education, setEducation] = React.useState(
    initialProfile?.education ?? ""
  );
  const [academicYear, setAcademicYear] = React.useState(
    initialProfile?.academicYear ?? ""
  );
  const [skills, setSkills] = React.useState<string[]>(
    initialProfile?.skills ?? []
  );
  const [interests, setInterests] = React.useState<string[]>(
    initialProfile?.interests ?? []
  );
  const [skillInput, setSkillInput] = React.useState("");
  const [interestInput, setInterestInput] = React.useState("");

  const isInitiallyUndecided =
    initialProfile?.targetCareer === UNDECIDED_CAREER_VALUE;
  const [isUndecided, setIsUndecided] = React.useState(isInitiallyUndecided);
  const [targetCareer, setTargetCareer] = React.useState(
    isInitiallyUndecided ? "" : (initialProfile?.targetCareer ?? "")
  );
  const [weeklyLearningHours, setWeeklyLearningHours] = React.useState(
    initialProfile?.weeklyLearningHours
      ? String(initialProfile.weeklyLearningHours)
      : "10"
  );
  const [targetTimeline, setTargetTimeline] = React.useState(
    initialProfile?.targetTimeline ?? ""
  );

  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>(
    {}
  );
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [isPending, startTransition] = React.useTransition();

  function addItem(
    raw: string,
    list: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>,
    clearInput: () => void,
    errorKey: string
  ) {
    const trimmed = raw.trim();
    if (!trimmed) return;
    if (list.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
      clearInput();
      return;
    }
    if (list.length >= 20) return;
    setList([...list, trimmed]);
    clearInput();
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next[errorKey];
      return next;
    });
  }

  function removeItem(
    target: string,
    list: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>
  ) {
    setList(list.filter((item) => item !== target));
  }

  function validateStep(currentStep: 1 | 2 | 3): boolean {
    setFieldErrors({});
    setServerError(null);

    if (currentStep === 1) {
      const result = onboardingStep1Schema.safeParse({
        education,
        academicYear,
      });
      if (!result.success) {
        const errors: Record<string, string> = {};
        for (const issue of result.error.issues) {
          const key = String(issue.path[0] ?? "form");
          if (!errors[key]) errors[key] = issue.message;
        }
        setFieldErrors(errors);
        return false;
      }
      return true;
    }

    if (currentStep === 2) {
      const result = onboardingStep2Schema.safeParse({
        skills,
        interests,
      });
      if (!result.success) {
        const errors: Record<string, string> = {};
        for (const issue of result.error.issues) {
          const key = String(issue.path[0] ?? "form");
          if (!errors[key]) errors[key] = issue.message;
        }
        setFieldErrors(errors);
        return false;
      }
      return true;
    }

    const effectiveCareer = isUndecided
      ? UNDECIDED_CAREER_VALUE
      : targetCareer;
    const result = onboardingStep3Schema.safeParse({
      targetCareer: effectiveCareer,
      weeklyLearningHours,
      targetTimeline,
    });
    if (!result.success) {
      const errors: Record<string, string> = {};
      for (const issue of result.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!errors[key]) errors[key] = issue.message;
      }
      setFieldErrors(errors);
      return false;
    }
    return true;
  }

  function handleNext() {
    if (!validateStep(step)) return;
    if (step === 1) setStep(2);
    else if (step === 2) setStep(3);
  }

  function handleBack() {
    setFieldErrors({});
    setServerError(null);
    if (step === 2) setStep(1);
    else if (step === 3) setStep(2);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validateStep(3)) return;

    const effectiveCareer = isUndecided
      ? UNDECIDED_CAREER_VALUE
      : targetCareer.trim();

    startTransition(async () => {
      const result = await saveStudentProfileAction({
        education,
        academicYear,
        skills,
        interests,
        targetCareer: effectiveCareer,
        weeklyLearningHours: Number(weeklyLearningHours),
        targetTimeline,
      });

      if (result?.error) {
        setServerError(result.error);
      }
    });
  }

  return (
    <div className="mx-auto max-w-2xl">
      {/* Stepper Header */}
      <ol
        aria-label="Onboarding progress"
        className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3"
      >
        {STEPS.map((item) => {
          const isCurrent = step === item.id;
          const isComplete = step > item.id;
          return (
            <li
              key={item.id}
              className={cn(
                "flex items-center gap-3 rounded-xl border px-3.5 py-3 transition-colors",
                isCurrent && "border-teal-deep bg-card shadow-xs",
                isComplete && "border-emerald-brand/40 bg-sage-tint/50",
                !isCurrent && !isComplete && "border-border bg-card/60 opacity-75"
              )}
            >
              <span
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                  isCurrent && "bg-teal-deep text-warm-sand",
                  isComplete && "bg-emerald-brand text-warm-sand",
                  !isCurrent && !isComplete && "bg-muted text-muted-foreground"
                )}
              >
                {isComplete ? (
                  <Check className="size-3.5" aria-hidden="true" />
                ) : (
                  item.id
                )}
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-teal-deep">
                  {item.title}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {item.description}
                </p>
              </div>
            </li>
          );
        })}
      </ol>

      <Card className="border-border bg-card">
        <CardHeader className="border-b border-border/70">
          <div className="flex items-center justify-between gap-2">
            <StatusBadge variant="active" dot>
              Step {step} of 3
            </StatusBadge>
            {initialProfile && (
              <StatusBadge variant="ready">Editing Saved Profile</StatusBadge>
            )}
          </div>
          <CardTitle className="mt-2 text-xl text-teal-deep">
            {STEPS[step - 1].title}
          </CardTitle>
          <CardDescription>{STEPS[step - 1].description}</CardDescription>
        </CardHeader>

        <form onSubmit={handleSubmit}>
          <CardContent className="flex flex-col gap-5 pt-6">
            {serverError && (
              <div
                role="alert"
                className="rounded-lg border border-destructive/35 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
              >
                {serverError}
              </div>
            )}

            {/* Step 1: Academic Background */}
            {step === 1 && (
              <>
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="education"
                    className="text-sm font-medium text-teal-deep"
                  >
                    Education level
                  </label>
                  <select
                    id="education"
                    value={education}
                    onChange={(e) => {
                      setEducation(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, education: "" }));
                    }}
                    aria-invalid={Boolean(fieldErrors.education)}
                    className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
                  >
                    <option value="">Select education level...</option>
                    {EDUCATION_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.education && (
                    <p className="text-xs font-medium text-destructive">
                      {fieldErrors.education}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="academicYear"
                    className="text-sm font-medium text-teal-deep"
                  >
                    Academic year / stage
                  </label>
                  <select
                    id="academicYear"
                    value={academicYear}
                    onChange={(e) => {
                      setAcademicYear(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, academicYear: "" }));
                    }}
                    aria-invalid={Boolean(fieldErrors.academicYear)}
                    className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
                  >
                    <option value="">Select academic year...</option>
                    {ACADEMIC_YEAR_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.academicYear && (
                    <p className="text-xs font-medium text-destructive">
                      {fieldErrors.academicYear}
                    </p>
                  )}
                </div>
              </>
            )}

            {/* Step 2: Skills & Interests */}
            {step === 2 && (
              <>
                {/* Skills */}
                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="skill-input"
                    className="text-sm font-medium text-teal-deep"
                  >
                    Current skills
                  </label>
                  <div className="flex gap-2">
                    <Input
                      id="skill-input"
                      value={skillInput}
                      onChange={(e) => setSkillInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addItem(
                            skillInput,
                            skills,
                            setSkills,
                            () => setSkillInput(""),
                            "skills"
                          );
                        }
                      }}
                      placeholder="Type a skill (e.g., TypeScript) and press Add"
                      aria-invalid={Boolean(fieldErrors.skills)}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="lg"
                      onClick={() =>
                        addItem(
                          skillInput,
                          skills,
                          setSkills,
                          () => setSkillInput(""),
                          "skills"
                        )
                      }
                      className="h-10 shrink-0 border-border bg-card text-teal-deep hover:bg-sage-tint/60"
                    >
                      <Plus className="size-4" aria-hidden="true" />
                      Add
                    </Button>
                  </div>

                  {skills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {skills.map((skill) => (
                        <span
                          key={skill}
                          className="inline-flex items-center gap-1 rounded-full border border-emerald-brand/30 bg-sage-tint px-2.5 py-1 text-xs font-medium text-teal-deep"
                        >
                          {skill}
                          <button
                            type="button"
                            onClick={() => removeItem(skill, skills, setSkills)}
                            aria-label={`Remove skill ${skill}`}
                            className="rounded-full p-0.5 hover:bg-teal-deep/10"
                          >
                            <X className="size-3" aria-hidden="true" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[11px] text-muted-foreground">
                      Quick add:
                    </span>
                    {SUGGESTED_SKILLS.filter((s) => !skills.includes(s)).map(
                      (s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() =>
                            addItem(s, skills, setSkills, () => {}, "skills")
                          }
                          className="rounded-full border border-border bg-background px-2.5 py-0.5 text-[11px] text-muted-foreground transition-colors hover:border-emerald-brand/40 hover:text-teal-deep"
                        >
                          + {s}
                        </button>
                      )
                    )}
                  </div>

                  {fieldErrors.skills && (
                    <p className="text-xs font-medium text-destructive">
                      {fieldErrors.skills}
                    </p>
                  )}
                </div>

                {/* Interests */}
                <div className="flex flex-col gap-2 border-t border-border/70 pt-4">
                  <label
                    htmlFor="interest-input"
                    className="text-sm font-medium text-teal-deep"
                  >
                    Career interests
                  </label>
                  <div className="flex gap-2">
                    <Input
                      id="interest-input"
                      value={interestInput}
                      onChange={(e) => setInterestInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addItem(
                            interestInput,
                            interests,
                            setInterests,
                            () => setInterestInput(""),
                            "interests"
                          );
                        }
                      }}
                      placeholder="Type an interest (e.g., Product Engineering)"
                      aria-invalid={Boolean(fieldErrors.interests)}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="lg"
                      onClick={() =>
                        addItem(
                          interestInput,
                          interests,
                          setInterests,
                          () => setInterestInput(""),
                          "interests"
                        )
                      }
                      className="h-10 shrink-0 border-border bg-card text-teal-deep hover:bg-sage-tint/60"
                    >
                      <Plus className="size-4" aria-hidden="true" />
                      Add
                    </Button>
                  </div>

                  {interests.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {interests.map((interest) => (
                        <span
                          key={interest}
                          className="inline-flex items-center gap-1 rounded-full border border-teal-deep/20 bg-teal-deep px-2.5 py-1 text-xs font-medium text-warm-sand"
                        >
                          {interest}
                          <button
                            type="button"
                            onClick={() =>
                              removeItem(interest, interests, setInterests)
                            }
                            aria-label={`Remove interest ${interest}`}
                            className="rounded-full p-0.5 hover:bg-warm-sand/15"
                          >
                            <X className="size-3" aria-hidden="true" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[11px] text-muted-foreground">
                      Quick add:
                    </span>
                    {SUGGESTED_INTERESTS.filter(
                      (item) => !interests.includes(item)
                    ).map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() =>
                          addItem(
                            item,
                            interests,
                            setInterests,
                            () => {},
                            "interests"
                          )
                        }
                        className="rounded-full border border-border bg-background px-2.5 py-0.5 text-[11px] text-muted-foreground transition-colors hover:border-emerald-brand/40 hover:text-teal-deep"
                      >
                        + {item}
                      </button>
                    ))}
                  </div>

                  {fieldErrors.interests && (
                    <p className="text-xs font-medium text-destructive">
                      {fieldErrors.interests}
                    </p>
                  )}
                </div>
              </>
            )}

            {/* Step 3: Career Direction & Commitment */}
            {step === 3 && (
              <>
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="targetCareer"
                      className="text-sm font-medium text-teal-deep"
                    >
                      Target career role
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-emerald-brand">
                      <input
                        type="checkbox"
                        checked={isUndecided}
                        onChange={(e) => {
                          setIsUndecided(e.target.checked);
                          setFieldErrors((prev) => ({
                            ...prev,
                            targetCareer: "",
                          }));
                        }}
                        className="size-4 accent-teal-deep"
                      />
                      <span>I&apos;m undecided / still exploring</span>
                    </label>
                  </div>

                  <Input
                    id="targetCareer"
                    value={isUndecided ? UNDECIDED_CAREER_VALUE : targetCareer}
                    onChange={(e) => {
                      setTargetCareer(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, targetCareer: "" }));
                    }}
                    disabled={isUndecided || isPending}
                    placeholder="e.g., Full-Stack Software Engineer"
                    aria-invalid={Boolean(fieldErrors.targetCareer)}
                  />
                  {fieldErrors.targetCareer && (
                    <p className="text-xs font-medium text-destructive">
                      {fieldErrors.targetCareer}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="weeklyLearningHours"
                      className="text-sm font-medium text-teal-deep"
                    >
                      Weekly learning hours
                    </label>
                    <Input
                      id="weeklyLearningHours"
                      type="number"
                      min={1}
                      max={80}
                      value={weeklyLearningHours}
                      onChange={(e) => {
                        setWeeklyLearningHours(e.target.value);
                        setFieldErrors((prev) => ({
                          ...prev,
                          weeklyLearningHours: "",
                        }));
                      }}
                      disabled={isPending}
                      aria-invalid={Boolean(fieldErrors.weeklyLearningHours)}
                    />
                    {fieldErrors.weeklyLearningHours && (
                      <p className="text-xs font-medium text-destructive">
                        {fieldErrors.weeklyLearningHours}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="targetTimeline"
                      className="text-sm font-medium text-teal-deep"
                    >
                      Target timeline
                    </label>
                    <select
                      id="targetTimeline"
                      value={targetTimeline}
                      onChange={(e) => {
                        setTargetTimeline(e.target.value);
                        setFieldErrors((prev) => ({
                          ...prev,
                          targetTimeline: "",
                        }));
                      }}
                      disabled={isPending}
                      aria-invalid={Boolean(fieldErrors.targetTimeline)}
                      className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
                    >
                      <option value="">Select timeline...</option>
                      {TARGET_TIMELINE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.targetTimeline && (
                      <p className="text-xs font-medium text-destructive">
                        {fieldErrors.targetTimeline}
                      </p>
                    )}
                  </div>
                </div>
              </>
            )}
          </CardContent>

          <CardFooter className="justify-between gap-3">
            {step > 1 ? (
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={handleBack}
                disabled={isPending}
                className="h-10 border-border bg-card text-teal-deep hover:bg-sage-tint/60"
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
                Back
              </Button>
            ) : (
              <span className="text-xs text-muted-foreground">
                Saved securely to your account
              </span>
            )}

            {step < 3 ? (
              <Button
                key="next-btn"
                type="button"
                size="lg"
                onClick={handleNext}
                className="h-10 bg-teal-deep px-5 text-warm-sand hover:bg-emerald-brand"
              >
                Continue
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            ) : (
              <Button
                key="submit-btn"
                type="submit"
                size="lg"
                disabled={isPending}
                className="h-10 bg-teal-deep px-5 text-warm-sand hover:bg-emerald-brand"
              >
                {isPending ? (
                  <>
                    <Loader2
                      className="size-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Saving profile...</span>
                  </>
                ) : (
                  <>
                    <span>Save Profile</span>
                    <Check className="size-4" aria-hidden="true" />
                  </>
                )}
              </Button>
            )}
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
