"use client";

import { type ReactNode, useState } from "react";
import type { TrainingAction } from "@/components/training/session-controls";
import { SessionSheet } from "@/components/training/session-sheet";
import {
  badges,
  day,
  diffSummary,
  markOf,
  num,
  type Reader,
  slotShort,
  slotWhen,
  statusWord,
  title,
} from "@/components/training/session-view";
import { ViewBar } from "@/components/training/view-bar";
import { EmptyLine, groupHeadingClass, List, Row } from "@/components/ui/grouped-list";
import { Mark } from "@/components/ui/marks";
import { Screen, ScreenMain } from "@/components/ui/screen";
import type { SessionWithVli } from "@/features/training/context";
import { fill, loggableFrom, sessionStatus, slotEnd, totalReps } from "@/features/training/day-view";
import type { MonthGroup } from "@/features/training/page-data";
import { useLocale, useMessages } from "@/i18n/client";
import { cn } from "@/lib/utils";

type Props = {
  header: ReactNode;
  views: ReactNode;
  planLine: string;
  upcoming: MonthGroup[];
  past: MonthGroup[];
  today: string;
  basePath: string;
  athleteId: string;
  reader: Reader;
  action?: TrainingAction;
};

/**
 * Every session across weeks (K6 / M6): upcoming, then past (newest first), by month.
 * The selected session fills the side sheet; on the phone a tap opens it as a sheet.
 */
export function AgendaList({ header, views, planLine, upcoming, past, today, basePath, athleteId, reader, action }: Props) {
  const t = useMessages().athlete.training;
  const x = t.screen;
  const all = [...upcoming, ...past].flatMap((g) => g.sessions);
  const [sel, setSel] = useState<string | null>(all[0]?.id ?? null);
  const [open, setOpen] = useState(false);
  const selected = all.find((s) => s.id === sel) ?? null;

  const count = (groups: MonthGroup[]) => groups.reduce((n, g) => n + g.sessions.length, 0);
  const logged = all.filter((s) => sessionStatus(s) === "logged").length;
  const skipped = all.filter((s) => sessionStatus(s) === "skipped").length;

  const pick = (id: string) => {
    setSel(id);
    setOpen(true);
  };

  const section = (heading: string, groups: MonthGroup[], empty: string | null) => (
    <div className="flex flex-col gap-3.5 md:gap-4">
      <h3 className="px-4 text-[17px] leading-[22px] font-semibold">{heading}</h3>
      {groups.length === 0 && empty ? <EmptyLine>{empty}</EmptyLine> : null}
      {groups.map((g) => (
        <MonthList key={g.month} group={g} selected={sel} today={today} onPick={pick} />
      ))}
    </div>
  );

  return (
    <Screen>
      <ScreenMain>
        {header}
        <ViewBar
          title={<h2 className="text-[17px] leading-[22px] font-semibold">{t.views.agenda}</h2>}
          views={views}
          line={
            <p className="text-muted-foreground">
              {planLine} {fill(x.agendaLine, { n: all.length, logged, skipped })}
            </p>
          }
        />
        {section(fill(x.upcoming, { n: count(upcoming) }), upcoming, t.agenda.empty)}
        {past.length > 0 ? section(fill(x.past, { n: count(past) }), past, null) : null}
      </ScreenMain>

      <SessionSheet
        session={selected}
        today={today}
        reader={reader}
        basePath={basePath}
        athleteId={athleteId}
        action={action}
        open={open}
        onOpenChange={setOpen}
      />
    </Screen>
  );
}

function MonthList({
  group,
  selected,
  today,
  onPick,
}: {
  group: MonthGroup;
  selected: string | null;
  today: string;
  onPick: (id: string) => void;
}) {
  const locale = useLocale();
  return (
    <section className="flex flex-col">
      <h4 className={cn(groupHeadingClass, "px-4 pb-1.5")}>
        {day(`${group.month}-01`, locale, { month: "long", year: "numeric" })}
      </h4>
      <List>
        {group.sessions.map((s) => (
          <AgendaRow key={s.id} session={s} selected={s.id === selected} today={today} onPick={() => onPick(s.id)} />
        ))}
      </List>
    </section>
  );
}

