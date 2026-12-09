import { FOCUS } from "@/components/ui/focus";
import { cn } from "@/lib/utils";

/**
 * A 1 to 5 (or `min` to `max`) score as round 44px buttons in a row, pressed black.
 * Controlled; `name` adds a hidden input. With `clearable`, pressing the chosen score
 * again clears it. Use it inside a client component (react-hook-form: `Controller`).
 */
export function RatingPills({
  value,
  onChange,
  min = 1,
  max = 5,
  clearable,
  name,
  label,
  labelledBy,
  optionLabel,
  disabled,
  tone = "ground",
  className,
}: {
  value: number | null | undefined;
  onChange: (value: number | null) => void;
  min?: number;
  max?: number;
  clearable?: boolean;
  name?: string;
  label?: string;
  labelledBy?: string;
  /** Accessible name per option, for example `(n) => n + " van 5"`. */
  optionLabel?: (n: number) => string;
  disabled?: boolean;
  /** Unpressed fill: ground on white (default) or white on ground. */
  tone?: "ground" | "surface";
  className?: string;
}) {
  const options = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  return (
    <div
      role="group"
      aria-label={label}
      aria-labelledby={labelledBy}
      className={cn("flex flex-wrap gap-2", className)}
    >
      {options.map((n) => {
        const pressed = n === value;
        return (
          <button
            key={n}
            type="button"
            aria-pressed={pressed}
            aria-label={optionLabel?.(n)}
            disabled={disabled}
            onClick={() => onChange(pressed && clearable ? null : n)}
            className={cn(
              "flex size-11 flex-none items-center justify-center rounded-full text-[17px] leading-[22px] tabular-nums disabled:opacity-50",
              pressed
                ? "bg-primary font-semibold text-primary-foreground"
                : tone === "ground"
                  ? "bg-ground"
                  : "bg-card",
              FOCUS,
            )}
          >
            {n}
          </button>
        );
      })}
      {name ? <input type="hidden" name={name} value={value ?? ""} /> : null}
    </div>
  );
}

/** Read-only score: filled ink dots out of `max`, then the number. `label` is read instead ("4 van 5"). */
export function RatingDots({
  value,
  max = 5,
  label,
  className,
}: {
  value: number;
  max?: number;
  label: string;
  className?: string;
}) {
  return (
    <span role="img" aria-label={label} className={cn("flex flex-none items-center gap-2.5", className)}>
      <span className="flex items-center gap-1">
        {Array.from({ length: max }, (_, i) => (
          <span
            key={i}
            className={cn("size-2 rounded-full", i < value ? "bg-foreground" : "bg-hairline")}
          />
        ))}
      </span>
      <span className="min-w-3 text-right font-semibold tabular-nums">{value}</span>
    </span>
  );
}

/** Score bar (72 by 6, ink on hairline) with the number after it; 0 to `max`. */
export function Meter({
  value,
  max = 100,
  className,
}: {
  value: number;
  max?: number;
  className?: string;
}) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <span className={cn("flex flex-none items-center gap-2.5", className)}>
      <span aria-hidden className="flex h-1.5 w-[72px] rounded-full bg-hairline">
        <span className="rounded-full bg-foreground" style={{ width: `${pct}%` }} />
      </span>
      <span className="min-w-6 text-right font-semibold tabular-nums">{value}</span>
    </span>
  );
}
