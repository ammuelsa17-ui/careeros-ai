"use client";

import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { compareSkills } from "@/lib/internship-match";
import { sample } from "@/lib/match-examples";

const examples = [
  { role: "Software engineering", ...sample },
  { role: "Data analytics", job: "Python SQL Pandas NumPy Git", resume: "SQL Python Pandas Git" },
  { role: "Frontend development", job: "HTML CSS React TypeScript Git Jest", resume: "HTML CSS Git" },
];

export function MatchPreview() {
  const [index, setIndex] = useState(0);
  const { job, resume, role } = examples[index];
  const { matches, missing, total } = compareSkills(job, resume);
  return (
    <div className="relative isolate overflow-hidden rounded-[2rem] bg-teal-deep px-4 py-7 text-white sm:p-10">
      <svg aria-hidden="true" className="absolute inset-0 -z-10 size-full" viewBox="0 0 500 500" preserveAspectRatio="xMidYMid slice">
        {Array.from({ length: 36 }, (_, i) => (
          <ellipse key={i} cx={475 - i * 6} cy={10 + i * 14} rx={100 + i * 8} ry={48 + i * 4}
            transform="rotate(-35 250 250)" fill="none" stroke="#87bda3" opacity=".22" />
        ))}
      </svg>
      <div className="mb-6 flex items-center justify-between">
        <span className="flex items-center gap-2 text-xs font-semibold tracking-[.15em]"><span className="size-2 rounded-full bg-amber-accent" /> SAMPLE MATCH</span>
        <div className="flex gap-2">
          {[-1, 1].map(direction => (
            <button type="button" key={direction} aria-label={direction < 0 ? "Previous example" : "Next example"}
              className="cursor-pointer rounded-full border border-white/40 bg-teal-deep p-2 hover:bg-emerald-brand"
              onClick={() => setIndex((index + direction + examples.length) % examples.length)}>
              {direction < 0 ? <ChevronLeft size={17} /> : <ChevronRight size={17} />}
            </button>
          ))}
        </div>
      </div>
      <div aria-live="polite" className="rounded-2xl bg-card p-5 text-teal-deep shadow-xl sm:p-7">
        <div className="flex items-center justify-between gap-3 border-b pb-5">
          <div>
            <p className="mb-1 text-xs font-medium text-muted-foreground">Internship</p>
            <h2 className="text-xl leading-tight font-semibold tracking-tight sm:text-2xl">{role}</h2>
          </div>
          <div className="relative grid size-20 shrink-0 place-items-center">
            <svg className="absolute inset-0 size-full -rotate-90" viewBox="0 0 80 80" aria-hidden>
              <circle cx="40" cy="40" r="35" fill="none" stroke="#dde9df" strokeWidth="7" />
              <circle cx="40" cy="40" r="35" fill="none" stroke="#267d68" strokeWidth="7" strokeLinecap="round" pathLength="100" strokeDasharray={matches.length / total * 100 + ' 100'} />
            </svg>
            <span className="font-semibold">{matches.length} / {total}</span>
          </div>
        </div>
        {[matches, missing].map((skills, i) => (
          <div key={i} className="mt-5">
            <h3 className="mb-2 text-sm font-semibold">{i ? "Review before applying" : "Skills in both"}</h3>
            <div className="flex flex-wrap gap-2">
              {skills.map(skill => (
                <span key={skill} className={"flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium " + (i ? "bg-[#faebcb] text-[#755318]" : "bg-sage-tint")}>
                  {i ? <Plus size={13} /> : <Check size={13} />}{skill}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div aria-hidden className="mt-6 flex justify-center gap-2">
        {examples.map((entry, i) => <span key={entry.role} className={"h-1.5 rounded-full " + (index === i ? "w-6 bg-amber-accent" : "w-1.5 bg-white/50")} />)}
      </div>
    </div>
  );
}
