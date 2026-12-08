import type { DayRow } from "@/features/training/day-view";
import { cn } from "@/lib/utils";

/**
 * One block in a week-sheet card (K3): the name, at most two lines and only broken
 * between words, and the value (with the plan beside it when it changed). The detail
 * lines (splits, rest, notes) are in the side sheet on screen and only print here,
 * so the paper sheet keeps the full notation. In a narrow column the value wraps
 * under the name instead of squeezing it. `inverted` is the selected (black) card.
 */
export function BlockLine({ row, muted, inverted }: { row: DayRow; muted?: boolean; inverted?: boolean }) {
  const quiet = inverted
    ? "text-primary-foreground/70 print:text-muted-foreground"
    : "text-muted-foreground";
  return (
    <span className={cn("flex flex-wrap items-start justify-between gap-x-1", muted && quiet)}>
      <span className="flex max-w-full flex-[1_1_4.5rem] flex-col">
        <span className="line-clamp-2 print:line-clamp-none">
          <Words text={row.name} />
        </span>
        {row.lines.map((line, i) => (
          <span
            key={`${i}-${line}`}
            className="hidden text-[13px] leading-[18px] text-muted-foreground print:block"
          >
            {line}
          </span>
        ))}
      </span>
      {row.value ? (
        <span className="ml-auto flex max-w-full flex-none flex-wrap items-baseline justify-end gap-x-1.5 tabular-nums">
          <span className={cn(row.changed && "font-semibold")}>{row.value}</span>
          {row.planNote ? (
            <span className={cn("text-[13px] leading-[18px]", quiet)}>{row.planNote}</span>
          ) : null}
        </span>
      ) : null}
    </span>
  );
}

/**
 * A name that wraps only between words: "Warming-up" never splits at its hyphen. A word
 * wider than the column is clipped by the clamp rather than broken.
 */
function Words({ text }: { text: string }) {
  const words = text.split(" ");
  return words.map((w, i) => (
    <span key={`${i}-${w}`}>
      {w.includes("-") ? <span className="whitespace-nowrap">{w}</span> : w}
      {i < words.length - 1 ? " " : null}
    </span>
  ));
}
