import { StatusBadge } from "@/components/ui/status-badge";

const INPUT_SIGNALS = [
  { label: "Coursework", y: 56 },
  { label: "Projects", y: 124 },
  { label: "Interests", y: 192 },
  { label: "Role Demand", y: 260 },
] as const;

const READINESS_STAGES = [
  { step: "01", title: "Skill Baseline", detail: "Map current strengths" },
  { step: "02", title: "Gap Identification", detail: "Surface missing proof" },
  { step: "03", title: "Adaptive Roadmap", detail: "Sequence next actions" },
  { step: "04", title: "Career Readiness", detail: "Evidence-backed profile" },
] as const;

export function CareerJourneyVisual() {
  return (
    <figure
      aria-label="CareerOS AI adaptive career journey from scattered student signals to structured career readiness"
      className="relative rounded-2xl border border-border bg-card p-5 sm:p-7 shadow-xs"
    >
      <div className="mb-5 flex items-center justify-between gap-3 border-b border-border/80 pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-brand">
            Career Journey Architecture
          </p>
          <p className="mt-0.5 text-sm font-medium text-foreground">
            Signal synthesis to readiness milestones
          </p>
        </div>
        <StatusBadge variant="ready" dot>
          Adaptive Model
        </StatusBadge>
      </div>

      <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-[1fr_auto_1.15fr]">
        {/* Left: Scattered Student Signals */}
        <div className="flex flex-col gap-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Unstructured Inputs
          </p>
          {INPUT_SIGNALS.map((signal) => (
            <div
              key={signal.label}
              className="flex items-center justify-between rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground"
            >
              <span>{signal.label}</span>
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-amber-accent"
              />
            </div>
          ))}
        </div>

        {/* Center: SVG Convergence Paths */}
        <div className="hidden md:flex items-center justify-center">
          <svg
            viewBox="0 0 120 316"
            className="h-64 w-24 overflow-visible"
            fill="none"
            aria-hidden="true"
          >
            {INPUT_SIGNALS.map((signal) => (
              <path
                key={signal.label}
                d={`M 0 ${signal.y} C 48 ${signal.y}, 44 158, 76 158`}
                stroke="#267D68"
                strokeWidth="1.75"
                strokeDasharray="4 4"
              />
            ))}
            <circle cx="76" cy="158" r="22" fill="#123F3A" />
            <circle
              cx="76"
              cy="158"
              r="14"
              fill="#267D68"
              fillOpacity="0.35"
              stroke="#D5A14A"
              strokeWidth="1.5"
            />
            <circle cx="76" cy="158" r="4.5" fill="#F3EFE5" />
            <path
              d="M 98 158 L 120 158"
              stroke="#123F3A"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M 114 153 L 120 158 L 114 163"
              stroke="#123F3A"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        {/* Mobile Divider Connector */}
        <div
          aria-hidden="true"
          className="flex items-center justify-center md:hidden"
        >
          <div className="flex items-center gap-2 rounded-full bg-teal-deep px-3.5 py-1.5 text-xs font-medium text-warm-sand">
            <span className="size-2 rounded-full bg-amber-accent" />
            <span>CareerOS Synthesis</span>
          </div>
        </div>

        {/* Right: Structured Readiness Progression */}
        <div className="flex flex-col gap-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Structured Progression
          </p>
          <ol className="relative flex flex-col gap-2.5 border-l-2 border-sage-tint pl-4">
            {READINESS_STAGES.map((stage, index) => {
              const isFinal = index === READINESS_STAGES.length - 1;
              return (
                <li
                  key={stage.step}
                  className={
                    isFinal
                      ? "relative rounded-lg border border-teal-deep bg-teal-deep px-3.5 py-2.5 text-warm-sand"
                      : "relative rounded-lg border border-border bg-sage-tint/45 px-3.5 py-2.5 text-foreground"
                  }
                >
                  <span
                    aria-hidden="true"
                    className={
                      isFinal
                        ? "absolute -left-[23px] top-1/2 size-2.5 -translate-y-1/2 rounded-full border-2 border-warm-sand bg-amber-accent"
                        : "absolute -left-[23px] top-1/2 size-2.5 -translate-y-1/2 rounded-full border-2 border-card bg-emerald-brand"
                    }
                  />
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold">{stage.title}</span>
                    <span
                      className={
                        isFinal
                          ? "font-mono text-[11px] text-amber-accent"
                          : "font-mono text-[11px] text-emerald-brand"
                      }
                    >
                      {stage.step}
                    </span>
                  </div>
                  <p
                    className={
                      isFinal
                        ? "mt-0.5 text-[11px] text-sage-tint"
                        : "mt-0.5 text-[11px] text-muted-foreground"
                    }
                  >
                    {stage.detail}
                  </p>
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      <figcaption className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border/80 pt-3.5 text-xs text-muted-foreground">
        <span>Built for students navigating early-career decisions</span>
        <span className="font-medium text-teal-deep">
          Zero guesswork · Evidence-first
        </span>
      </figcaption>
    </figure>
  );
}
