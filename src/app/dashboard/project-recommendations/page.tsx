import { Suspense } from 'react';
import { ProjectList } from '@/components/project-recommendations/project-list';

export default function ProjectRecommendationsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}> 
      <ProjectList />
    </Suspense>
  );
}
