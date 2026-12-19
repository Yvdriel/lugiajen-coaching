import Link from "next/link";
import type { CSSProperties } from "react";
import { FOCUS } from "@/components/ui/focus";
import { Group, groupClass } from "@/components/ui/grouped-list";
import { Chevron, Mark } from "@/components/ui/marks";
import {
  dayMark,
  fill,
  loggableFrom,
  sessionStatus,
  totalReps,
  weekSlots,
} from "@/features/training/day-view";
import type { TrainingSummary } from "@/features/training/page-data";
import { addDays } from "@/features/training/vli";
import { formatDate } from "@/i18n/format";
import { getLocale, getMessages } from "@/i18n/server";
import type { SessionRow } from "@/lib/queries/training";
import { cn } from "@/lib/utils";

/**
 * Athlete-tab entry point: this week's numbers, next session, link to the training
 * area. With `sessions` (this week's, coach profile) it also draws the week strip:
 * Monday to Friday and one Saturday and Sunday slot, each with its mark and reps.
 */
export async function TrainingSummaryCard({
  summary,
  href,
  sessions,
  today,
  prefetch,
  className,
}: {
  summary: TrainingSummary;
  href: string;
  sessions?: SessionRow[];
  today?: string;
  /** `false` on the rate-limited portal. */
  prefetch?: boolean;
  className?: string;
}) {
  const nl = await getMessages();
  const locale = await getLocale();
  const t = nl.athlete.training;
  const p = nl.athlete.profile.week;
  const w = summary.week;
  const date = (iso: string, options: Intl.DateTimeFormatOptions) =>
    formatDate(iso, locale, { ...options, timeZone: "UTC" });
  const num = (n: number) =>
    n.toLocaleString(locale === "nl" ? "nl-NL" : "en-GB", { maximumFractionDigits: 1 });

  const end = addDays(w.weekStart, 6);
  const sameMonth = w.weekStart.slice(0, 7) === end.slice(0, 7);
  const range = fill(t.day.weekRange, {
    from: date(w.weekStart, sameMonth ? { day: "numeric" } : { day: "numeric", month: "long" }),
    to: date(end, { day: "numeric", month: "long" }),
  });

  // Same counting as `weekTotals` (week view, dashboard): logged means the athlete
  // logged it, and a skipped training still counts toward what was planned.
  const total = w.sessionsDone + w.sessionsPlanned + w.sessionsSkipped;
  const loggedCount = sessions
    ? sessions.filter((s) => sessionStatus(s) === "logged").length
    : w.sessionsDone;
  const logged = fill(p.logged, { done: loggedCount, total });

  let reps: string | null = null;
  if (sessions && sessions.length > 0) {
    let planned = 0;
    let done = 0;
    for (const s of sessions) {
      const r = totalReps(s.blocks);
      planned += r.planned;
      if (sessionStatus(s) === "logged") done += r.effective;
    }
    if (planned > 0) reps = fill(p.reps, { done, planned });
  }

  const target = (value: number, goal: number | undefined) =>
    goal == null ? num(value) : fill(p.ofTarget, { value: num(value), target: num(goal) });
  const numbers = [
    `${t.load} ${target(w.total.load, w.target?.targetLoad)}`,
    w.total.intensity != null
      ? `${t.intensity.toLocaleLowerCase(locale)} ${target(w.total.intensity, w.target?.targetIntensity)}`
      : null,
  ]
    .filter(Boolean)
    .join(", ");
  const next = summary.next
    ? [date(summary.next.date, { weekday: "long", day: "numeric", month: "long" }), summary.next.kata]
        .filter(Boolean)
        .join(", ")
    : null;

  return (
    <Group heading={fill(p.heading, { range })} className={className}>
      <Link
        href={href}
        prefetch={prefetch}
        className={groupClass(
          "surface",
          cn(
            "flex-row items-center gap-3 py-3 pr-3 pl-4 md:py-3.5",
            FOCUS,
            "focus-visible:outline-offset-2",
          ),
        )}
      >
        <span className="flex min-w-0 flex-1 flex-col gap-2.5">
          <span className="flex flex-col tabular-nums md:block">
            {reps ? (
              <>
                <strong className="text-[17px] leading-[22px] font-semibold md:text-[15px] md:leading-5">
                  {reps}
                </strong>
                <span className="text-[13px] leading-[18px] text-muted-foreground md:text-[15px] md:leading-5 md:text-foreground">
                  <span className="max-md:hidden">, </span>
                  {logged}
                </span>
              </>
            ) : (
              <strong className="text-[17px] leading-[22px] font-semibold md:text-[15px] md:leading-5">
                {logged}
              </strong>
            )}
          </span>
          {sessions ? (
            <WeekStrip
              weekStart={w.weekStart}
              sessions={sessions}
              today={today}
              date={date}
              labels={{ rest: p.rest, ofTarget: p.ofTarget, today: t.day.mark.today, mark: t.day.mark, weekRange: t.day.weekRange, dayRange: t.day.dayRange }}
            />
          ) : null}
          <span className="flex flex-col text-[13px] leading-[18px] text-muted-foreground tabular-nums">
            <span>{numbers}</span>
            <span>
              {next ? `${t.nextSession}: ${next}` : t.noNextSession}
            </span>
          </span>
        </span>
        <Chevron />
      </Link>
    </Group>
  );
}