function AgendaRow({
  session: s,
  selected,
  today,
  onPick,
}: {
  session: SessionWithVli;
  selected: boolean;
  today: string;
  onPick: () => void;
}) {
  const t = useMessages().athlete.training;
  const locale = useLocale();
  const x = t.screen;
  const status = sessionStatus(s);
  const { planned, effective } = totalReps(s.blocks);
  const changed = status === "logged" && effective !== planned;
  const isToday = s.date === today;
  const start = loggableFrom(s.date);
  const end = slotEnd(s.date);
  const short = slotShort(start, locale, t);
  const when = slotWhen(s.date, today, locale, t);
  const meta = badges(s);
  const summary = changed ? diffSummary(s, t) : null;
  const sub =
    status === "logged" && !changed ? [meta, x.allAsPlanned].filter(Boolean).join(". ") : meta;
  const date =
    start === end
      ? day(s.date, locale, { day: "numeric", month: "short" })
      : fill(t.day.weekRange, {
          from: day(start, locale, { day: "numeric", ...(start.slice(0, 7) !== end.slice(0, 7) && { month: "short" }) }),
          to: day(end, locale, { day: "numeric", month: "short" }),
        });
  const inverted = selected && "md:text-primary-foreground";

  const value =
    status === "skipped" ? (
      <span className={cn("text-muted-foreground", inverted)}>{t.skipped}</span>
    ) : (
      <span className="flex flex-col items-end tabular-nums">
        <span className={cn("text-[17px] leading-[22px] md:text-[15px] md:leading-5", changed && "font-semibold")}>
          {status === "logged"
            ? changed
              ? fill(x.count, { done: effective, planned })
              : effective
            : fill(t.day.repsShort, { n: planned })}
        </span>
        <span className={cn("text-[13px] leading-[18px] text-muted-foreground", inverted)}>
          {status === "logged" ? x.repsUnit : fill(x.loadValue, { n: num(s.vli.load, locale) })}
        </span>
      </span>
    );

  return (
    <Row
      onClick={onPick}
      selected={selected}
      aria-label={fill(x.showInPanel, { when, title: title(s, t), status: statusWord(status, t) })}
      className="pl-2"
      leading={
        <span className="flex flex-none items-center gap-3.5">
          <span
            className={cn(
              "flex min-h-11 flex-none flex-col justify-center rounded-[10px] text-foreground max-md:size-11 max-md:items-center md:w-[116px] md:px-2.5 md:py-0.5",
              isToday ? "bg-card shadow-[inset_0_0_0_2px_var(--foreground)]" : "bg-ground",
              selected && "md:bg-card md:shadow-none",
            )}
          >
            <span className="font-semibold max-md:hidden">{isToday ? t.today : short.day}</span>
            <span className="text-[13px] leading-[18px] text-muted-foreground tabular-nums max-md:hidden">{date}</span>
            <Mark kind={markOf(s)} className="md:hidden" />
          </span>
          <Mark kind={markOf(s)} className={cn("max-md:hidden", selected && "text-primary-foreground")} />
        </span>
      }
      label={
        <>
          <span className="block text-[13px] leading-[18px] text-muted-foreground tabular-nums md:hidden">
            {isToday ? `${t.today}, ${short.day} ${date}` : start === end ? `${short.day} ${date}` : `${short.day}, ${date}`}
          </span>
          <span className={cn(isToday && "max-md:font-semibold")}>{title(s, t)}</span>
        </>
      }
      secondary={sub || undefined}
      trailing={value}
    >
      {summary || (changed && s.athleteNotes) ? (
        <span className="flex flex-col pt-1.5 max-md:pl-4 md:pl-[114px]">
          {summary ? <span className="font-semibold">{summary}</span> : null}
          {s.athleteNotes ? (
            <span className={cn("text-muted-foreground", inverted)}>“{s.athleteNotes}”</span>
          ) : null}
        </span>
      ) : null}
    </Row>
  );
}
