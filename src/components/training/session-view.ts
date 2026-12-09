import type { SessionWithVli } from "@/features/training/context";
import {
  blockRow,
  dayMark,
  dayOffset,
  type DayGroup,
  type DayRow,
  fill,
  headline,
  loggableFrom,
  sessionStatus,
  type SessionStatus,
  countValue,
  plannedCount,
  shownCount,
  slotEnd,
  totalReps,
  weekSlots,
  whenLabel,
} from "@/features/training/day-view";
import { addDays, isKataBlock } from "@/features/training/vli";
import { mainKata, type WeekGrid } from "@/features/training/week-view";
import { formatDate } from "@/i18n/format";
import type { Locale, Messages } from "@/messages";

// Pure view helpers for the week, agenda and session screens. Texts come in as
// the training catalog, so these stay free of React and of the DB.

type T = Messages["athlete"]["training"];

/** Who reads the screen: the coach (names the athlete) or the athlete in the portal. */
export type Reader = { mode: "coach" | "public"; firstName: string };

const ZONE = "Europe/Amsterdam";

export function num(n: number, locale: Locale): string {
  return n.toLocaleString(locale === "nl" ? "nl-NL" : "en-GB", { maximumFractionDigits: 1 });
}

/** A calendar date (YYYY-MM-DD), read as that day whatever the reader's time zone. */
export function day(iso: string, locale: Locale, options: Intl.DateTimeFormatOptions): string {
  return formatDate(iso, locale, { ...options, timeZone: "UTC" });
}

/** A slot spelled out: "maandag 7 december", or "vrijdag 11 t/m zondag 13 december". */
export function slotLong(iso: string, locale: Locale, t: T): string {
  const start = loggableFrom(iso);
  const end = slotEnd(iso);
  const long = (d: string) => day(d, locale, { weekday: "long", day: "numeric", month: "long" });
  if (start === end) return long(start);
  const from = day(start, locale, {
    weekday: "long",
    day: "numeric",
    ...(start.slice(0, 7) !== end.slice(0, 7) && { month: "long" }),
  });
  return fill(t.day.weekRange, { from, to: long(end) });
}

/** "Vandaag, woensdag 9 december", "Maandag 7 december", "Dit weekend, ...". */
export function slotWhen(iso: string, today: string, locale: Locale, t: T): string {
  return whenLabel(iso, today, slotLong(iso, locale, t), t);
}

/** Short slot label for a day cell: "ma" and "7", or "vr t/m zo" and "11-13". */
export function slotShort(start: string, locale: Locale, t: T): { day: string; n: string } {
  const end = slotEnd(start);
  const weekday = (d: string) => day(d, locale, { weekday: "short" });
  const dayNo = (d: string) => day(d, locale, { day: "numeric" });
  if (start === end) return { day: weekday(start), n: dayNo(start) };
  return {
    day: fill(t.day.weekRange, { from: weekday(start), to: weekday(end) }),
    n: fill(t.day.weekRange, { from: dayNo(start), to: dayNo(end) }),
  };
}

/** Head of a week-sheet column: "ma 7", or "vr t/m zo" for the weekend slot. */
export function columnLabel(start: string, locale: Locale, t: T): string {
  const short = slotShort(start, locale, t);
  return start === slotEnd(start) ? `${short.day} ${short.n}` : short.day;
}

/** "7 t/m 13 december". */
export function weekRange(weekStart: string, locale: Locale, t: T): string {
  const end = addDays(weekStart, 6);
  return fill(t.day.weekRange, {
    from: day(weekStart, locale, {
      day: "numeric",
      ...(weekStart.slice(0, 7) !== end.slice(0, 7) && { month: "long" }),
    }),
    to: day(end, locale, { day: "numeric", month: "long" }),
  });
}

export function title(s: SessionWithVli, t: T): string {
  return headline(s) ?? t.title;
}

/** The session title as a badge line ("Met coach, workout") when the main kata is the headline. */
export function badges(s: SessionWithVli): string | null {
  if (!s.title || !mainKata(s)) return null;
  return s.title
    .split("·")
    .map((x) => x.trim())
    .filter(Boolean)
    .join(", ");
}

export function markOf(s: SessionWithVli): "tick" | "dot" | "dash" {
  const m = dayMark([s]);
  return m === "none" ? "dot" : m;
}

export function statusWord(status: SessionStatus, t: T): string {
  const x = t.screen;
  return status === "logged" ? x.statusLogged : status === "skipped" ? x.statusSkipped : x.statusOpen;
}

function weekend(date: string): boolean {
  return loggableFrom(date) !== slotEnd(date);
}

