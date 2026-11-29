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
import type { ProjectRecommendationItem } from "@/schemas/project-recommendations";
import { generateProjectRecommendations } from "@/services/ai/gemini-project-recommendations";
import {
  getAuthenticatedUser,
  getStudentProfileForUser,
} from "@/services/db/profiles";
import { createClient } from "@/services/db/supabase/server";

export async function ProjectList() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login?next=/dashboard/project-recommendations");
  }

  const { profile, error: profileError } = await getStudentProfileForUser(user.id);
  if (profileError) {
    return (
      <div className="text-destructive">
        Failed to load profile: {profileError}
      </div>
    );
  }
  if (!profile) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Complete onboarding to generate personalised project recommendations.
        </p>
        <Link href="/onboarding" className={buttonVariants({ size: "sm" })}>
          Complete Onboarding
          <ArrowRight className="ml-1 size-3.5" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("project_recommendations")
    .select("recommendations, model_used")
    .eq("user_id", user.id)
    .maybeSingle<{
      recommendations: ProjectRecommendationItem[];
      model_used: string;
    }>();

  if (error) {
    return (
      <div className="text-destructive">
        Failed to load project recommendations: {error.message}
      </div>
    );
  }

  let recommendations = data?.recommendations ?? null;
  let modelUsed = data?.model_used ?? "";

  if (!recommendations) {
    try {
      const generated = await generateProjectRecommendations({
        profile,
        interests: profile.interests ?? [],
      });
      recommendations = generated.projects;
      modelUsed = generated.modelUsed;

      const { error: upsertError } = await supabase
        .from("project_recommendations")
        .upsert(
          {
            user_id: user.id,
            recommendations,
            model_used: modelUsed,
            created_at: new Date().toISOString(),
          },
          { onConflict: "user_id" }
        );

      if (upsertError) {
        return (
          <div className="text-destructive">
            Failed to save project recommendations: {upsertError.message}
          </div>
        );
      }
    } catch (err) {
      return (
        <div className="text-destructive">
          {err instanceof Error
            ? err.message
            : "Failed to load project recommendations."}
        </div>
      );
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">
          Generated Project Recommendations (Model: {modelUsed})
        </h2>
        <Link
          href="/dashboard"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          Back to Dashboard
          <ArrowRight className="ml-1 size-3.5" aria-hidden="true" />
        </Link>
      </div>
      {recommendations.map((proj, idx) => (
        <Card key={idx} className="border-border bg-card">
          <CardHeader className="border-b border-border/70">
            <CardTitle className="text-teal-deep">{proj.projectTitle}</CardTitle>
            <CardDescription>{proj.description}</CardDescription>
          </CardHeader>
          <CardContent className="flex justify-between pt-4 text-sm text-muted-foreground">
            <span>Est. Hours: {proj.estimatedHours}</span>
            <span>Relevance: {proj.relevanceScore}%</span>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
