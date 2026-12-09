"use client";

import { Fragment, type ReactNode, useState } from "react";
import { RestPills, SwitchItem, WorkoutHeaderItem } from "@/components/training/rest-pills";
import { BlockLine } from "@/components/training/block-line";
import { SlotHeader } from "@/components/training/day-header";
import type { TrainingAction } from "@/components/training/session-controls";
import { SessionSheet } from "@/components/training/session-sheet";
import {
  badges,
  columnLabel,
  countText,
  defaultSession,
  markOf,
  onceRows,
  type Reader,
  slotLong,
  slotShort,
  slotWhen,
  statusText,
  statusWord,
  title,
  weekTotals,
} from "@/components/training/session-view";
import { ViewBar } from "@/components/training/view-bar";
import { WeekNav } from "@/components/training/week-nav";
import { FOCUS } from "@/components/ui/focus";
import { Group, List, Row } from "@/components/ui/grouped-list";
import { DoneBadge, Mark } from "@/components/ui/marks";
import { Screen, ScreenMain } from "@/components/ui/screen";
import type { SessionWithVli } from "@/features/training/context";
import {
  blockGroups,
  dayMark,
  fill,
  loggableFrom,
  sessionStatus,
  weekSlots,
} from "@/features/training/day-view";
import type { WeekGrid } from "@/features/training/week-view";
import { useLocale, useMessages } from "@/i18n/client";
import { cn } from "@/lib/utils";

type Props = {
  header: ReactNode;
  views: ReactNode;
  planLine: string;
  grid: WeekGrid;
  today: string;
  basePath: string;
  athleteId: string;
  reader: Reader;
  action?: TrainingAction;
  /** Whose week it is, on paper only (the athlete header does not print). */
  printTitle?: string;
};

/**
 * The week (K3 / M3). Wide and on paper: the week sheet, one column per slot (Monday
 * to Thursday, and Friday to Sunday as one), each session a card of block names and
 * reps; the selected session's details and descriptions in the side sheet. Narrow:
 * a strip of the five slots and the chosen slot's sessions, in full on the phone
 * (details in a bottom sheet) and as rows beside the side sheet.
 */
