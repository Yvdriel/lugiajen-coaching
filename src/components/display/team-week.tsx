import Link from "next/link";
import {
  badges,
  columnLabel,
  day,
  diffSummary,
  markOf,
  slotLong,
  slotShort,
  slotWhen,
  statusWord,
  title,
  weekRange,
  weekTotals,
} from "@/components/training/session-view";
import { FOCUS } from "@/components/ui/focus";
import { EmptyLine, Group, List, Row } from "@/components/ui/grouped-list";
import { Chevron, DoneBadge, Mark } from "@/components/ui/marks";
import type { SessionWithVli } from "@/features/training/context";
import {
  dayMark,
  fill,
  loggableFrom,
  sessionStatus,
  totalReps,
  weekSlots,
} from "@/features/training/day-view";
import { buildWeekGrid } from "@/features/training/week-view";
import { getLocale, getMessages } from "@/i18n/server";
import type { AthleteWeek, TeamWeek } from "@/lib/queries/dashboard-training";
import { cn } from "@/lib/utils";
import type { Locale, Messages } from "@/messages";

// Vandaag's training groups (K1 / M1): what was logged, the week per athlete, who trains today.

type T = Messages["athlete"]["training"];
type Item = { athlete: AthleteWeek; session: SessionWithVli };

const sessionHref = (s: SessionWithVli) =>
  `/athletes/${s.athleteId}/training/${s.id}`;

/** Logged sessions of the week, oldest first. */
export function loggedThisWeek(week: TeamWeek): Item[] {
  return week.athletes
    .flatMap((athlete) =>
      athlete.sessions.map((session) => ({ athlete, session })),
    )
    .filter((x) => sessionStatus(x.session) === "logged")
    .sort((a, b) => a.session.date.localeCompare(b.session.date));
}

/**
 * Sessions in today's slot that are not skipped and were not logged on an earlier
 * day (Saturday and Sunday are one slot, the athlete picks the day).
 */
export function trainingToday(week: TeamWeek): Item[] {
  const slot = loggableFrom(week.today);
  return week.athletes.flatMap((athlete) =>
    athlete.sessions
      .filter(
        (s) =>
          loggableFrom(s.date) === slot &&
          s.skippedAt == null &&
          (s.loggedAt == null ||
            new Date(s.loggedAt).toISOString().slice(0, 10) >= week.today),
      )
      .map((session) => ({ athlete, session })),
  );
}

/** The header line: who trains today, and how many trainings were logged (and how many differently). */
export function weekSentence(
  week: TeamWeek,
  nl: Messages,
  locale: Locale,
): string | null {
  const d = nl.dashboard;
  const t = nl.athlete.training;
  const today = [
    ...new Set(trainingToday(week).map((x) => x.athlete.firstName)),
  ];
  const logged = loggedThisWeek(week);
  const parts: string[] = [];
  if (today.length > 0) {
    const names = new Intl.ListFormat(locale, { type: "conjunction" }).format(
      today,
    );
    parts.push(
      fill(today.length === 1 ? d.trainsToday : d.trainToday, { names }),
    );
  }
  if (logged.length > 0) {
    const different = logged.filter(
      (x) => diffSummary(x.session, t) != null,
    ).length;
    parts.push(
      `${logged.length === 1 ? d.oneLogged : fill(d.manyLogged, { n: logged.length })}${
        different > 0 ? fill(d.different, { n: different }) : ""
      }.`,
    );
  }
  return parts.length > 0 ? parts.join(" ") : null;
}

/** The session title as a badge line ("Met coach, Workout"), or null. */
function badgeLine(s: SessionWithVli): string | null {
  return badges(s);
}

/** Reps under a week cell: "59 van 67" or "47" once logged, "60 herh." before, or the status. */
function cellReps(s: SessionWithVli, t: T): string {
  const status = sessionStatus(s);
  if (status === "skipped") return t.skipped;
  const { planned, effective } = totalReps(s.blocks);
  if (status === "logged") {
    if (planned === 0) return t.day.logged;
    return effective === planned
      ? String(effective)
      : fill(t.screen.count, { done: effective, planned });
  }
  if (planned > 0) return fill(t.day.repsShort, { n: planned });
  return (
    t.screen.statusOpen.charAt(0).toLocaleUpperCase() +
    t.screen.statusOpen.slice(1)
  );
}

