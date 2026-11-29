import React from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { buttonVariants } from '@/components/ui/button';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';

export async function ProgressView() {
  const res = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || ''}/api/progress-tracking`, {
    cache: 'no-store',
  });
  if (!res.ok) {
    return <div className="text-destructive">Failed to load progress.</div>;
  }
  const { progress, modelUsed } = await res.json();

  return (
    <Card className="border-border bg-card">
      <CardHeader className="border-b border-border/70">
        <CardTitle className="text-teal-deep">Progress Summary (Model: {modelUsed})</CardTitle>
        <CardDescription>{progress.summary}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        <div>
          <strong>Completed Milestones:</strong>
          <ul className="list-disc pl-5">
            {progress.milestonesCompleted?.map((m: string, i: number) => (
              <li key={i}>{m}</li>
            ))}
          </ul>
        </div>
        <div>
          <strong>Next Steps:</strong>
          <ul className="list-disc pl-5">
            {progress.nextSteps?.map((s: string, i: number) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
        <Link
          href="/dashboard/progress"
          className={buttonVariants({ variant: 'outline', size: 'sm' })}
        >
          Refresh
          <ArrowRight className="ml-1 size-3.5" aria-hidden="true" />
        </Link>
      </CardContent>
    </Card>
  );
}
