import type { Messages } from "@/messages";
import type { BlockRow, SessionRow } from "@/lib/queries/training";
import type { SessionWithVli } from "./context";
import {
  addDays,
  blockVolume,
  effectiveReps,
  isKataBlock,
  logsRounds,
  weekStartOf,
} from "./vli";
import { mainKata, sectionsArrow, type WeekGrid } from "./week-view";

// Pure decisions behind the portal day flow (one day, one session, log it).
// No React, no DB. Texts come in as the training message catalog.

type T = Messages["athlete"]["training"];

export type SessionStatus = "open" | "logged" | "skipped";
export type DayMark = "none" | "dot" | "tick" | "dash";

/** Fill the `{name}` holes of a message. */
export function fill(tpl: string, vars: Record<string, string | number>): string {
  return tpl.replace(/\{(\w+)\}/g, (m, k: string) =>
    k in vars ? String(vars[k]) : m,
  );
}

/** A real calendar date as YYYY-MM-DD (query params reach here unvalidated). */
export function isIsoDate(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

export function sessionStatus(s: {
  loggedAt: Date | null;
  skippedAt: Date | null;
}): SessionStatus {
  return s.skippedAt != null ? "skipped" : s.loggedAt != null ? "logged" : "open";
}

/** Strip mark: tick only when every non-skipped session is logged, dash when all are skipped. */
export function dayMark(
  sessions: { loggedAt: Date | null; skippedAt: Date | null }[],
): DayMark {
  if (sessions.length === 0) return "none";
  const st = sessions.map(sessionStatus);
  if (st.every((x) => x === "skipped")) return "dash";
  return st.every((x) => x !== "open") ? "tick" : "dot";
}

// ── Slots ────────────────────────────────────────────────────────────────────
// The week has five slots: Monday to Thursday, and one for Friday to Sunday. The
// athlete trains the weekend session on whichever of those three days fits.

/**
 * First day a session may be logged: its own date Monday to Thursday, the Friday
 * of its week for Friday, Saturday and Sunday. Also the first day of its slot.
 */
export function loggableFrom(date: string): string {
  const friday = addDays(weekStartOf(date), 4);
  return date > friday ? friday : date;
}

/** Last day of the slot a date falls in: itself Monday to Thursday, else the Sunday. */
export function slotEnd(date: string): string {
  const monday = weekStartOf(date);
  return date >= addDays(monday, 4) ? addDays(monday, 6) : date;
}

export type Slot<S> = { start: string; end: string; sessions: S[] };

/** The five slots of a week; `sessions` in date order land in their slot in that order. */
export function weekSlots<S extends { date: string }>(
  weekStart: string,
  sessions: S[],
): Slot<S>[] {
  return [0, 1, 2, 3, 4].map((i) => {
    const start = addDays(weekStart, i);
    return {
      start,
      end: slotEnd(start),
      sessions: sessions.filter((s) => loggableFrom(s.date) === start),
    };
  });
}

/** Values can change on an open session (or a logged one being edited), once its slot has begun. */
export function isEditable(
  status: SessionStatus,
  date: string,
  today: string,
  editing: boolean,
): boolean {
  return (
    loggableFrom(date) <= today &&
    (status === "open" || (status === "logged" && editing))
  );
}

/** Whole days from `today` to `date` (negative = past). */
export function dayOffset(date: string, today: string): number {
  return Math.round(
    (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000,
  );
}

/**
 * Caption of the slot `date` falls in; `long` is that slot spelled out. One day:
 * "Vandaag, vrijdag 4 december" / "Morgen, …" / "Gisteren, …" / "Dinsdag 1 december".
 * Friday to Sunday: "Dit weekend, vrijdag 4 t/m zondag 6 december" when today is in it.
 */
export function whenLabel(date: string, today: string, long: string, t: T): string {
  const start = loggableFrom(date);
  const end = slotEnd(date);
  if (start !== end) {
    if (start <= today && today <= end) return fill(t.day.whenThisWeekend, { date: long });
  } else {
    const rel = dayOffset(date, today);
    if (rel === 0) return fill(t.day.whenToday, { date: long });
    if (rel === 1) return fill(t.day.whenTomorrow, { date: long });
    if (rel === -1) return fill(t.day.whenYesterday, { date: long });
  }
  return long.charAt(0).toUpperCase() + long.slice(1);
}

/** The session's name on screen: its main kata, else its title. */
export function headline(s: SessionRow): string | null {
  return mainKata(s) ?? s.title;
}

/** The session shown for a slot: the asked one when it is in that slot, else the first. */
export function pickSession<S extends { id: string }>(
  sessions: S[],
  id: string | null,
): S | null {
  return sessions.find((s) => s.id === id) ?? sessions[0] ?? null;
}

/**
 * Slot a week arrow lands on, as its first day: today's slot in the current week,
 * else the first slot with a training, else Monday.
 */
export function landingDate(grid: WeekGrid, today: string): string {
  if (weekStartOf(today) === grid.weekStart) return loggableFrom(today);
  return loggableFrom(
    grid.days.find((d) => d.sessions.length > 0)?.date ?? grid.weekStart,
  );
}

/**
 * "Volgende training" of a slot without one: the first session still to do (not
 * skipped, not logged) in a later slot that has not passed. `week` is this week's
 * sessions in date order, `afterWeek` the loader's lookahead.
 */
export function nextTraining<S extends SessionRow>(
  week: S[],
  afterWeek: S | null,
  date: string,
  today: string,
): S | null {
  const after = slotEnd(date);
  return (
    [...week, ...(afterWeek ? [afterWeek] : [])].find(
      (s) =>
        sessionStatus(s) === "open" && s.date > after && slotEnd(s.date) >= today,
    ) ?? null
  );
}

/** Reps over kata blocks (reps × rounds × sections): as planned and as logged. */
export function totalReps(blocks: BlockRow[]): { planned: number; effective: number } {
  let planned = 0;
  let effective = 0;
  for (const b of blocks) {
    planned += blockVolume({ ...b, actualReps: null, actualRounds: null, skipped: false });
    effective += blockVolume(b);
  }
  return { planned, effective };
}

export function durationMin(s: { durationSec: number | null }): number | null {
  return s.durationSec == null ? null : Math.round(s.durationSec / 60);
}

/** Line under the title for a day with a session. `status` is what the screen presents. */
export function sessionSummary(
  s: SessionWithVli,
  status: SessionStatus,
  today: string,
  t: T,
): string {
  if (status === "skipped") return t.skipped;
  const { planned, effective } = totalReps(s.blocks);
  const reps = planned > 0 ? fill(t.day.reps, { n: effective }) : null;
  if (status === "logged") {
    const of =
      reps && effective !== planned ? ` ${fill(t.day.ofPlanned, { n: planned })}` : "";
    return reps ? `${t.day.logged}, ${reps}${of}` : t.day.logged;
  }
  const min = durationMin(s);
  const parts = [reps, min == null ? null : fill(t.day.about, { n: min })].filter(
    (x): x is string => x != null,
  );
  const line = parts.join(", ");
  const text = line.charAt(0).toUpperCase() + line.slice(1);
  return slotEnd(s.date) < today && s.loggedAt == null
    ? `${t.day.notLoggedYet} ${text}`.trim()
    : text;
}

// ── Rows ─────────────────────────────────────────────────────────────────────

export type RestPair = { rep: string | null; set: string | null }; // null = no rest

export type DayRow = {
  id: string;
  kata: boolean;
  name: string;
  lines: string[]; // secondary lines under the name
  rest: RestPair | null; // kata blocks only; null when the group header shows it
  value: string; // "7×", "15 min", "Niet gedaan" or ""
  changed: boolean; // differs from the plan
  planNote: string | null; // "plan 7×", only when changed
  switchAfter: string | null; // "90 s": kata switch to the next workout kata
  badge: string | null; // block type ("Review", "Techniek") when no workout header shows it
  emom: EmomMinutes | null; // EMOM block: its minutes, split in kata and rest
};

/** One EMOM block: `minutes` bars of 60 s, `workSec` kata and the rest of the minute. */
export type EmomMinutes = { minutes: number; workSec: number; caption: string };

/** Workout card header: format badges, and the rest when all its kata blocks share it. */
export type GroupHeader = { badges: string[]; rest: RestPair | null };

export type DayGroup = { part: number; head: string; header: GroupHeader | null; rows: DayRow[] };

const WORKOUT_PART = 6;

export function fmtRest(sec: number): string {
  return sec >= 60 && sec % 60 === 0 ? `${sec / 60} min` : `${sec} s`;
}

/**
 * What the athlete counts on a kata block: sets when the block has more than
 * one round (a workout set is done as a whole), otherwise reps.
 */
export function plannedCount(b: BlockRow): number {
  return logsRounds(b) ? b.rounds : (b.reps ?? 0);
}

/** The logged count, or null when it is as planned. */
function loggedCount(b: BlockRow): number | null {
  return logsRounds(b) ? (b.actualRounds ?? null) : b.actualReps;
}

/** Count a kata block shows and its sheet starts on: 0 when not done. */
export function shownCount(b: BlockRow): number {
  return b.skipped ? 0 : (loggedCount(b) ?? plannedCount(b));
}

/** Reps one stepper step stands for: reps × sections per round, or rounds × sections per rep. */
export function repsFactor(b: BlockRow): number {
  const sections = b.sections?.length ?? 1;
  return logsRounds(b) ? effectiveReps(b) * sections : b.rounds * sections;
}

/** What one rep count stands for: per section or the whole block. */
export function repsUnit(b: BlockRow, t: T): string {
  return (b.sections?.length ?? 1) > 1 ? t.day.perSection : t.day.inTotal;
}

/** Heading above the stepper: "Sets" or "Herhalingen per deel". */
export function stepperLabel(b: BlockRow, t: T): string {
  return logsRounds(b) ? t.day.setsUnit : fill(t.day.repsUnit, { per: repsUnit(b, t) });
}

export function countValue(n: number): string {
  return `${n}×`;
}

/** Non-kata labels read "Warming-up: foam roll, …": name before the colon, detail after. */
export function splitLabel(label: string | null): { name: string; detail: string | null } {
  const text = label ?? "";
  const i = text.indexOf(": ");
  return i === -1
    ? { name: text, detail: null }
    : { name: text.slice(0, i), detail: text.slice(i + 2).trim() || null };
}

/**
 * Two rests, always: between reps, and between sets. A set is all reps of one
 * section, or one round of a workout; the two never occur together, so both
 * read restSectionSec. 0 s ("doorlopen") is no rest.
 */
export function restPair(b: BlockRow): RestPair {
  const sets = (b.sections?.length ?? 1) * b.rounds;
  return {
    rep: b.restRepSec ? fmtRest(b.restRepSec) : null,
    set: b.restSectionSec && sets > 1 ? fmtRest(b.restSectionSec) : null,
  };
}

function kataLines(b: BlockRow, t: T): string[] {
  const sections = b.split === "full" ? t.day.fullKata : sectionsArrow(b);
  const first = b.format === "emom" ? `${sections}, ${fill(t.day.minutes, { n: b.reps ?? 0 })}` : sections;
  return [first, ...(b.vest ? [t.day.vest] : []), ...(b.notes ? [b.notes] : [])];
}

/** EMOM: every minute starts a rep; the kata takes 60 s minus the rest per rep. */
function emomMinutes(b: BlockRow, t: T): EmomMinutes | null {
  if (b.format !== "emom" || !b.reps) return null;
  const rest = Math.min(60, b.restRepSec ?? 0);
  return {
    minutes: b.reps,
    workSec: 60 - rest,
    caption: fill(t.day.emomCaption, { work: fmtRest(60 - rest), rest: fmtRest(rest) }),
  };
}

function formatLabel(format: BlockRow["format"], t: T): string | null {
  return format === "other" ? null : t.day.formats[format];
}

export function blockRow(b: BlockRow, t: T): DayRow {
  if (isKataBlock(b)) {
    const plan = plannedCount(b);
    const v = shownCount(b);
    return {
      id: b.id,
      kata: true,
      name: b.kataName ?? "",
      lines: kataLines(b, t),
      rest: restPair(b),
      value: v === 0 ? t.day.notDone : countValue(v),
      changed: v !== plan,
      planNote: v !== plan ? fill(t.day.plan, { value: countValue(plan) }) : null,
      switchAfter: null,
      badge: formatLabel(b.format, t),
      emom: emomMinutes(b, t),
    };
  }
  const { name, detail } = splitLabel(b.label);
  const min = b.minutes == null ? "" : `${b.minutes} ${t.min}`;
  return {
    id: b.id,
    kata: false,
    name,
    lines: [detail, b.notes].filter((x): x is string => !!x),
    rest: null,
    value: b.skipped ? t.day.notDone : min,
    changed: b.skipped,
    planNote: b.skipped && min ? fill(t.day.plan, { value: min }) : null,
    switchAfter: null,
    badge: null,
    emom: null,
  };
}

function formatBadges(format: BlockRow["format"], t: T): string[] {
  const name = formatLabel(format, t);
  if (!name) return [];
  if (format === "quarter_kata") return [name, t.day.ladderPattern];
  if (format === "emom") return [name, t.day.emomPattern];
  return [name];
}

/**
 * Header for a workout whose kata blocks share a format: its badges, plus the
 * rest when every block has the same (EMOM rest per rep differs per kata).
 */
function workoutHeader(blocks: BlockRow[], t: T): GroupHeader | null {
  const kata = blocks.filter((b) => isKataBlock(b));
  if (kata.length === 0) return null;
  const [first] = kata;
  if (!kata.every((b) => b.format === first.format)) return null;
  const sameRest = kata.every(
    (b) =>
      (b.restRepSec ?? 0) === (first.restRepSec ?? 0) && (b.restSectionSec ?? 0) === (first.restSectionSec ?? 0),
  );
  const badges = formatBadges(first.format, t);
  // EMOM: the rest per rep is whatever the minute leaves; the switch is the only other rest.
  const rest = first.format === "emom" ? { rep: t.day.restOfMinute, set: null } : sameRest ? restPair(first) : null;
  return badges.length > 0 || rest ? { badges, rest } : null;
}

/** Workout rows: the kata switch after a kata row equals its rest between sets. */
function withSwitches(blocks: BlockRow[], rows: DayRow[]): DayRow[] {
  return rows.map((r, i) => {
    const b = blocks[i];
    const next = blocks[i + 1];
    const sec = b.restSectionSec ?? 0;
    return isKataBlock(b) && next && isKataBlock(next) && sec > 0 ? { ...r, switchAfter: fmtRest(sec) } : r;
  });
}

/** Blocks grouped by part (sorted), each group headed by the part's name. */
export function blockGroups(blocks: BlockRow[], t: T): DayGroup[] {
  const parts = [...new Set(blocks.map((b) => b.part))].sort((a, b) => a - b);
  return parts.map((part) => {
    const own = blocks.filter((b) => b.part === part);
    let rows = own.map((b) => blockRow(b, t));
    let header: GroupHeader | null = null;
    if (part === WORKOUT_PART) {
      header = workoutHeader(own, t);
      rows = withSwitches(own, rows);
      if (header?.rest) rows = rows.map((r) => ({ ...r, rest: null }));
      if (header) rows = rows.map((r) => ({ ...r, badge: null }));
    }
    return { part, head: t.parts[part as keyof T["parts"]] ?? "", header, rows };
  });
}

/** Line under the stepper: "Gepland 7. Samen 28 herhalingen." */
export function stepperLine(b: BlockRow, value: number, t: T): string {
  const plan = plannedCount(b);
  return value === 0
    ? fill(t.day.sheetNotDone, { plan })
    : fill(t.day.sheetPlanned, { plan, total: value * repsFactor(b) });
}

// ── Writes ───────────────────────────────────────────────────────────────────

/** One portal write: applied optimistically and sent as the action's FormData. */
export type DayPatch =
  | { kind: "logBlock"; id: string; reps: number | null; skipped: boolean }
  | { kind: "logSession"; id: string; logged: boolean }
  | { kind: "skipSession"; id: string; skipped: boolean }
  | { kind: "athleteNotes"; id: string; text: string };

/** Stepper result for a kata block: the plan is "as planned", 0 is "not done". */
export function repsPatch(b: BlockRow, value: number): DayPatch {
  if (value === 0) return { kind: "logBlock", id: b.id, reps: null, skipped: true };
  return {
    kind: "logBlock",
    id: b.id,
    reps: value === plannedCount(b) ? null : value,
    skipped: false,
  };
}

/** "Gedaan / Niet gedaan" for a block without reps. */
export function donePatch(b: BlockRow, done: boolean): DayPatch {
  return { kind: "logBlock", id: b.id, reps: null, skipped: !done };
}

/** True when the patch would write what the block already holds. */
export function isNoop(b: BlockRow, p: DayPatch): boolean {
  return p.kind === "logBlock" && p.reps === loggedCount(b) && p.skipped === b.skipped;
}

export function patchFields(p: DayPatch): Record<string, string> {
  switch (p.kind) {
    case "logBlock":
      return {
        kind: p.kind,
        id: p.id,
        reps: p.reps == null ? "" : String(p.reps),
        skipped: String(p.skipped),
      };
    case "logSession":
      return { kind: p.kind, id: p.id, logged: String(p.logged) };
    case "skipSession":
      return { kind: p.kind, id: p.id, skipped: String(p.skipped) };
    case "athleteNotes":
      return { kind: p.kind, id: p.id, text: p.text };
  }
}

/** The sessions as the server will return them once the write lands. */
export function applyPatch<S extends SessionRow>(
  sessions: S[],
  p: DayPatch,
  now: Date = new Date(),
): S[] {
  if (p.kind === "logBlock") {
    return sessions.map((s) =>
      s.blocks.some((b) => b.id === p.id)
        ? {
            ...s,
            blocks: s.blocks.map((b) =>
              b.id === p.id
                ? {
                    ...b,
                    ...(logsRounds(b) ? { actualRounds: p.reps } : { actualReps: p.reps }),
                    skipped: p.skipped,
                  }
                : b,
            ),
          }
        : s,
    );
  }
  return sessions.map((s) => {
    if (s.id !== p.id) return s;
    if (p.kind === "logSession")
      return p.logged ? { ...s, loggedAt: now, skippedAt: null } : { ...s, loggedAt: null };
    if (p.kind === "skipSession")
      return p.skipped ? { ...s, skippedAt: now, loggedAt: null } : { ...s, skippedAt: null };
    return { ...s, athleteNotes: p.text.trim() || null };
  });
}
