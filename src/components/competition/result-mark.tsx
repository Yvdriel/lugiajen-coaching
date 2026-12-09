import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Round result mark (12px, as the boards draw it): a green tick for a win and a
 * red cross for a loss. `inverted` draws it white on a black pressed control.
 */
export function ResultMark({
  result,
  inverted,
  className,
}: {
  result: "win" | "loss";
  inverted?: boolean;
  className?: string;
}) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 10 10"
      aria-hidden
      className={cn(
        "flex-none",
        inverted ? "text-primary-foreground" : result === "win" ? "text-done" : "text-destructive",
        className,
      )}
    >
      <path
        d={result === "win" ? "M1.5 5.5l2.5 2.5 4.5-5.5" : "M2 2l6 6M8 2l-6 6"}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Mark plus the result word, weight 600 (a round row's value). */
export function ResultLabel({
  result,
  children,
  className,
}: {
  result: "win" | "loss";
  children: ReactNode;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 font-semibold", className)}>
      <ResultMark result={result} />
      {children}
    </span>
  );
}

/** Round chip: muted round label, kata, mark, result word (K8 rows). */
export function RoundChip({
  label,
  kata,
  result,
  resultLabel,
}: {
  label: string;
  kata: string;
  result: "win" | "loss" | null;
  resultLabel?: string;
}) {
  return (
    <span className="flex h-7 items-center gap-1.5 rounded-[9px] bg-ground pr-2.5 pl-2 text-[13px] leading-[18px] whitespace-nowrap text-foreground">
      <span className="text-muted-foreground tabular-nums">{label}</span>
      <span>{kata}</span>
      {result ? (
        <>
          <ResultMark result={result} />
          <span className="font-semibold">{resultLabel}</span>
        </>
      ) : null}
    </span>
  );
}