export async function LoggedThisWeekGroup({
  week,
  className,
}: {
  week: TeamWeek;
  className?: string;
}) {
  const [nl, locale] = await Promise.all([getMessages(), getLocale()]);
  const t = nl.athlete.training;
  const items = loggedThisWeek(week);
  return (
    <Group heading={nl.dashboard.loggedThisWeek} className={className}>
      {items.length === 0 ? (
        <EmptyLine>{nl.dashboard.noneLogged}</EmptyLine>
      ) : (
        <List>
          {items.map(({ athlete, session: s }) => {
            const { planned, effective } = totalReps(s.blocks);
            const diff = diffSummary(s, t);
            const changed = planned > 0 && effective !== planned;
            const secondary = [title(s, t), badgeLine(s)]
              .filter(Boolean)
              .join(", ");
            return (
              <Row
                key={s.id}
                href={sessionHref(s)}
                leading={<DoneBadge label={t.day.logged} />}
                label={
                  <>
                    <strong className="font-semibold">
                      {athlete.firstName}
                    </strong>
                    ,{" "}
                    {day(s.date, locale, {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                    })}
                  </>
                }
                secondary={
                  diff || s.athleteNotes
                    ? secondary
                    : `${secondary}. ${t.screen.allAsPlanned}`
                }
                value={
                  planned > 0 ? (
                    <span className="flex flex-col items-end">
                      <span
                        className={cn(
                          "text-[17px] leading-[22px] md:text-[15px] md:leading-5",
                          changed && "font-semibold",
                        )}
                      >
                        {changed
                          ? fill(t.screen.count, { done: effective, planned })
                          : effective}
                      </span>
                      <span className="text-[13px] leading-[18px] text-muted-foreground">
                        {t.screen.repsUnit}
                      </span>
                    </span>
                  ) : undefined
                }
              >
                {diff || s.athleteNotes ? (
                  <span className="flex flex-col text-[15px] leading-5">
                    {diff ? (
                      <span className="font-semibold">{diff}</span>
                    ) : null}
                    {s.athleteNotes ? (
                      <span className="text-muted-foreground">
                        “{s.athleteNotes}”
                      </span>
                    ) : null}
                  </span>
                ) : null}
              </Row>
            );
          })}
        </List>
      )}
    </Group>
  );
}

export async function ThisWeekGroup({
  week,
  className,
}: {
  week: TeamWeek;
  className?: string;
}) {
  const [nl, locale] = await Promise.all([getMessages(), getLocale()]);
  const t = nl.athlete.training;
  const d = nl.dashboard;
  const planned = week.athletes.filter((a) => a.hasPlan);
  const without = week.athletes.length - planned.length;
  const withoutLine =
    without === 1 ? d.oneNoPlan : fill(d.manyNoPlan, { n: without });
  return (
    <Group
      heading={fill(d.thisWeek, {
        range: weekRange(week.weekStart, locale, t),
      })}
      className={className}
    >
      {week.athletes.length === 0 ? (
        <EmptyLine>{d.noAthletes}</EmptyLine>
      ) : (
        <div className="@container">
          {/* Wide: one list, every athlete on the same six columns (ma, di, wo, do, vr, za t/m zo). */}
          <List className="@max-[759px]:hidden">
            {planned.map((a) => (
              <AthleteWeekSheet
                key={a.id}
                athlete={a}
                week={week}
                nl={nl}
                locale={locale}
              />
            ))}
            {without > 0 ? (
              <li className="min-h-11 px-4 py-3 text-[15px] leading-5 text-muted-foreground">
                {withoutLine}
              </li>
            ) : null}
          </List>

          {/* Narrow (the phone, and tablets with the sidebar): one white group per athlete,
              so it is clear where an athlete ends. */}
          <div className="flex flex-col gap-2 @min-[760px]:hidden">
            {planned.map((a) => (
              <AthleteWeekStrip
                key={a.id}
                athlete={a}
                week={week}
                nl={nl}
                locale={locale}
              />
            ))}
            {without > 0 ? (
              <EmptyLine className="pt-1.5">{withoutLine}</EmptyLine>
            ) : null}
          </div>
        </div>
      )}
    </Group>
  );
}

type AthleteWeekProps = {
  athlete: AthleteWeek;
  week: TeamWeek;
  nl: Messages;
  locale: Locale;
};

