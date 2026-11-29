import React from 'react';
import { createClient } from '@/services/db/supabase/server';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { buttonVariants } from '@/components/ui/button';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';

export async function ProjectList() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('project_recommendations')
    .select('recommendations, model_used')
    .maybeSingle();

  if (error) {
    return <div className="text-destructive">Failed to load project recommendations.</div>;
  }
  if (!data) {
    return <div>No recommendations generated yet.</div>;
  }

  const { recommendations, model_used } = data as any;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Generated Project Recommendations (Model: {model_used})</h2>
        <Link
          href="/dashboard/project-recommendations"
          className={buttonVariants({ variant: 'outline', size: 'sm' })}
        >
          Refresh
          <ArrowRight className="ml-1 size-3.5" aria-hidden="true" />
        </Link>
      </div>
      {recommendations.map((proj: any, idx: number) => (
        <Card key={idx} className="border-border bg-card">
          <CardHeader className="border-b border-border/70">
            <CardTitle className="text-teal-deep">{proj.projectTitle}</CardTitle>
            <CardDescription>{proj.description}</CardDescription>
          </CardHeader>
          <CardContent className="flex justify-between text-sm text-muted-foreground">
            <span>Est. Hours: {proj.estimatedHours}</span>
            <span>Relevance: {proj.relevanceScore}%</span>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
