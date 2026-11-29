import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { DigitalTwinData } from "@/schemas/digital-twin";
import { generateDigitalTwin } from "@/services/ai/gemini-digital-twin";
import {
  getAuthenticatedUser,
  getStudentProfileForUser,
} from "@/services/db/profiles";
import { createClient } from "@/services/db/supabase/server";

export async function DigitalTwinView() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login?next=/dashboard/digital-twin");
  }

  const { profile, error: profileError } = await getStudentProfileForUser(user.id);
  if (profileError) {
    return (
      <div className="text-destructive">
        Failed to load digital twin: {profileError}
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Complete onboarding to generate your career digital twin.
        </p>
        <Link href="/onboarding" className={buttonVariants({ size: "sm" })}>
          Complete Onboarding
          <ArrowRight className="ml-1 size-3.5" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  const supabase = await createClient();
  const { data: existing, error: fetchError } = await supabase
    .from("digital_twin")
    .select("twin, model_used")
    .eq("user_id", user.id)
    .maybeSingle<{ twin: DigitalTwinData; model_used: string }>();

  if (fetchError) {
    return (
      <div className="text-destructive">
        Failed to load digital twin: {fetchError.message}
      </div>
    );
  }

  let twin: DigitalTwinData | null = existing?.twin ?? null;
  let modelUsed = existing?.model_used ?? "";

  if (!twin) {
    try {
      const generated = await generateDigitalTwin({ profile });
      twin = generated.twin;
      modelUsed = generated.modelUsed;

      const { error: upsertError } = await supabase
        .from("digital_twin")
        .upsert(
          {
            user_id: user.id,
            twin,
            model_used: modelUsed,
            created_at: new Date().toISOString(),
          },
          { onConflict: "user_id" }
        );

      if (upsertError) {
        return (
          <div className="text-destructive">
            Failed to save digital twin: {upsertError.message}
          </div>
        );
      }
    } catch (err) {
      return (
        <div className="text-destructive">
          {err instanceof Error ? err.message : "Failed to load digital twin."}
        </div>
      );
    }
  }

  return (
    <Card className="border-border bg-card">
      <CardHeader className="border-b border-border/70">
        <CardTitle className="text-teal-deep">
          Digital Twin (Model: {modelUsed})
        </CardTitle>
        <CardDescription>{twin.summary}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2 pt-4">
        <div>
          <strong>Skills:</strong> {twin.skills?.join(", ")}
        </div>
        <div>
          <strong>Projects:</strong> {twin.projects?.join(", ")}
        </div>
        <Link
          href="/dashboard"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          Back to Dashboard
          <ArrowRight className="ml-1 size-3.5" aria-hidden="true" />
        </Link>
      </CardContent>
    </Card>
  );
}
