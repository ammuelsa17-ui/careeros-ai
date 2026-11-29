import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';

interface InterviewViewProps {
  title: string;
  questions: string[];
}

export function InterviewView({ title, questions }: InterviewViewProps) {
  return (
    <Card className="m-4">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ol className="list-decimal list-inside space-y-2">
          {questions.map((q, i) => (
            <li key={i}>{q}</li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
