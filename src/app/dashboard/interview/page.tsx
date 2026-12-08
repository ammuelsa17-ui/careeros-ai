import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { InterviewView } from "@/components/interview-view";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { buttonVariants } from "@/components/ui/button";
import { computeConnectedInputSignature } from "@/lib/digital-twin-engine";
import { executeGuardedAiGeneration } from "@/lib/security/ai-guard";
import type { PersistedInterviewPayload } from "@/schemas/interview";
import { generateInterview } from "@/services/ai/gemini-interview";
import { getAuthenticatedUser } from "@/services/db/profiles";
import { getUnifiedCareerReadinessForUser } from "@/services/db/readiness";
import { createClient } from "@/services/db/supabase/server";

function normalizeStoredInterview(
  raw: PersistedInterviewPayload | string[] | null
): PersistedInterviewPayload | null {
  if (!raw) return null;
  if (Array.isArray(raw)) {
    return null; // Force upgrade from legacy string[] format
  }
  if (!Array.isArray(raw.technicalQuestions)) return null;
  return raw;
}

async function InterviewContent() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login?next=/dashboard/interview");
  }

  const readiness = await getUnifiedCareerReadinessForUser(user.id);
  if (readiness.error) {
    return (
      <DashboardShell
        title="Placement Readiness Center"
        subtitle="Role-tailored interview practice, recruitment stages, and preparation strategies."
        userEmail={user.email}
      >
        <div
          role="alert"
          className="rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
        >
          Unable to load your profile: {readiness.error}
        </div>
      </DashboardShell>
    );
  }

  if (!readiness.profile) {
    return (
      <DashboardShell
        title="Placement Readiness Center"
        subtitle="Role-tailored interview practice, recruitment stages, and preparation strategies."
        userEmail={user.email}
      >
        <div className="rounded-xl border border-border bg-card p-6 space-y-4">
          <p className="text-sm text-muted-foreground">
            Complete your student onboarding profile to unlock placement
            readiness preparation.
          </p>
          <Link href="/onboarding" className={buttonVariants({ size: "sm" })}>
            Complete Onboarding
            <ArrowRight className="ml-1 size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </DashboardShell>
    );
  }

  const priorityGapSkills = (readiness.gapSummary?.priorityGaps ?? []).map(
    (g) => g.skill
  );
  const unassessedSkills = (readiness.gapSummary?.unassessedSkills ?? []).map(
    (u) => u.skill
  );

  const supabase = await createClient();
  const { data: existing, error: fetchError } = await supabase
    .from("interview_preparation")
    .select("title, questions, model_used")
    .eq("user_id", user.id)
    .maybeSingle<{
      title: string;
      questions: PersistedInterviewPayload | string[];
      model_used: string;
    }>();

  if (fetchError) {
    return (
      <DashboardShell
        title="Placement Readiness Center"
        subtitle="Role-tailored interview practice, recruitment stages, and preparation strategies."
        userEmail={user.email}
      >
        <div
          role="alert"
          className="rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
        >
          Unable to load placement preparation: {fetchError.message}
        </div>
      </DashboardShell>
    );
  }

  let title = existing?.title ?? `${readiness.careerTitle} Placement Prep`;
  let payload = normalizeStoredInterview(existing?.questions ?? null);
  let modelUsed = existing?.model_used ?? "";

  const targetCompany = payload?.targetCompany ?? "";
  const targetRole = payload?.targetRole ?? readiness.careerTitle;
  const currentSignature = computeConnectedInputSignature({
    careerId: readiness.careerId,
    skills: readiness.profile.skills,
    targetRole,
    targetCompany,
    priorityGapSkills,
    unassessedSkills,
  });

  if (!payload || payload.inputSignature !== currentSignature) {
    try {
      const guarded = await executeGuardedAiGeneration({
        userId: user.id,
        feature: "interview",
        inputSignature: currentSignature,
        generate: async () => {
          const generated = await generateInterview({
            profile: readiness.profile!,
            targetRole,
            targetCompany,
            priorityGapSkills,
            unassessedSkills,
          });
          const nextTitle = generated.interview.title;
          const nextModelUsed = generated.modelUsed;
          const nextPayload: PersistedInterviewPayload = {
            targetCompany,
            targetRole,
            inputSignature: currentSignature,
            recruitmentStages: generated.interview.recruitmentStages,
            technicalQuestions: generated.interview.technicalQuestions,
            behavioralQuestions: generated.interview.behavioralQuestions,
            preparationStrategies: generated.interview.preparationStrategies,
          };

          const { error: upsertError } = await supabase
            .from("interview_preparation")
            .upsert(
              {
                user_id: user.id,
                title: nextTitle,
                questions: nextPayload,
                model_used: nextModelUsed,
                updated_at: new Date().toISOString(),
              },
              { onConflict: "user_id" }
            );

          if (upsertError) {
            throw new Error(
              `Unable to save placement preparation: ${upsertError.message}`
            );
          }

          return {
            title: nextTitle,
            payload: nextPayload,
            modelUsed: nextModelUsed,
          };
        },
      });
      title = guarded.value.title;
      payload = guarded.value.payload;
      modelUsed = guarded.value.modelUsed;
    } catch (err) {
      if (!payload) {
        const message =
          err instanceof Error
            ? err.message
            : "Unable to generate placement preparation.";
        return (
          <DashboardShell
            title="Placement Readiness Center"
            subtitle="Role-tailored interview practice, recruitment stages, and preparation strategies."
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
  }

  return (
    <DashboardShell
      title="Placement Readiness Center"
      subtitle="Role-tailored interview practice, recruitment stages, and preparation strategies."
      userEmail={user.email}
    >
      <InterviewView
        initialTitle={title}
        initialPayload={payload}
        initialModelUsed={modelUsed}
        defaultRole={readiness.careerTitle}
        unassessedSkills={unassessedSkills}
        priorityGapSkills={priorityGapSkills}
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
