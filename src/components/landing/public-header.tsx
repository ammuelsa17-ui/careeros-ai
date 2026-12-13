import Link from "next/link";
import { ArrowUpRight, Compass } from "lucide-react";

export function PublicHeader({ matcher = false }: { matcher?: boolean }) {
  return (
    <header className="border-b border-teal-deep/10">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-4 sm:px-8">
        <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight">
          <Compass className="size-9 rounded-xl bg-teal-deep p-2 text-warm-sand" />
          CareerOS AI
        </Link>
        <nav aria-label="Main" className="hidden gap-8 text-sm font-medium md:flex">
          <Link className="hover:underline" href="/#how-it-works">How it works</Link>
          <Link className="hover:underline aria-current:underline" aria-current={matcher ? "page" : undefined} href="/match">Internship match</Link>
          <Link className="hover:underline" href="/dashboard/interview">Interview prep</Link>
        </nav>
        <Link href="/dashboard" className="flex items-center gap-2 rounded-full bg-teal-deep px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-brand">
          Workspace <ArrowUpRight size={16} />
        </Link>
      </div>
    </header>
  );
}
