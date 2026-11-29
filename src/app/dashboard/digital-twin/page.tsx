import { Suspense } from 'react';
import { DigitalTwinView } from '@/components/digital-twin/digital-twin-view';

export default function DigitalTwinPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}> 
      <DigitalTwinView />
    </Suspense>
  );
}
