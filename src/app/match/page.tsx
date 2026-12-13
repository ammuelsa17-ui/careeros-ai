"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Compass, LockKeyhole, Sparkles } from "lucide-react";
import { compareSkills } from "@/lib/internship-match";

const sample = {
  job: "Software Engineering Intern • Bengaluru\n\nBuild REST APIs with Java and Spring Boot. Write unit tests, work with SQL and Git, and apply data structures and algorithms.",
  resume: "Second-year CSE student\n\nBuilt a library app in Java with SQL for book searches. Used Git for version control and practised DSA in C++.",
};

export default function InternshipMatch() {
  const [job, setJob] = useState("");
  const [resume, setResume] = useState("");
  const result = job.trim() && resume.trim() ? compareSkills(job, resume) : null;

  return (
    <>
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <Link href="/" className="flex items-center gap-2 font-bold">
            <Compass className="size-8 rounded-lg bg-teal-deep p-1.5 text-warm-sand" />
            CareerOS AI
          </Link>
          <Link href="/dashboard/interview" className="flex items-center gap-2 text-sm font-semibold">
            Interview prep <ArrowRight size={16} />
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl px-5 py-9 sm:py-14">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-emerald-brand">Internship match</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-5xl">What does your résumé cover?</h1>
        <p className="mt-4 text-muted-foreground">Compare a software role with your skills and projects. Results update as you type.</p>
        <div className="mt-7 flex flex-wrap items-center justify-between gap-3 text-sm">
          <span className="flex items-center gap-2"><LockKeyhole size={15} />Text stays in this tab. No sign-in needed.</span>
          <div className="flex gap-5 font-semibold">
            {!job && !resume && <button className="flex cursor-pointer items-center gap-2 hover:underline" onClick={() => {
              setJob(sample.job);
              setResume(sample.resume);
            }}><Sparkles size={16} />Try an example</button>}
            {(job || resume) && <button className="cursor-pointer underline" onClick={() => {
              setJob("");
              setResume("");
            }}>Clear both</button>}
          </div>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {[
            { label: "Job description", value: job, change: setJob, hint: "Paste the responsibilities and requirements…" },
            { label: "Your résumé", value: resume, change: setResume, hint: "Paste your projects and skills. Leave out contact details…" },
          ].map(({ label, value, change, hint }) => (
            <label key={label} className="rounded-2xl border bg-card p-5 font-semibold focus-within:ring-2 focus-within:ring-emerald-brand">
              {label}
              <textarea className="mt-3 block min-h-32 w-full resize-y border-t pt-3 text-base font-normal leading-relaxed outline-none sm:text-sm"
                value={value} onChange={event => change(event.target.value)} rows={5}
                spellCheck={false} autoComplete="off" placeholder={hint} />
            </label>
          ))}
        </div>
        <section aria-label="Skill comparison" className="mt-5 rounded-2xl bg-teal-deep p-6 text-warm-sand sm:p-8">
          <h2 aria-live="polite" className="text-xl font-semibold">
            {!result ? "Add both texts to see your matches" : !result.total ? "No supported skills found in this posting" :
              result.matches.length + " of " + result.total + " detected skills appear in your résumé"}
          </h2>
          {result && result.total > 0 ? (
            <>
              <div className="my-5 h-2 overflow-hidden rounded-full bg-white/20">
                <div className="h-full bg-amber-accent" style={{ width: result.matches.length / result.total * 100 + "%" }} />
              </div>
              <div className="grid gap-5 md:grid-cols-2">
                {[{ label: "In both", items: result.matches }, { label: "Review before applying", items: result.missing }].map(({ label, items }) =>
                  <div key={label}>
                    <h3 className="mb-3 text-sm font-semibold">{label}</h3>
                    <ul className="flex flex-wrap gap-2 text-sm">
                      {items.map(item => <li key={item} className="rounded-full bg-white/10 px-3 py-1">{item}</li>)}
                      {!items.length && <li>None</li>}
                    </ul>
                  </div>
                )}
              </div>
              <p className="mt-6 border-t border-white/20 pt-4 text-sm leading-relaxed">
                {result.missing.length ? "Have you used " + result.missing[0] + "? If so, describe what you built with it and the result. Otherwise, check whether the role requires it." :
                  "Pick one matched skill and add a concrete example of how you used it."}
              </p>
            </>
          ) : <p className="mt-2 text-sm text-sage-tint">Look for named technologies like Python, React or SQL in the requirements.</p>}
        </section>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">This compares keywords from a limited software skills list. It counts optional skills too and cannot assess proficiency or predict selection.</p>
      </main>
    </>
  );
}
