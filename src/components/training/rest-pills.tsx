import type { ReactNode } from "react";
import type { DayRow, EmomMinutes, GroupHeader, RestPair } from "@/features/training/day-view";
import { fill } from "@/features/training/day-view";
import { cn } from "@/lib/utils";
import type { Messages } from "@/messages";

type T = Messages["athlete"]["training"];

// Rest as two icon pills in a fixed order: between reps (pause), between sets
// (dotted pause). No rest is a dashed "–". Same look on every block, both apps.

function RepIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden className="flex-none">
      <path d="M4 2.5v7M8 2.5v7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function SetIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden className="flex-none">
      <path d="M2 6h2M8 6h2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="1 2" />
      <path d="M5 3v6M7 3v6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function Pill({ label, value, none, icon }: { label: string; value: string | null; none: string; icon: ReactNode }) {
  return (
    <span
      title={label}
      aria-label={`${label}: ${value ?? none}`}
      className={cn(
        "inline-flex items-center gap-[5px] rounded-full px-[9px] py-0.5 text-[13px] leading-[18px]",
        value
          ? "bg-ground text-foreground"
          : "text-muted-foreground outline-1 -outline-offset-1 outline-hairline outline-dashed",
      )}
    >
      {icon}
      <span aria-hidden>{value ?? "–"}</span>
    </span>
  );
}

export function RestPills({ rest, t, className }: { rest: RestPair; t: T; className?: string }) {
  return (
    <span className={cn("flex flex-wrap gap-1.5 pt-1", className)}>
      <Pill label={t.day.restRep} value={rest.rep} none={t.day.noRest} icon={<RepIcon />} />
      <Pill label={t.day.restSet} value={rest.set} none={t.day.noRest} icon={<SetIcon />} />
    </span>
  );
}

const BADGE = "inline-flex items-center rounded-md px-2 py-0.5 text-[12px] leading-4 font-semibold tracking-[.02em]";

/** Block type above the kata name: "Review", "Techniek". */
export function TypeBadge({ label }: { label: string }) {
  return <span className={cn(BADGE, "self-start bg-ground text-foreground")}>{label}</span>;
}

/** First item of a workout list: format badges and the shared rest. */
export function WorkoutHeaderItem({ header, t, className }: { header: GroupHeader; t: T; className?: string }) {
  return (
    <li className={cn("flex flex-col gap-1.5 border-b border-hairline px-4 py-3", className)}>
      {header.badges.length > 0 ? (
        <span className="flex flex-wrap gap-1.5">
          {header.badges.map((b, i) => (
            <span
              key={b}
              className={cn(BADGE, i === 0 ? "bg-foreground text-background" : "bg-ground text-foreground")}
            >
              {b}
            </span>
          ))}
        </span>
      ) : null}
      {header.rest ? <RestPills rest={header.rest} t={t} className="pt-0" /> : null}
    </li>
  );
}

/** Divider between two workout kata: "Wissel kata · 90 s", then a hairline. */
export function SwitchItem({ time, t }: { time: string; t: T }) {
  return (
    <li className="flex items-center gap-2 px-4">
      <span className="inline-flex flex-none items-center gap-1.5 rounded-full border-[1.5px] border-foreground px-[9px] py-0.5 text-[12px] leading-4 font-semibold">
        <svg width="14" height="12" viewBox="0 0 14 12" aria-hidden className="flex-none">
          <path
            d="M1.5 4h10l-2.5-2.5M12.5 8h-10l2.5 2.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {fill(t.day.switchKata, { t: time })}
      </span>
      <span aria-hidden className="flex-1 border-t border-hairline" />
    </li>
  );
}

/** EMOM: one bar per minute, dark for the kata, grey for the rest of the minute. */
export function EmomBars({ emom }: { emom: EmomMinutes }) {
  return (
    <span className="flex flex-col gap-1.5 pt-1.5">
      <span
        aria-hidden
        className="grid gap-[3px]"
        style={{ gridTemplateColumns: `repeat(${emom.minutes}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: emom.minutes }, (_, i) => (
          <span key={i} className="flex h-[22px] overflow-hidden rounded-[5px] bg-hairline">
            <span className="bg-foreground" style={{ width: `${(emom.workSec / 60) * 100}%` }} />
          </span>
        ))}
      </span>
      <span>{emom.caption}</span>
    </span>
  );
}

/** Between two session parts: dark "Overgang 2 min" pill and a grey bar. */
export function TransitionDivider({ label, className }: { label: string; className?: string }) {
  return (
    <div className={cn("flex items-center gap-2.5 px-1 py-3.5", className)}>
      <span className="inline-flex flex-none items-center gap-1.5 rounded-full bg-foreground px-3 py-1 text-[13px] font-semibold text-background">
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden className="flex-none">
          <path
            d="M2 6h8M7 3l3 3-3 3"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {label}
      </span>
      <span aria-hidden className="h-1 flex-1 rounded-sm bg-hairline" />
    </div>
  );
}

/** Row label in grouped lists: type badge above the name. */
export function RowLabel({ row }: { row: DayRow }) {
  return row.badge ? (
    <span className="flex flex-col gap-1">
      <TypeBadge label={row.badge} />
      <span>{row.name}</span>
    </span>
  ) : (
    row.name
  );
}

/** Row secondary in grouped lists: lines, EMOM minutes, rest pills. */
export function RowSecondary({ row, t }: { row: DayRow; t: T }) {
  if (row.lines.length === 0 && !row.rest && !row.emom) return null;
  return (
    <>
      {row.lines.map((line, i) => (
        <span key={`${i}-${line}`} className="block">
          {line}
        </span>
      ))}
      {row.emom ? <EmomBars emom={row.emom} /> : null}
      {row.rest ? <RestPills rest={row.rest} t={t} /> : null}
    </>
  );
}