/** "25 van 75 herhalingen, 1 van 4 trainingen gelogd". */
function weekSummary(a: AthleteWeek, week: TeamWeek, nl: Messages): string {
  const p = nl.athlete.profile.week;
  const totals = weekTotals(buildWeekGrid(a.sessions, week.weekStart));
  return [
    totals.total > 0
      ? fill(p.reps, { done: totals.logged, planned: totals.total })
      : null,
    fill(p.logged, { done: totals.count, total: totals.sessions }),
  ]
    .filter(Boolean)
    .join(", ");
}

function sessionAria(
  s: SessionWithVli,
  week: TeamWeek,
  locale: Locale,
  t: T,
): string {
  return fill(t.screen.dayAria, {
    when: slotWhen(s.date, week.today, locale, t),
    title: title(s, t),
    status: statusWord(sessionStatus(s), t),
  });
}

/**
 * Wide: name and totals over six equal slot columns. A slot's sessions stack in
 * its column; a rest day keeps its column. Labels wrap, never cut. Shown from a
 * 760px wide group (a column of about 115px holds "Overgeslagen" and its mark).
 */
function AthleteWeekSheet({ athlete: a, week, nl, locale }: AthleteWeekProps) {
  const t = nl.athlete.training;
  const x = t.screen;
  const todaySlot = loggableFrom(week.today);
  const slots = weekSlots(week.weekStart, a.sessions);

  return (
    <li className="flex flex-col gap-2.5 px-4 pt-3.5 pb-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <Link
          href={`/athletes/${a.id}`}
          className={cn(
            "font-semibold underline-offset-2 hover:underline",
            FOCUS,
          )}
        >
          {a.firstName} {a.lastName}
        </Link>
        <span className="text-[13px] leading-[18px] text-muted-foreground tabular-nums">
          {weekSummary(a, week, nl)}
        </span>
      </div>
      <div className="grid grid-cols-6 gap-1.5">
        {slots.map((sl) => {
          const isToday = sl.start === todaySlot;
          const label = columnLabel(sl.start, locale, t);
          return (
            <div key={sl.start} className="flex min-w-0 flex-col gap-1">
              <span
                aria-hidden
                className={cn(
                  "px-3 text-[13px] leading-[18px]",
                  isToday ? "font-semibold" : "text-muted-foreground",
                )}
              >
                {isToday ? `${label}, ${t.day.mark.today}` : label}
              </span>
              {sl.sessions.length === 0 ? (
                <span
                  className={cn(
                    "flex min-h-16 items-center rounded-xl px-3 py-2 text-[13px] leading-[18px] text-muted-foreground",
                    isToday && "ring-2 ring-foreground ring-inset",
                  )}
                >
                  <span className="sr-only">
                    {fill(x.restAria, { when: slotLong(sl.start, locale, t) })}
                  </span>
                  <span aria-hidden>{x.rest}</span>
                </span>
              ) : (
                sl.sessions.map((s) => (
                  <Link
                    key={s.id}
                    href={sessionHref(s)}
                    aria-label={sessionAria(s, week, locale, t)}
                    className={cn(
                      "flex min-h-16 min-w-0 flex-col justify-between gap-0.5 rounded-xl px-3 py-2",
                      isToday
                        ? "bg-card ring-2 ring-foreground ring-inset"
                        : "bg-ground",
                      FOCUS,
                    )}
                  >
                    <span className="font-semibold break-words hyphens-auto">
                      {title(s, t)}
                    </span>
                    <span className="flex items-center justify-between gap-1.5 text-[13px] leading-[18px] text-muted-foreground tabular-nums">
                      <span className="min-w-0 break-words">
                        {cellReps(s, t)}
                      </span>
                      <Mark kind={markOf(s)} />
                    </span>
                  </Link>
                ))
              )}
            </div>
          );
        })}
      </div>
    </li>
  );
}

