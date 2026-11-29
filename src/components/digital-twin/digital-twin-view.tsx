import React from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { buttonVariants } from '@/components/ui/button';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';

export async function DigitalTwinView() {
  const res = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || ''}/api/digital-twin`, {
    cache: 'no-store',
  });
  if (!res.ok) {
    return <div className="text-destructive">Failed to load digital twin.</div>;
  }
  const { twin, modelUsed } = await res.json();
  return (
    <Card className="border-border bg-card">
      <CardHeader className="border-b border-border/70">
        <CardTitle className="text-teal-deep">Digital Twin (Model: {modelUsed})</CardTitle>
        <CardDescription>{twin.summary}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        <div>
          <strong>Skills:</strong> {twin.skills?.join(', ')}
        </div>
        <div>
          <strong>Projects:</strong> {twin.projects?.join(', ')}
        </div>
        <Link
          href="/dashboard/digital-twin"
          className={buttonVariants({ variant: 'outline', size: 'sm' })}
        >
          Refresh
          <ArrowRight className="ml-1 size-3.5" aria-hidden="true" />
        </Link>
      </CardContent>
    </Card>
  );
}
