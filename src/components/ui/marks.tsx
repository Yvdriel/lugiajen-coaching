import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type Labelled = { label?: string; className?: string };

function a11y(label?: string) {
  return label ? { role: "img" as const, "aria-label": label } : { "aria-hidden": true };
}

/** Row chevron (8 by 14). `back` points left. Colour follows `text-*`, default chevron grey. */
export function Chevron({ back, className }: { back?: boolean; className?: string }) {
  return (
    <svg
      width="8"
      height="14"
      viewBox="0 0 8 14"
      aria-hidden
      className={cn("flex-none text-chevron", className)}
    >
      <path
        d={back ? "M7 1L1 7l6 6" : "M1 1l6 6-6 6"}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const MARKS = {
  tick: { d: "M1.5 5.5l2.5 2.5 4.5-5.5", w: 2, tone: "text-done" },
  dot: { d: "M5 5h.01", w: 5, tone: "text-foreground" },
  dash: { d: "M2.5 5h5", w: 2, tone: "text-muted-foreground" },
} as const;

export type MarkKind = keyof typeof MARKS;

/**
 * Status mark (12px): tick = logged or done (green), dot = planned (ink),
 * dash = skipped (muted). On a black selected cell pass `className="text-primary-foreground"`.
 */
export function Mark({ kind, label, className }: Labelled & { kind: MarkKind }) {
  const m = MARKS[kind];
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 10 10"
      {...a11y(label)}
      className={cn("flex-none", m.tone, className)}
    >
      <path
        d={m.d}
        fill="none"
        stroke="currentColor"
        strokeWidth={m.w}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Green filled circle with a white tick: a logged row (`md`, 28px) or a saved status (`sm`, 24px). */
export function DoneBadge({ label, size = "md", className }: Labelled & { size?: "sm" | "md" }) {
  return (
    <span
      {...a11y(label)}
      className={cn(
        "flex flex-none items-center justify-center rounded-full bg-done text-primary-foreground",
        size === "md" ? "size-7" : "size-6",
        className,
      )}
    >
      <svg
        width={size === "md" ? 14 : 12}
        height={size === "md" ? 14 : 12}
        viewBox="0 0 20 20"
        aria-hidden
      >
        <path
          d="M4 10.5l4 4 8-9"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

/**
 * Change against the previous value: green `+3`, red `−2`, tabular, weight 600.
 * Renders nothing for 0 or null unless `zero` gives the text to show.
 */
export function Delta({
  value,
  zero,
  label,
  className,
}: Labelled & { value: number | null | undefined; zero?: string }) {
  if (value == null || value === 0) {
    return zero ? (
      <span className={cn("font-semibold text-muted-foreground tabular-nums", className)}>
        {zero}
      </span>
    ) : null;
  }
  const up = value > 0;
  return (
    <span
      aria-label={label}
      className={cn(
        "font-semibold tabular-nums",
        up ? "text-done" : "text-destructive",
        className,
      )}
    >
      {up ? `+${value}` : `−${Math.abs(value)}`}
    </span>
  );
}

/** Small round number badge on a ground fill (round order, counts). */
export function NumberBadge({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "flex size-6 flex-none items-center justify-center rounded-full bg-ground text-[13px] font-semibold tabular-nums",
        className,
      )}
    >
      {children}
    </span>
  );
}