/** Narrow: the athlete as a row, the six slots as a strip, and what is still planned. */
function AthleteWeekStrip({ athlete: a, week, nl, locale }: AthleteWeekProps) {
  const t = nl.athlete.training;
  const x = t.screen;
  const todaySlot = loggableFrom(week.today);
  const slots = weekSlots(week.weekStart, a.sessions);
  const ahead = a.sessions.filter(
    (s) => sessionStatus(s) === "open" && loggableFrom(s.date) > todaySlot,
  );

  return (
    <List label={`${a.firstName} ${a.lastName}`}>
      <li className="flex flex-col">
        <Link
          href={`/athletes/${a.id}`}
          className={cn(
            "flex min-h-[52px] items-center gap-3 pt-2 pr-3 pb-1.5 pl-4",
            FOCUS,
            "focus-visible:-outline-offset-2",
          )}
        >
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[17px] leading-[22px] font-semibold md:text-[15px] md:leading-5">
              {a.firstName} {a.lastName}
            </span>
            <span className="text-[13px] leading-[18px] text-muted-foreground tabular-nums">
              {weekSummary(a, week, nl)}
            </span>
          </span>
          <Chevron />
        </Link>
        <div className="grid grid-cols-7 gap-1 px-3 pt-1 pb-3">
          {slots.map((sl) => {
            const span = sl.start !== sl.end;
            const short = slotShort(sl.start, locale, t);
            const mark = dayMark(sl.sessions);
            const first = sl.sessions[0];
            const isToday = sl.start === todaySlot;
            const body = (
              <>
                <span className="text-[13px] leading-4">{short.day}</span>
                <span className="text-[17px] leading-5 font-semibold tabular-nums">
                  {short.n}
                </span>
                {mark === "none" ? (
                  <span className="h-2.5" />
                ) : (
                  <Mark kind={mark} className="size-2.5" />
                )}
              </>
            );
            const cls = cn(
              "flex h-[52px] flex-col items-center justify-center gap-px rounded-xl",
              span && "col-span-2",
            );
            return first ? (
              <Link
                key={sl.start}
                href={sessionHref(first)}
                aria-label={sessionAria(first, week, locale, t)}
                className={cn(
                  cls,
                  isToday
                    ? "bg-card ring-2 ring-foreground ring-inset"
                    : "bg-ground",
                  FOCUS,
                )}
              >
                {body}
              </Link>
            ) : (
              <span
                key={sl.start}
                className={cn(
                  cls,
                  "text-muted-foreground",
                  isToday && "ring-2 ring-foreground ring-inset",
                )}
              >
                <span className="sr-only">
                  {fill(x.restAria, { when: slotLong(sl.start, locale, t) })}
                </span>
                <span aria-hidden className="contents">
                  {body}
                </span>
              </span>
            );
          })}
        </div>
      </li>
      {ahead.map((s) => {
        const reps = totalReps(s.blocks).planned;
        return (
          <li key={s.id}>
            <Link
              href={sessionHref(s)}
              className={cn(
                "flex min-h-[52px] items-center gap-3 py-1.5 pr-3 pl-4",
                FOCUS,
                "focus-visible:-outline-offset-2",
              )}
            >
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[17px] leading-[22px] md:text-[15px] md:leading-5">
                  {title(s, t)}
                </span>
                <span className="text-[13px] leading-[18px] text-muted-foreground">
                  {[
                    fill(nl.dashboard.stillPlanned, {
                      when: columnLabel(loggableFrom(s.date), locale, t),
                    }),
                    badgeLine(s),
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </span>
              </span>
              {reps > 0 ? (
                <span className="flex-none text-muted-foreground tabular-nums">
                  {fill(t.day.repsShort, { n: reps })}
                </span>
              ) : null}
              <Chevron />
            </Link>
          </li>
        );
      })}
    </List>
  );
}

export async function TrainingTodayGroup({
  week,
  className,
}: {
  week: TeamWeek;
  className?: string;
}) {
  const nl = await getMessages();
  const t = nl.athlete.training;
  const items = trainingToday(week);
  if (items.length === 0) return null;
  return (
    <Group heading={nl.dashboard.trainingToday} className={className}>
      <List>
        {items.map(({ athlete, session: s }) => {
          const reps = totalReps(s.blocks).planned;
          const logged = sessionStatus(s) === "logged";
          return (
            <Row
              key={s.id}
              href={sessionHref(s)}
              leading={logged ? <DoneBadge label={t.day.logged} /> : undefined}
              label={<span className="font-semibold">{athlete.firstName}</span>}
              secondary={[title(s, t), badgeLine(s)].filter(Boolean).join(", ")}
              value={reps > 0 ? fill(t.day.repsShort, { n: reps }) : undefined}
              valueTone="muted"
            />
          );
        })}
      </List>
    </Group>
  );
}
