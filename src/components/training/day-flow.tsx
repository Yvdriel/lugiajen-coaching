"use client";

import { Menu } from "@base-ui/react/menu";
import Link from "next/link";
import { Fragment, type ReactNode, useOptimistic, useState, useTransition } from "react";
import { BlockSheet, DAY_VARS, FOCUS, NotesSheet } from "@/components/training/day-sheets";
import {
  EmomBars,
  RestPills,
  SwitchItem,
  TransitionDivider,
  TypeBadge,
  WorkoutHeaderItem,
} from "@/components/training/rest-pills";
import type { TrainingAction } from "@/components/training/session-controls";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import type { TrainingFormState } from "@/features/training/actions";
import type { SessionWithVli } from "@/features/training/context";
import {
  applyPatch,
  blockGroups,
  dayMark,
  type DayPatch,
  type DayRow,
  fill,
  fmtRest,
  headline,
  isEditable,
  isNoop,
  loggableFrom,
  slotEnd,
  nextTraining,
  patchFields,
  pickSession,
  sessionStatus,
  sessionSummary,
  totalReps,
  weekSlots,
  whenLabel,
} from "@/features/training/day-view";
import type { DayFlowData } from "@/features/training/page-data";
import { addDays, weekStartOf } from "@/features/training/vli";
import { useLocale, useMessages } from "@/i18n/client";
import { formatDate } from "@/i18n/format";
import { cn } from "@/lib/utils";

type DayT = ReturnType<typeof useMessages>["athlete"]["training"];

const INIT: TrainingFormState = { ok: false };
const MUTED = "text-(color:--day-muted)";
const HEAD = cn("px-4 pt-3.5 pb-1.5 text-[13px] leading-[18px]", MUTED);
const CARD = "overflow-hidden rounded-[14px] bg-card";
const MARK = {
  tick: { d: "M1.5 5.5l2.5 2.5 4.5-5.5", w: 2, color: "text-(color:--day-done)" },
  dash: { d: "M2.5 5h5", w: 2, color: MUTED },
  dot: { d: "M5 5h.01", w: 5, color: "" },
};