export function WeekView({
  header,
  views,
  planLine,
  grid,
  today,
  basePath,
  athleteId,
  reader,
  action,
  printTitle,
}: Props) {
  const t = useMessages().athlete.training;
  const locale = useLocale();
  const x = t.screen;
  const [sel, setSel] = useState(() => defaultSession(grid, today));
  const [open, setOpen] = useState(false);

  const sessions = grid.days.flatMap((d) => d.sessions);
  const selected = sessions.find((s) => s.id === sel) ?? null;
  const slots = weekSlots(grid.weekStart, sessions);
  const todaySlot = loggableFrom(today);
  const totals = weekTotals(grid);
  const weekLine = fill(x.weekLine, totals);

  const select = (id: string) => setSel(id);
  const openSheet = (id: string) => {
    setSel(id);
    setOpen(true);
  };

  const ariaOf = (s: SessionWithVli) =>
    fill(x.dayAria, {
      when: slotWhen(s.date, today, locale, t),
      title: title(s, t),
      status: statusWord(sessionStatus(s), t),
    });

  const phoneSlot = slots.find((sl) => sl.sessions.some((s) => s.id === sel));

  return (
    <Screen>
      <ScreenMain>
        {header}
        {printTitle ? <p className="hidden text-[22px] leading-7 font-bold print:block">{printTitle}</p> : null}
        <ViewBar
          title={<WeekNav basePath={basePath} weekStart={grid.weekStart} today={today} />}
          views={views}
          line={
            <p className="text-[13px] leading-[18px] text-muted-foreground tabular-nums max-md:text-center md:text-[15px] md:leading-5">
              {planLine} {sessions.length > 0 ? weekLine : t.noSessions}
            </p>
          }
        />

        {sessions.length > 0 ? (
          // The five slots need about 580px: narrower (the phone, or beside the side sheet
          // on a small laptop) the week folds to the strip.
          <div className="@container">
            <div className="flex flex-col gap-3.5 @min-[580px]:hidden print:hidden">
              <div className="grid grid-cols-7 gap-1">
                {slots.map((sl) => {
                  const span = sl.start !== sl.end;
                  const short = slotShort(sl.start, locale, t);
                  const mark = dayMark(sl.sessions);
                  const on = sl.sessions.some((s) => s.id === sel);
                  const isToday = sl.start === todaySlot;
                  const first = sl.sessions[0];
                  return (
                    <button
                      key={sl.start}
                      type="button"
                      disabled={!first}
                      onClick={() => first && select(first.id)}
                      aria-pressed={first ? on : undefined}
                      aria-label={
                        first
                          ? ariaOf(first)
                          : fill(x.restAria, { when: slotLong(sl.start, locale, t) })
                      }
                      className={cn(
                        "flex h-[52px] flex-col items-center justify-center gap-px rounded-xl",
                        span && "col-span-3",
                        on ? "bg-primary text-primary-foreground" : isToday && "bg-card",
                        !on && isToday && "shadow-[inset_0_0_0_2px_var(--foreground)]",
                        !first && "text-muted-foreground",
                        FOCUS,
                      )}
                    >
                      <span className="text-[13px] leading-4">{short.day}</span>
                      <span className="text-[17px] leading-5 font-semibold tabular-nums">{short.n}</span>
                      {mark === "none" ? (
                        <span className="h-3" />
                      ) : (
                        <Mark kind={mark} className={cn("size-2.5", on && "text-primary-foreground")} />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Phone: the slot's sessions in full; details in the bottom sheet. */}
              <div className="flex flex-col gap-3.5 md:hidden">
                {phoneSlot?.sessions.map((s) => (
                  <PhoneSession
                    key={s.id}
                    session={s}
                    today={today}
                    reader={reader}
                    onOpen={() => openSheet(s.id)}
                  />
                ))}
              </div>

              {/* A narrow column beside the side sheet: the slot's sessions as rows, the sheet holds the rest. */}
              {phoneSlot ? (
                <List className="max-md:hidden">
                  {phoneSlot.sessions.map((s) => (
                    <Row
                      key={s.id}
                      onClick={() => select(s.id)}
                      selected={s.id === sel}
                      leading={sessionStatus(s) === "logged" ? <DoneBadge size="sm" /> : undefined}
                      label={title(s, t)}
                      secondary={statusText(s, today, locale, reader, t)}
                      value={countText(s, t) ?? undefined}
                      valueTone="muted"
                    />
                  ))}
                </List>
              ) : null}
            </div>

            <div className="hidden grid-cols-5 items-start gap-1.5 @min-[580px]:grid print:grid!">
              {slots.map((sl) => {
                const label = columnLabel(sl.start, locale, t);
                const rest = sl.sessions.length === 0;
                return (
                  <section key={sl.start} className="flex min-w-0 flex-col gap-1.5">
                    <SlotHeader label={label} today={sl.start === todaySlot} rest={rest} />
                    {rest ? (
                      <p className="px-2.5 text-[13px] leading-[18px] text-muted-foreground">{x.rest}</p>
                    ) : (
                      sl.sessions.map((s) => (
                        <SessionCard
                          key={s.id}
                          session={s}
                          selected={s.id === sel}
                          ariaLabel={ariaOf(s)}
                          onSelect={() => select(s.id)}
                        />
                      ))
                    )}
                  </section>
                );
              })}
            </div>
          </div>
        ) : null}
      </ScreenMain>

      {sessions.length > 0 ? (
        <SessionSheet
          session={selected}
          today={today}
          reader={reader}
          basePath={basePath}
          athleteId={athleteId}
          action={action}
          open={open}
          onOpenChange={setOpen}
          blocks
        />
      ) : null}
    </Screen>
  );
}

/** One session of the phone's chosen slot: heading, the details row, then its blocks by part. */
function PhoneSession({
  session: s,
  today,
  reader,
  onOpen,
}: {
  session: SessionWithVli;
  today: string;
  reader: Reader;
  onOpen: () => void;
}) {
  const t = useMessages().athlete.training;
  const locale = useLocale();
  const status = sessionStatus(s);
  const meta = badges(s);
  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-col">
        <p className="text-muted-foreground">{slotWhen(s.date, today, locale, t)}</p>
        <h2 className="text-[22px] leading-7 font-bold tracking-[-0.01em]">{title(s, t)}</h2>
        {meta ? <p className="text-muted-foreground">{meta}</p> : null}
      </div>
      <List>
        <Row
          onClick={onOpen}
          leading={status === "logged" ? <DoneBadge size="sm" /> : undefined}
          label={t.screen.details}
          secondary={statusText(s, today, locale, reader, t)}
          value={countText(s, t) ?? undefined}
          valueTone="muted"
        />
      </List>
      {blockGroups(s.blocks, t).map((g) => (
        <Group key={g.part} heading={g.head} as="h3">
          <List>
            {g.header ? <WorkoutHeaderItem header={g.header} t={t} /> : null}
            {onceRows(g).map((r) => (
              <Fragment key={r.id}>
                <Row
                  label={r.name}
                  secondary={
                    r.lines.length > 0 || r.rest ? (
                      <>
                        {r.lines.map((line, i) => (
                          <span key={`${i}-${line}`} className="block">
                            {line}
                          </span>
                        ))}
                        {r.rest ? <RestPills rest={r.rest} t={t} /> : null}
                      </>
                    ) : undefined
                  }
                  value={r.value || undefined}
                  was={r.planNote ?? undefined}
                />
              {r.switchAfter ? <SwitchItem time={r.switchAfter} t={t} /> : null}
              </Fragment>
            ))}
          </List>
        </Group>
      ))}
    </div>
  );
}

/**
 * One session in its slot's column: the reps line and status mark, then its blocks
 * in part order (a hairline between parts), each a name and its value. Black when
 * the side sheet shows it.
 */
function SessionCard({
  session: s,
  selected,
  ariaLabel,
  onSelect,
}: {
  session: SessionWithVli;
  selected: boolean;
  ariaLabel: string;
  onSelect: () => void;
}) {
  const t = useMessages().athlete.training;
  const status = sessionStatus(s);
  const skipped = status === "skipped";
  // A session without kata has no reps: say where it stands instead.
  const sub = skipped ? t.skipped : (countText(s, t) ?? (status === "logged" ? t.done : t.planned));
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        "flex min-w-0 flex-col gap-2 rounded-xl px-2 py-2.5 text-left @min-[700px]:px-2.5",
        selected ? "bg-primary text-primary-foreground" : "bg-card",
        "print:bg-card print:text-foreground",
        FOCUS,
      )}
    >
      <span className="sr-only">{ariaLabel}</span>
      <span aria-hidden className="flex min-h-[18px] items-center justify-between gap-1.5">
        <span
          className={cn(
            "text-[13px] leading-[18px] tabular-nums",
            selected ? "text-primary-foreground/70" : "text-muted-foreground",
            "print:text-muted-foreground",
          )}
        >
          {sub}
        </span>
        <Mark kind={markOf(s)} className={cn(selected && "text-primary-foreground print:text-current")} />
      </span>
      {blockGroups(s.blocks, t).map((g) => (
        <span
          key={g.part}
          className={cn(
            "flex flex-col gap-1.5 border-t pt-2",
            selected ? "border-primary-foreground/20 print:border-hairline" : "border-hairline",
          )}
        >
          {g.rows.map((r) => (
            <BlockLine key={r.id} row={r} muted={skipped} inverted={selected} />
          ))}
        </span>
      ))}
    </button>
  );
}
