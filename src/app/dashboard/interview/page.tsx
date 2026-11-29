import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { InterviewView } from "@/components/interview-view";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { buttonVariants } from "@/components/ui/button";
import { generateInterview } from "@/services/ai/gemini-interview";
import {
  getAuthenticatedUser,
  getStudentProfileForUser,
} from "@/services/db/profiles";
import { createClient } from "@/services/db/supabase/server";

async function InterviewContent() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login?next=/dashboard/interview");
  }

  const { profile, error: profileError } = await getStudentProfileForUser(user.id);
  if (profileError) {
    return (
      <DashboardShell
        title="Interview Preparation"
        subtitle="Personalised mock interview questions tailored to your target career."
        userEmail={user.email}
      >
        <div
          role="alert"
          className="rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
        >
          Unable to load your profile: {profileError}
        </div>
      </DashboardShell>
    );
  }

  if (!profile) {
    return (
      <DashboardShell
        title="Interview Preparation"
        subtitle="Personalised mock interview questions tailored to your target career."
        userEmail={user.email}
      >
        <div className="rounded-xl border border-border bg-card p-6 space-y-4">
          <p className="text-sm text-muted-foreground">
            Complete your student onboarding profile to generate personalised interview preparation.
          </p>
          <Link href="/onboarding" className={buttonVariants({ size: "sm" })}>
            Complete Onboarding
            <ArrowRight className="ml-1 size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </DashboardShell>
    );
  }

  const supabase = await createClient();
  const { data: existing, error: fetchError } = await supabase
    .from("interview_preparation")
    .select("title, questions, model_used")
    .eq("user_id", user.id)
    .maybeSingle<{
      title: string;
      questions: string[];
      model_used: string;
    }>();

  if (fetchError) {
    return (
      <DashboardShell
        title="Interview Preparation"
        subtitle="Personalised mock interview questions tailored to your target career."
        userEmail={user.email}
      >
        <div
          role="alert"
          className="rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
        >
          Unable to load interview preparation: {fetchError.message}
        </div>
      </DashboardShell>
    );
  }

  let interviewTitle = existing?.title ?? null;
  let interviewQuestions = existing?.questions ?? null;

  if (!existing) {
    try {
      const { interview, modelUsed } = await generateInterview({ profile });
      const { error: upsertError } = await supabase
        .from("interview_preparation")
        .upsert(
          {
            user_id: user.id,
            title: interview.title,
            questions: interview.questions,
            model_used: modelUsed,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id" }
        );

      if (upsertError) {
        return (
          <DashboardShell
            title="Interview Preparation"
            subtitle="Personalised mock interview questions tailored to your target career."
            userEmail={user.email}
          >
            <div
              role="alert"
              className="rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
            >
              Unable to save interview preparation: {upsertError.message}
            </div>
          </DashboardShell>
        );
      }

      interviewTitle = interview.title;
      interviewQuestions = interview.questions;
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Unable to generate interview preparation.";
      return (
        <DashboardShell
          title="Interview Preparation"
          subtitle="Personalised mock interview questions tailored to your target career."
          userEmail={user.email}
        >
          <div
            role="alert"
            className="rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
          >
            {message}
          </div>
        </DashboardShell>
      );
    }
  }

  return (
    <DashboardShell
      title="Interview Preparation"
      subtitle="Personalised mock interview questions tailored to your target career."
      userEmail={user.email}
    >
      <InterviewView
        title={interviewTitle ?? "Interview Preparation"}
        questions={interviewQuestions ?? []}
      />
    </DashboardShell>
  );
}

export default function InterviewPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <InterviewContent />
    </Suspense>
  );
}