type StripLabels = {
  rest: string;
  ofTarget: string;
  today: string;
  mark: Record<"none" | "dot" | "tick" | "dash", string>;
  weekRange: string;
  dayRange: string;
};

/**
 * The week strip. Phone: seven columns, the Saturday and Sunday slot spans two,
 * each cell weekday, day number and mark. From `md`: six slots, rest days narrow,
 * each cell weekday and date with the mark, and the reps under it.
 */
function WeekStrip({
  weekStart,
  sessions,
  today,
  date,
  labels,
}: {
  weekStart: string;
  sessions: SessionRow[];
  today?: string;
  date: (iso: string, options: Intl.DateTimeFormatOptions) => string;
  labels: StripLabels;
}) {
  const slots = weekSlots(
    weekStart,
    [...sessions].sort((a, b) => a.date.localeCompare(b.date)),
  );
  const todaySlot = today ? loggableFrom(today) : null;
  const cols = slots
    .map((s) => (s.sessions.length === 0 && s.start === s.end ? "44px" : "minmax(0,1fr)"))
    .join(" ");

  return (
    <span
      className="grid grid-cols-7 gap-1 md:grid-cols-(--strip-cols) md:gap-1.5"
      style={{ "--strip-cols": cols } as CSSProperties}
    >
      {slots.map((slot) => {
        const span = slot.start !== slot.end;
        const mark = dayMark(slot.sessions);
        const rest = mark === "none";
        const isToday = slot.start === todaySlot;
        const weekday = span
          ? fill(labels.weekRange, {
              from: date(slot.start, { weekday: "short" }),
              to: date(slot.end, { weekday: "short" }),
            })
          : date(slot.start, { weekday: "short" });
        const dayNo = span
          ? fill(labels.dayRange, {
              from: date(slot.start, { day: "numeric" }),
              to: date(slot.end, { day: "numeric" }),
            })
          : date(slot.start, { day: "numeric" });

        let planned = 0;
        let done = 0;
        let loggedAny = false;
        for (const s of slot.sessions) {
          if (s.skippedAt != null) continue;
          const r = totalReps(s.blocks);
          planned += r.planned;
          if (s.loggedAt != null) {
            done += r.effective;
            loggedAny = true;
          }
        }
        const changed = mark === "tick" && loggedAny && done !== planned;
        const reps = changed
          ? fill(labels.ofTarget, { value: done, target: planned })
          : mark === "tick" && loggedAny
            ? String(done)
            : mark === "dot" && planned > 0
              ? String(planned)
              : null;
        const markLabel = isToday ? `${labels.today}, ${labels.mark[mark]}` : labels.mark[mark];

        return (
          <span
            key={slot.start}
            className={cn(
              "flex min-h-[52px] min-w-0 flex-col rounded-xl max-md:items-center max-md:justify-center max-md:gap-px md:min-h-14 md:gap-0.5 md:px-2 md:py-2",
              span && "max-md:col-span-2",
              isToday
                ? "bg-card ring-2 ring-foreground ring-inset"
                : rest
                  ? "text-muted-foreground"
                  : "bg-ground",
              rest && "md:items-center md:px-0",
            )}
          >
            <span className="text-[13px] leading-4 md:hidden">{weekday}</span>
            <span className="text-[17px] leading-5 font-semibold tabular-nums md:hidden">{dayNo}</span>
            <span className="flex h-3 items-center md:hidden">
              {rest ? null : <Mark kind={mark} label={markLabel} />}
            </span>

            {/* From md: the label on its own line (the Saturday and Sunday slot needs the
                width), then the reps with the mark at the right. */}
            <span
              className={cn(
                "truncate text-[13px] leading-[18px] max-md:hidden",
                !isToday && "text-muted-foreground",
              )}
            >
              {rest || span ? weekday : `${weekday} ${dayNo}`}
            </span>
            <span
              className={cn(
                "flex items-center justify-between gap-1 text-[13px] leading-[18px] tabular-nums max-md:hidden",
                rest && "justify-center",
                mark === "dot" && "text-muted-foreground",
              )}
            >
              {rest ? (
                labels.rest
              ) : (
                <>
                  <span className="min-w-0 truncate">
                    {changed ? (
                      <>
                        <strong className="font-semibold">{done}</strong>
                        <span className="text-muted-foreground">/{planned}</span>
                      </>
                    ) : (
                      reps
                    )}
                  </span>
                  <Mark kind={mark} label={markLabel} />
                </>
              )}
            </span>
          </span>
        );
      })}
    </span>
  );
}