/** Status line of a session: when it was logged, skipped, who picks the day, or how far off. */
export function statusText(
  s: SessionWithVli,
  today: string,
  locale: Locale,
  reader: Reader,
  t: T,
): string {
  const x = t.screen;
  const status = sessionStatus(s);
  if (status === "skipped") return t.skipped;
  if (status === "logged" && s.loggedAt) {
    const at = new Date(s.loggedAt);
    const tag = locale === "nl" ? "nl-NL" : "en-GB";
    return fill(x.loggedAt, {
      day: at.toLocaleDateString(tag, { weekday: "long", timeZone: ZONE }),
      time: at.toLocaleTimeString(tag, { hour: "2-digit", minute: "2-digit", timeZone: ZONE }),
    });
  }
  if (weekend(s.date) && slotEnd(s.date) >= today)
    return reader.mode === "coach" ? fill(x.picksDay, { name: reader.firstName }) : x.picksDayOwn;
  const ahead = dayOffset(s.date, today);
  return ahead >= 2 ? fill(x.inDays, { n: ahead }) : x.notLogged;
}

/** "59 van 67" once logged, "67 gepland" before; nothing for a skipped or kata-less session. */
export function countText(s: SessionWithVli, t: T): string | null {
  const status = sessionStatus(s);
  const { planned, effective } = totalReps(s.blocks);
  if (status === "skipped" || planned === 0) return null;
  return status === "logged"
    ? fill(t.screen.count, { done: effective, planned })
    : fill(t.screen.plannedCount, { n: planned });
}

/**
 * A part's rows with the part's name said once: a row named like its part ("Warming-up"
 * under "Warming-up") shows its first detail line as its name instead.
 */
export function onceRows(g: DayGroup): DayRow[] {
  const head = g.head.trim().toLowerCase();
  return g.rows.map((r) =>
    r.name.trim().toLowerCase() === head && r.lines.length > 0
      ? { ...r, name: r.lines[0], lines: r.lines.slice(1) }
      : r,
  );
}

/** Blocks that went differently from the plan. */
export function diffRows(s: SessionWithVli, t: T): DayRow[] {
  if (sessionStatus(s) === "skipped") return [];
  return s.blocks.map((b) => blockRow(b, t)).filter((r) => r.changed);
}

/** "Gojushiho Sho 5× in plaats van 7×. Kihon niet gedaan." */
export function diffSummary(s: SessionWithVli, t: T): string | null {
  if (sessionStatus(s) === "skipped") return null;
  const parts: string[] = [];
  for (const b of s.blocks) {
    if (isKataBlock(b)) {
      const v = shownCount(b);
      const plan = plannedCount(b);
      const name = b.kataName ?? "";
      if (v === 0) parts.push(fill(t.screen.diffNotDone, { name }));
      else if (v !== plan)
        parts.push(fill(t.screen.diffReps, { name, value: countValue(b, v, t), plan: countValue(b, plan, t) }));
    } else if (b.skipped) {
      parts.push(fill(t.screen.diffNotDone, { name: blockRow(b, t).name }));
    }
  }
  return parts.length > 0 ? `${parts.join(". ")}.` : null;
}

export type WeekColumn =
  | { kind: "rest"; start: string }
  | { kind: "session"; start: string; session: SessionWithVli };

/** One column per session in date order; a slot without sessions is a narrow rest column. */
export function weekColumns(grid: WeekGrid): WeekColumn[] {
  const sessions = grid.days.flatMap((d) => d.sessions);
  return weekSlots(grid.weekStart, sessions).flatMap((slot): WeekColumn[] =>
    slot.sessions.length === 0
      ? [{ kind: "rest", start: slot.start }]
      : slot.sessions.map((session) => ({ kind: "session", start: slot.start, session })),
  );
}

/** The session the week opens on: today's slot in the current week, else the first one. */
export function defaultSession(grid: WeekGrid, today: string): string | null {
  const sessions = grid.days.flatMap((d) => d.sessions);
  const own = sessions.find((s) => loggableFrom(s.date) === loggableFrom(today));
  return (own ?? sessions[0])?.id ?? null;
}

/** Reps logged and planned over the week, and sessions logged. */
export function weekTotals(grid: WeekGrid): { logged: number; total: number; count: number; sessions: number } {
  let logged = 0;
  let total = 0;
  let count = 0;
  const sessions = grid.days.flatMap((d) => d.sessions);
  for (const s of sessions) {
    const reps = totalReps(s.blocks);
    total += reps.planned;
    if (sessionStatus(s) === "logged") {
      logged += reps.effective;
      count += 1;
    }
  }
  return { logged, total, count, sessions: sessions.length };
}
