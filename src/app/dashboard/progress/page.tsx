import { Suspense } from 'react';
import { ProgressView } from '@/components/progress/progress-view';

export default function ProgressPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}> 
      <ProgressView />
    </Suspense>
  );
}
