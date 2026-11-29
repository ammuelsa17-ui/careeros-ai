import { Compass } from "lucide-react";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 py-24 text-foreground">
      <div className="flex max-w-2xl flex-col items-center text-center">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-muted px-3.5 py-1.5 text-sm font-medium text-muted-foreground">
          <Compass className="h-4 w-4" aria-hidden="true" />
          <span>UnsaidTalks Hackathon</span>
        </div>

        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          CareerOS AI
        </h1>

        <p className="mt-4 text-lg font-medium text-muted-foreground sm:text-xl">
          From Career Confusion to Career Readiness.
        </p>

        <p className="mt-3 max-w-lg text-sm text-muted-foreground">
          AI-powered adaptive career intelligence and development platform for
          students.
        </p>
      </div>
    </main>
  );
}
