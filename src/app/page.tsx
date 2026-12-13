import Link from "next/link";
import { ArrowRight, ArrowUpRight, Compass, Map, MessagesSquare, ScanLine } from "lucide-react";
import { PublicHeader } from "@/components/landing/public-header";
import { MatchPreview } from "@/components/landing/match-preview";

const steps = [
  { icon: Compass, title: "Explore roles", text: "Compare career paths against your interests and skills.", href: "/dashboard/discovery" },
  { icon: Map, title: "Plan your week", text: "Turn skill gaps into projects and tasks that fit your study time.", href: "/dashboard/roadmap" },
  { icon: MessagesSquare, title: "Practise interviews", text: "Answer role-specific questions and get feedback on your answers.", href: "/dashboard/interview" },
];

export default function HomePage() {
  return (
    <div className="public-career">
      <PublicHeader />
      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-11 px-5 py-12 sm:px-8 lg:grid-cols-[1fr_0.95fr] lg:gap-14 lg:py-20">
          <div>
            <p className="flex items-center gap-3 text-xs font-bold tracking-[.16em] text-emerald-brand">
              <span aria-hidden className="h-0.5 w-8 bg-amber-accent" /> STUDENT CAREER TOOLS
            </p>
            <h1 className="mt-6 text-[clamp(2.75rem,5.25vw,4.65rem)] leading-[1.04] font-semibold tracking-[-.055em]">
              Your next step<br />towards an<br />
              <em className="font-serif font-normal text-emerald-brand">internship.</em>
            </h1>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-muted-foreground">
              See how your résumé fits a role, decide what to learn next and practise for the interview.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
              <Link href="/match" className="inline-flex items-center gap-3 rounded-full bg-teal-deep px-6 py-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-brand">
                <ScanLine size={18} /> Try internship match
              </Link>
              <Link href="/dashboard/roadmap" className="inline-flex items-center gap-2 text-sm font-semibold hover:underline">
                Build my roadmap <ArrowRight size={16} />
              </Link>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">Try the matcher without an account.</p>
          </div>
          <MatchPreview />
        </section>
        <section id="how-it-works" className="border-y bg-card">
          <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">How CareerOS works</h2>
            <div className="mt-8 grid gap-7 md:grid-cols-3">
              {steps.map(({ icon: Icon, href, title, text }, i) => (
                <Link key={href} href={href} className="group border-t pt-5 hover:border-emerald-brand">
                  <div className="flex items-center justify-between">
                    <Icon className="text-emerald-brand" />
                    <span className="font-mono text-xs text-muted-foreground">0{i + 1}</span>
                  </div>
                  <h3 className="mt-5 flex items-center gap-2 text-xl font-semibold">{title}<ArrowUpRight size={17} className="transition-transform group-hover:translate-x-1" /></h3>
                  <p className="mt-2 max-w-xs text-muted-foreground">{text}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>
      <footer className="mx-auto flex w-full max-w-6xl justify-between px-5 py-6 text-sm sm:px-8">
        <strong>CareerOS AI</strong><span>UnsaidTalks Hackathon</span>
      </footer>
    </div>
  );
}
