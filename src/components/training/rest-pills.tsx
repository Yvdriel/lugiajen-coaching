import type { ReactNode } from "react";
import type { GroupHeader, RestPair } from "@/features/training/day-view";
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

/** First item of a workout list: format badges and the shared rest. */
export function WorkoutHeaderItem({ header, t, className }: { header: GroupHeader; t: T; className?: string }) {
  return (
    <li className={cn("flex flex-col gap-1 px-4 py-2.5", className)}>
      {header.badges.length > 0 ? (
        <span className="flex flex-wrap gap-1.5">
          {header.badges.map((b, i) => (
            <span
              key={b}
              className={cn(
                "rounded-md px-2 py-0.5 text-[12px] leading-4 font-semibold",
                i === 0 ? "bg-foreground text-background" : "bg-ground text-foreground",
              )}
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

/** Divider between two workout kata: "Wissel kata · 90 s". */
export function SwitchItem({ time, t }: { time: string; t: T }) {
  return (
    <li className="flex items-center px-4 py-1.5">
      <span className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-foreground px-2.5 py-0.5 text-[13px] leading-[18px] font-semibold">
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
    </li>
  );
}