function Chevron({ back, className }: { back?: boolean; className?: string }) {
  return (
    <svg width="8" height="14" viewBox="0 0 8 14" aria-hidden className={cn("flex-none", className)}>
      <path
        d={back ? "M7 1L1 7l6 6" : "M1 1l6 6-6 6"}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Row({ row, t, onOpen }: { row: DayRow; t: DayT; onOpen?: () => void }) {
  const cls = "flex min-h-[52px] w-full items-center justify-between gap-3 py-1.5 pl-4 text-left";
  const body = (
    <>
      <span className="flex min-w-0 flex-1 flex-col">
        {row.badge ? <span className="pb-1"><TypeBadge label={row.badge} /></span> : null}
        <span className="text-[17px] leading-[22px] break-words">{row.name}</span>
        {row.lines.map((line, i) => (
          <span key={i} className={cn("text-[13px] leading-[18px] break-words", MUTED)}>
            {line}
          </span>
        ))}
        {row.emom ? (
          <span className={cn("text-[13px] leading-[18px]", MUTED)}>
            <EmomBars emom={row.emom} />
          </span>
        ) : null}
        {row.rest ? <RestPills rest={row.rest} t={t} /> : null}
      </span>
      <span className="flex flex-none items-center gap-2">
        <span className="flex flex-col items-end">
          <span className={cn("text-[17px] leading-[22px] tabular-nums", row.changed && "font-semibold")}>
            {row.value}
          </span>
          {row.planNote ? (
            <span className={cn("text-[13px] leading-[18px]", MUTED)}>{row.planNote}</span>
          ) : null}
        </span>
      </span>
    </>
  );
  return onOpen ? (
    <button
      type="button"
      onClick={onOpen}
      className={cn(cls, "pr-3 outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid focus-visible:outline-foreground")}
    >
      {body}
      <span className="sr-only">, {t.day.adjust}</span>
    </button>
  ) : (
    <div className={cn(cls, "pr-4")}>{body}</div>
  );
}

/**
 * Portal training landing: one slot (a day, or Saturday and Sunday as one), its session
 * prefilled with the plan, one value edited per sheet, one primary action. Slots of
 * the loaded week switch on the client; other weeks are navigations.
 */
export function DayFlow({
  token,
  data,
  action,
}: {
  token: string;
  data: DayFlowData;
  action: TrainingAction;
}) {
  const t = useMessages().athlete.training;
  const locale = useLocale();
  const basePath = `/athlete/view/${token}/training`;
  const { today } = data;

  const [sel, setSel] = useState({ date: data.date, sessionId: data.sessionId });
  const [editing, setEditing] = useState(false);
  const [sheet, setSheet] = useState<{ id: string; open: boolean } | null>(null);
  const [notes, setNotes] = useState<{ first: boolean; open: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [sessions, patch] = useOptimistic(
    data.grid.days.flatMap((d) => d.sessions),
    (state: SessionWithVli[], p: DayPatch) => applyPatch(state, p),
  );

  const slots = weekSlots(data.grid.weekStart, sessions);
  const slot = slots.find((x) => x.start === sel.date) ?? slots[0];
  const weekend = slot.start !== slot.end;
  const todaySlot = loggableFrom(today);
  const session = pickSession(slot.sessions, sel.sessionId);
  const status = session ? sessionStatus(session) : null;
  const editable = !!session && isEditable(status!, session.date, today, editing);
  // A logged session being edited reads as open again; nothing is written for that.
  const shown = editable ? "open" : status;
  const reps = session ? totalReps(session.blocks).effective : 0;
  const weekHasAny = sessions.length > 0;
  const next = session ? null : nextTraining(sessions, data.next, slot.start, today);
  const title = session
    ? (headline(session) ?? t.title)
    : !weekHasAny
      ? t.day.nothingPlanned
      : weekend
        ? t.day.restDays
        : t.day.restDay;
  const sheetBlock = session?.blocks.find((b) => b.id === sheet?.id);

  const date = (iso: string, options: Intl.DateTimeFormatOptions) =>
    formatDate(iso, locale, { ...options, timeZone: "UTC" });
  const long = (iso: string) => date(iso, { weekday: "long", day: "numeric", month: "long" });
  /** A slot spelled out: "vrijdag 4 december", or "zaterdag 5 t/m zondag 6 december". */
  const slotLong = (iso: string) => {
    const start = loggableFrom(iso);
    const end = slotEnd(iso);
    if (start === end) return long(start);
    const from = date(start, {
      weekday: "long",
      day: "numeric",
      ...(start.slice(0, 7) !== end.slice(0, 7) && { month: "long" }),
    });
    return fill(t.day.weekRange, { from, to: long(end) });
  };
  const weekEnd = addDays(data.grid.weekStart, 6);
  const weekLabel = fill(t.day.weekRange, {
    from: date(data.grid.weekStart, {
      day: "numeric",
      ...(data.grid.weekStart.slice(0, 7) !== weekEnd.slice(0, 7) && { month: "short" }),
    }),
    to: date(weekEnd, { day: "numeric", month: "short" }),
  });

  // Today's slot without a session choice is the bare URL, so a saved link keeps
  // landing on today. Any other slot is addressed by its first day.
  const hrefFor = (iso: string, sessionId: string | null = null) =>
    loggableFrom(iso) === todaySlot && !sessionId
      ? basePath
      : `${basePath}?date=${loggableFrom(iso)}${sessionId ? `&session=${sessionId}` : ""}`;

  function select(iso: string, sessionId: string | null = null) {
    setSel({ date: loggableFrom(iso), sessionId });
    setEditing(false);
    setError(null);
    window.history.replaceState(null, "", hrefFor(iso, sessionId));
  }

  /** A slot of this week switches in place; any other one is a navigation. */
  function jump(iso: string, sessionId: string | null, className: string, children: ReactNode) {
    return weekStartOf(iso) === data.grid.weekStart ? (
      <button type="button" onClick={() => select(iso, sessionId)} className={className}>
        {children}
      </button>
    ) : (
      <Link href={hrefFor(iso, sessionId)} className={className}>
        {children}
      </Link>
    );
  }

  /** Optimistic write: rolls back by itself when the action says no. */
  function write(p: DayPatch, onFail?: () => void) {
    setError(null);
    startTransition(async () => {
      patch(p);
      const fd = new FormData();
      for (const [k, v] of Object.entries(patchFields(p))) fd.set(k, v);
      const r = await action(INIT, fd).catch((): TrainingFormState => ({ ok: false }));
      if (!r.ok) {
        setError(r.message ?? t.day.writeFailed);
        onFail?.();
      }
    });
  }

  function finish() {
    if (!session) return;
    setEditing(false);
    setNotes({ first: true, open: true });
    write({ kind: "logSession", id: session.id, logged: true }, () => setNotes(null));
  }

  const menuItem =
    "flex h-12 cursor-default items-center px-4 text-[17px] outline-none select-none data-highlighted:bg-muted";
  const iconButton = cn("flex size-11 items-center justify-center", FOCUS);
  const textButton = cn("h-11 px-2 text-[17px] underline disabled:opacity-50", FOCUS);

  return (
    <div data-day-flow className={cn(DAY_VARS, "flex h-dvh flex-col overflow-hidden bg-(--day-fill) text-foreground")}>
      <div className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col">
        <div className="grid flex-none grid-cols-[44px_1fr_44px] items-center px-1.5 pt-2">
          <Link href={`/athlete/view/${token}?tab=training`} aria-label={t.day.backToProfile} className={iconButton}>
            <svg width="12" height="20" viewBox="0 0 12 20" aria-hidden>
              <path d="M10 2L2 10l8 8" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
          <div className="flex items-center justify-self-center">
            <Link href={hrefFor(data.prevDate)} aria-label={t.prevWeek} className={iconButton}>
              <Chevron back />
            </Link>
            <span className="min-w-32 text-center text-[15px] font-semibold">{weekLabel}</span>
            <Link href={hrefFor(data.nextDate)} aria-label={t.nextWeek} className={iconButton}>
              <Chevron />
            </Link>
          </div>
          <Menu.Root>
            <Menu.Trigger aria-label={t.day.more} className={iconButton}>
              <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden fill="currentColor">
                <circle cx="5" cy="12" r="2" />
                <circle cx="12" cy="12" r="2" />
                <circle cx="19" cy="12" r="2" />
              </svg>
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner align="end" sideOffset={2} className="z-50 outline-none">
                <Menu.Popup className="min-w-48 divide-y divide-border overflow-hidden rounded-[14px] bg-popover text-popover-foreground shadow-[0_8px_32px_rgba(0,0,0,0.2)] outline-none">
                  {session && editable ? (
                    <Menu.Item
                      className={cn(menuItem, "text-destructive")}
                      onClick={() => {
                        setEditing(false);
                        write({ kind: "skipSession", id: session.id, skipped: true });
                      }}
                    >
                      {t.day.skipTraining}
                    </Menu.Item>
                  ) : null}
                  <Menu.LinkItem closeOnClick className={menuItem} render={<Link href={`${basePath}?view=agenda`} />}>
                    {t.views.agenda}
                  </Menu.LinkItem>
                  <Menu.LinkItem closeOnClick className={menuItem} render={<Link href={`${basePath}?view=progress`} />}>
                    {t.views.progress}
                  </Menu.LinkItem>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </div>

        <div className="grid flex-none grid-cols-7 gap-1 px-4 pt-1">
          {slots.map((d) => {
            const selected = d.start === slot.start;
            const isToday = d.start === todaySlot;
            const span = d.start !== d.end;
            const mark = dayMark(d.sessions);
            const weekday = (iso: string) => date(iso, { weekday: "short" });
            const dayNo = (iso: string) => date(iso, { day: "numeric" });
            return (
              <button
                key={d.start}
                type="button"
                onClick={() => select(d.start)}
                aria-pressed={selected}
                aria-label={`${slotLong(d.start)}${isToday ? `, ${t.day.mark.today}` : ""}, ${t.day.mark[mark]}`}
                className={cn(
                  "flex h-[52px] flex-col items-center justify-center gap-px rounded-xl",
                  span && "col-span-2",
                  selected
                    ? "bg-primary text-primary-foreground"
                    : cn(isToday && "ring-2 ring-foreground ring-inset", d.sessions.length === 0 && MUTED),
                  FOCUS,
                )}
              >
                <span className="text-[13px] leading-4">
                  {span ? fill(t.day.weekRange, { from: weekday(d.start), to: weekday(d.end) }) : weekday(d.start)}
                </span>
                <span className="text-[17px] leading-5 font-semibold">
                  {span ? fill(t.day.dayRange, { from: dayNo(d.start), to: dayNo(d.end) }) : dayNo(d.start)}
                </span>
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden className={cn(!selected && mark !== "none" && MARK[mark].color)}>
                  {mark !== "none" ? (
                    <path d={MARK[mark].d} fill="none" stroke="currentColor" strokeWidth={MARK[mark].w} strokeLinecap="round" strokeLinejoin="round" />
                  ) : null}
                </svg>
              </button>
            );
          })}
        </div>

        <div className="flex flex-none flex-col px-4 pt-3">
          <div className="flex min-h-7 items-center justify-between gap-2">
            <p className={cn("min-w-0 text-[15px] leading-5", MUTED)}>
              {whenLabel(slot.start, today, slotLong(slot.start), t)}
            </p>
            {slot.start !== todaySlot
              ? jump(today, null, cn("-my-2 -mr-2 flex h-11 flex-none items-center px-2 text-[15px] font-semibold underline", FOCUS), t.today)
              : null}
          </div>
          {slot.sessions.length > 1 ? (
            <div role="group" aria-label={t.day.pickSession} className="my-1 flex rounded-xl bg-foreground/10 p-[3px]">
              {slot.sessions.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={s.id === session?.id}
                  aria-label={weekend ? `${date(s.date, { weekday: "long" })}, ${headline(s) ?? t.title}` : undefined}
                  onClick={() => select(slot.start, i === 0 ? null : s.id)}
                  className={cn(
                    "h-11 min-w-0 flex-1 truncate rounded-[9px] px-2 text-[15px] font-medium",
                    s.id === session?.id && "bg-card shadow-sm",
                    FOCUS,
                  )}
                >
                  {weekend ? (
                    <span className={cn("font-normal", MUTED)}>{date(s.date, { weekday: "short" })} · </span>
                  ) : null}
                  {headline(s) ?? t.title}
                </button>
              ))}
            </div>
          ) : null}
          <h1 className="text-[34px] leading-[41px] font-bold tracking-[-0.02em] break-words">{title}</h1>
          {session?.title && session.title !== title ? (
            <p className="text-[15px] leading-5">{session.title}</p>
          ) : null}
          <p className={cn("text-[15px] leading-5", MUTED)}>
            {session
              ? sessionSummary(session, shown!, today, t)
              : weekHasAny
                ? t.noNextSession
                : t.day.emptyWeek}
          </p>
          {session && weekend && status === "open" && slotEnd(session.date) >= today ? (
            <p className={cn("text-[15px] leading-5", MUTED)}>
              {fill(t.day.pickDay, { day: date(session.date, { weekday: "long" }) })}
            </p>
          ) : null}
        </div>

        {/* Keyed so another slot, session or state starts at the top of the list. */}
        <div
          key={`${slot.start}:${session?.id}:${shown}`}
          className="relative flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pt-1 pb-4"
        >
          {session && (shown === "logged" || session.athleteNotes) ? (
            <section className="flex flex-none flex-col">
              <h2 className={HEAD}>{t.day.noteHeading}</h2>
              {shown === "skipped" || loggableFrom(session.date) > today ? (
                <p className={cn(CARD, "px-4 py-2.5 text-[17px] leading-[22px] whitespace-pre-wrap")}>
                  {session.athleteNotes}
                </p>
              ) : (
                <button
                  type="button"
                  onClick={() => setNotes({ first: false, open: true })}
                  className={cn(CARD, "flex min-h-[52px] items-center justify-between gap-3 py-2.5 pr-3 pl-4 text-left", FOCUS)}
                >
                  <span className={cn("min-w-0 text-[17px] leading-[22px] whitespace-pre-wrap", !session.athleteNotes && MUTED)}>
                    {session.athleteNotes ?? t.day.addNote}
                  </span>
                  <Chevron className="text-muted-foreground" />
                </button>
              )}
            </section>
          ) : null}

          {session?.notes ? (
            <section className="flex flex-none flex-col">
              <h2 className={HEAD}>{t.day.coachNote}</h2>
              <p className={cn(CARD, "px-4 py-2.5 text-[17px] leading-[22px] whitespace-pre-wrap")}>{session.notes}</p>
            </section>
          ) : null}

          {session
            ? blockGroups(session.blocks, t).map((g, gi) => (
                <section key={g.part} className="flex flex-none flex-col">
                  {gi > 0 && session.transitionSec > 0 ? (
                    <TransitionDivider label={fill(t.day.transition, { t: fmtRest(session.transitionSec) })} />
                  ) : null}
                  <h2 className={HEAD}>{g.head}</h2>
                  <ul className={cn(CARD, !g.header && "divide-y divide-border")}>
                    {g.header ? <WorkoutHeaderItem header={g.header} t={t} /> : null}
                    {g.rows.map((row) => (
                      <Fragment key={row.id}>
                        <li>
                          <Row
                            row={row}
                            t={t}
                            onOpen={editable ? () => setSheet({ id: row.id, open: true }) : undefined}
                          />
                        </li>
                        {row.switchAfter ? <SwitchItem time={row.switchAfter} t={t} /> : null}
                      </Fragment>
                    ))}
                  </ul>
                </section>
              ))
            : null}

          {next ? (
            <section className="flex flex-none flex-col">
              <h2 className={HEAD}>{t.nextSession}</h2>
              {jump(
                next.date,
                next.id,
                cn(CARD, "flex min-h-16 items-center justify-between gap-3 py-2 pr-3 pl-4 text-left", FOCUS),
                <>
                  <span className="flex min-w-0 flex-col">
                    <span className={cn("text-[13px] leading-[18px]", MUTED)}>
                      {whenLabel(next.date, today, long(next.date), t)}
                    </span>
                    <span className="text-[17px] leading-[22px] font-semibold break-words">
                      {headline(next) ?? t.title}
                    </span>
                  </span>
                  <span className="flex flex-none items-center gap-2">
                    <span className={cn("text-[15px] tabular-nums", MUTED)}>
                      {fill(t.day.repsShort, { n: totalReps(next.blocks).planned })}
                    </span>
                    <Chevron className="text-muted-foreground" />
                  </span>
                </>,
              )}
            </section>
          ) : null}
        </div>
      </div>

      {session ? (
        <div className="flex-none border-t border-border bg-card">
          <div className="mx-auto w-full max-w-md px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
            {error ? (
              <p role="alert" className="pb-2 text-[15px] leading-5 text-destructive">
                {error}
              </p>
            ) : null}
            {shown === "open" && editable ? (
              <button
                type="button"
                onClick={finish}
                disabled={pending}
                className={cn("h-14 w-full rounded-2xl bg-primary text-center text-[17px] font-semibold text-primary-foreground disabled:opacity-50", FOCUS)}
              >
                {t.day.finish}
              </button>
            ) : shown === "open" ? (
              jump(today, null, cn("flex h-14 w-full items-center justify-center rounded-2xl bg-(--day-fill) text-[17px] font-semibold", FOCUS), t.day.backToToday)
            ) : (
              <div className="flex h-14 items-center justify-between gap-3">
                {shown === "logged" ? (
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span className="flex size-7 flex-none items-center justify-center rounded-full bg-(--day-done)">
                      <svg width="14" height="14" viewBox="0 0 20 20" aria-hidden>
                        <path d="M4 10.5l4 4 8-9" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </span>
                    <span className="text-[17px] font-semibold">
                      {reps > 0 ? `${t.saved}, ${fill(t.day.reps, { n: reps })}` : t.saved}
                    </span>
                  </span>
                ) : (
                  <span className="text-[17px] font-semibold">{t.day.skippedBar}</span>
                )}
                {shown === "logged" ? (
                  <button type="button" onClick={() => setEditing(true)} className={textButton}>
                    {t.day.edit}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => write({ kind: "skipSession", id: session.id, skipped: false })}
                    className={textButton}
                  >
                    {t.day.undo}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      ) : null}

      <Sheet open={!!sheet?.open} onOpenChange={(open) => !open && setSheet((s) => s && { ...s, open: false })}>
        <SheetContent className={DAY_VARS}>
          {sheetBlock ? (
            <BlockSheet
              block={sheetBlock}
              onConfirm={(p) => {
                setSheet((s) => s && { ...s, open: false });
                if (!isNoop(sheetBlock, p)) write(p);
              }}
            />
          ) : null}
        </SheetContent>
      </Sheet>

      <Sheet open={!!notes?.open} onOpenChange={(open) => !open && setNotes((n) => n && { ...n, open: false })}>
        <SheetContent className={DAY_VARS}>
          {session && notes ? (
            <NotesSheet
              first={notes.first}
              reps={reps}
              value={session.athleteNotes ?? ""}
              onSave={(text) => {
                setNotes((n) => n && { ...n, open: false });
                if (text.trim() !== (session.athleteNotes ?? ""))
                  write({ kind: "athleteNotes", id: session.id, text });
              }}
            />
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}
