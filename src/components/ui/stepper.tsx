import type { ReactNode } from "react";
import { FOCUS } from "@/components/ui/focus";
import { cn } from "@/lib/utils";

/**
 * Number control: round minus and plus (36px from `md`, 44px on the phone) around a
 * tabular value. Controlled with `value` / `onChange`; `name` adds a hidden input for
 * form data. `null` is "no value" and shows `emptyLabel` (for example "Geen"); with
 * `clearable`, minus at `min` returns to `null`, and plus from `null` starts at `start ?? min`.
 * Use it inside a client component; with react-hook-form wrap it in a `Controller`.
 */
export function Stepper({
  value,
  onChange,
  min = 0,
  max = Number.POSITIVE_INFINITY,
  step = 1,
  start,
  clearable,
  name,
  label,
  labelledBy,
  decrementLabel,
  incrementLabel,
  emptyLabel = "",
  format,
  emphasis,
  disabled,
  tone = "ground",
  className,
}: {
  value: number | null | undefined;
  onChange: (value: number | null) => void;
  min?: number;
  max?: number;
  step?: number;
  start?: number;
  clearable?: boolean;
  name?: string;
  /** Accessible name of the group; or point `labelledBy` at the row's label. */
  label?: string;
  labelledBy?: string;
  decrementLabel: string;
  incrementLabel: string;
  emptyLabel?: string;
  format?: (value: number) => ReactNode;
  /** Weight 600 on the value, for a value that differs from the previous one. */
  emphasis?: boolean;
  disabled?: boolean;
  /** Button fill: ground on white (default) or white on ground. */
  tone?: "ground" | "surface";
  className?: string;
}) {
  const empty = value == null;
  const canDown = !disabled && !empty && (value > min || (clearable && value === min));
  const canUp = !disabled && (empty || value < max);

  function down() {
    if (empty) return;
    if (value <= min) {
      if (clearable) onChange(null);
      return;
    }
    onChange(Math.max(min, value - step));
  }
  function up() {
    if (empty) return onChange(start ?? min);
    onChange(Math.min(max, value + step));
  }

  const round = cn(
    "flex size-11 flex-none items-center justify-center rounded-full disabled:text-chevron md:size-9",
    tone === "ground" ? "bg-ground" : "bg-card",
    FOCUS,
  );

  return (
    <div
      role="group"
      aria-label={label}
      aria-labelledby={labelledBy}
      className={cn("flex flex-none items-center gap-0.5 md:gap-1", className)}
    >
      <button type="button" onClick={down} disabled={!canDown} aria-label={decrementLabel} className={round}>
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
          <path d="M2 7h10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>
      <span
        aria-live="polite"
        className={cn(
          "min-w-11 px-1 text-center text-[17px] leading-[22px] tabular-nums",
          emphasis && "font-semibold",
          empty && "text-muted-foreground",
        )}
      >
        {empty ? emptyLabel : format ? format(value) : value}
      </span>
      <button type="button" onClick={up} disabled={!canUp} aria-label={incrementLabel} className={round}>
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
          <path d="M7 2v10M2 7h10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>
      {name ? <input type="hidden" name={name} value={value ?? ""} /> : null}
    </div>
  );
}
