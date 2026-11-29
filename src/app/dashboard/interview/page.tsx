import React from 'react';

import { InterviewView } from '@/components/interview-view';
import { Suspense } from 'react';

// Fetch interview data from API route
async function getInterview(userId: string) {
  const res = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL}/api/interview?userId=${userId}`, {
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const data = await res.json();
  return data.interview;
}

export default async function InterviewPage() {
  // TODO: Replace placeholder with actual user ID from session
  const userId = 'placeholder-user-id';
  const interview = await getInterview(userId);

  if (!interview) {
    return <div className="p-4">No interview data available.</div>;
  }

  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <InterviewView title={interview.title} questions={interview.questions} />
    </Suspense>
  );
}
