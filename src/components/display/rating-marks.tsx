import { RatingDots } from "@/components/ui/rating";

/**
 * A 1-N rating as ink dots out of `max` with the number after them (monochrome:
 * no colour carries meaning). Hook-free so it renders on both server and client.
 * Returns null for an unset value. `label` is read instead of the dots ("4 van 5").
 */
export function RatingMarks({
  value,
  max = 5,
  label,
  className,
}: {
  value: number | null | undefined;
  max?: number;
  label?: string;
  className?: string;
}) {
  if (value == null) return null;
  const filled = Math.max(0, Math.min(max, Math.round(value)));
  return (
    <RatingDots
      value={filled}
      max={max}
      label={label ?? `${filled}/${max}`}
      className={className}
    />
  );
}
