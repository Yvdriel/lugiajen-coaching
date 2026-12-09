import type { AthleteKataItem } from "@/lib/queries/kata";
import { getAthleteKata, getKataLibrary } from "@/lib/queries/kata";
import { getScoringHistory, type ScoringCardRow } from "@/lib/queries/scoring";
import {
  getActivePlan,
  getTimingLookup,
  listSessions,
  listTimings,
  type PlanRow,
  type SessionRow,
  type TimingRow,
} from "@/lib/queries/training";
import { forPortal, type SessionWithVli, withVli } from "./context";
import { isIsoDate, landingDate, loggableFrom, sessionStatus } from "./day-view";
import { weeklyVli, type WeekVli } from "./progress";
import { allowedSplits } from "./schema";
import { addDays, todayIso, type Split, weekStartOf } from "./vli";
import {
  buildWeekGrid,
  groupByMonth,
  mainKata,
  planWeekOf,
  type WeekGrid,
} from "./week-view";

// One loader for the coach and portal training pages; both render the same
// components, so both read the same shape (convention 4).

export type TrainingView = "week" | "agenda" | "progress";
const VIEWS: TrainingView[] = ["week", "agenda", "progress"];
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export type MonthGroup = { month: string; sessions: SessionWithVli[] };

export type KataProgressData = {
  kataId: string;
  kataName: string;
  weeks: { weekStart: string; load: number }[]; // this kata only, done sessions
  cards: ScoringCardRow[]; // oldest → newest
};

export type TrainingPageData = {
  today: string;
  view: TrainingView;
  weekStart: string;
  plan: PlanRow | null;
  planWeek: { index: number; character: string } | null;
  grid: WeekGrid;
  strip: WeekVli[];
  agenda: { upcoming: MonthGroup[]; past: MonthGroup[] } | null;
  progress: {
    kata: KataProgressData[];
    timings: TimingRow[];
    repertoire: (AthleteKataItem & { splits: Split[] })[];
  } | null;
};

export function parseView(v: string | undefined): TrainingView {
  return VIEWS.includes(v as TrainingView) ? (v as TrainingView) : "week";
}

export async function loadTrainingPage(
  athleteId: string,
  q: { view?: string; week?: string },
  mode: "coach" | "public",
): Promise<TrainingPageData> {
  const today = todayIso();
  const prep = (s: SessionRow) => {
    const v = withVli(s, timing, today);
    return mode === "public" ? forPortal(v) : v;
  };
  const view = parseView(q.view);
  const weekStart = weekStartOf(q.week && ISO.test(q.week) ? q.week : today);

  const [plan, timing] = await Promise.all([
    getActivePlan(athleteId, weekStart),
    getTimingLookup(athleteId),
  ]);

  // Strip: six weeks back up to the later of this week and the plan's end.
  const stripFrom = addDays(weekStart, -42);
  const stripTo = addDays(
    plan && plan.endDate > weekStart ? weekStartOf(plan.endDate) : weekStart,
    6,
  );
  const sessions = (await listSessions(athleteId, stripFrom, stripTo)).map(prep);
  const strip = weeklyVli({
    sessions,
    planWeeks: plan?.weeks ?? [],
    today,
    from: stripFrom,
    to: stripTo,
  });
  const grid = buildWeekGrid(
    sessions.filter((s) => weekStartOf(s.date) === weekStart),
    weekStart,
  );

  const base: TrainingPageData = {
    today,
    view,
    weekStart,
    plan,
    planWeek: planWeekOf(plan, weekStart),
    grid,
    strip,
    agenda: null,
    progress: null,
  };

  if (view === "agenda") {
    const all = (
      await listSessions(athleteId, addDays(today, -182), addDays(today, 365))
    ).map(prep);
    base.agenda = {
      upcoming: groupByMonth(all.filter((s) => s.date >= today)),
      past: groupByMonth(all.filter((s) => s.date < today).reverse()),
    };
  }

  if (view === "progress") {
    const [repertoire, lib, timings, history] = await Promise.all([
      getAthleteKata(athleteId),
      getKataLibrary(),
      listTimings(athleteId),
      listSessions(athleteId, "2000-01-01", today),
    ]);
    const libById = new Map(lib.map((k) => [k.id, k]));
    const first = history[0]?.date ?? today;
    const weeks = weeklyVli({
      sessions: history,
      planWeeks: [],
      today,
      from: first,
      to: today,
    });
    const cards = await Promise.all(
      repertoire.map((r) => getScoringHistory(athleteId, r.kataId)),
    );
    base.progress = {
      kata: repertoire.map((r, i) => ({
        kataId: r.kataId,
        kataName: r.kataName,
        weeks: weeks.map((w) => ({
          weekStart: w.weekStart,
          load: w.perKata[r.kataId]?.load ?? 0,
        })),
        cards: [...cards[i]].reverse(),
      })),
      timings,
      repertoire: repertoire.map((r) => ({
        ...r,
        splits: allowedSplits(libById.get(r.kataId)!),
      })),
    };
  }

  return base;
}

export type DayFlowData = {
  today: string;
  date: string; // first day of the selected slot (the Friday for Friday to Sunday)
  sessionId: string | null; // `?session=`, when it is a session of that day's slot
  grid: WeekGrid; // the selected day's week
  prevDate: string; // day the week arrows land on
  nextDate: string;
  next: SessionWithVli | null; // first open session after this week whose slot has not passed
};

const NEXT_HORIZON_DAYS = 60; // same lookahead as getTrainingSummary

/**
 * Portal day flow: one week of sessions around `?date=` (default today). Portal
 * only, so every session goes through forPortal before it leaves the server.
 */
export async function loadDayFlow(
  athleteId: string,
  q: { date?: string; session?: string },
): Promise<DayFlowData> {
  const today = todayIso();
  const date = loggableFrom(isIsoDate(q.date) ? q.date : today);
  const weekStart = weekStartOf(date);
  // From the start of today's slot: on a Saturday the Friday session is still to do.
  const open = loggableFrom(today);
  const nextFrom = addDays(weekStart, 7) > open ? addDays(weekStart, 7) : open;

  // The neighbouring weeks ride along so the week arrows know where to land.
  const [timing, around, ahead] = await Promise.all([
    getTimingLookup(athleteId),
    listSessions(athleteId, addDays(weekStart, -7), addDays(weekStart, 13)),
    listSessions(athleteId, nextFrom, addDays(nextFrom, NEXT_HORIZON_DAYS)),
  ]);
  const prep = (s: SessionRow) => forPortal(withVli(s, timing, today));
  const gridOf = (ws: string) =>
    buildWeekGrid(around.filter((s) => weekStartOf(s.date) === ws).map(prep), ws);
  const grid = gridOf(weekStart);
  const next = ahead.find((s) => sessionStatus(s) === "open");

  return {
    today,
    date,
    sessionId:
      grid.days
        .filter((d) => loggableFrom(d.date) === date)
        .flatMap((d) => d.sessions)
        .find((s) => s.id === q.session)?.id ?? null,
    grid,
    prevDate: landingDate(gridOf(addDays(weekStart, -7)), today),
    nextDate: landingDate(gridOf(addDays(weekStart, 7)), today),
    next: next ? prep(next) : null,
  };
}

export type TrainingSummary = {
  week: WeekVli;
  next: { id: string; date: string; kata: string | null; title: string | null } | null;
};

/** For the athlete tab card: this week's numbers and the next session. */
export async function getTrainingSummary(
  athleteId: string,
): Promise<TrainingSummary> {
  const today = todayIso();
  const ws = weekStartOf(today);
  const [plan, sessions] = await Promise.all([
    getActivePlan(athleteId, today),
    listSessions(athleteId, ws, addDays(today, 60)),
  ]);
  const [week] = weeklyVli({
    sessions,
    planWeeks: plan?.weeks ?? [],
    today,
    from: ws,
    to: addDays(ws, 6),
  });
  const n = sessions.find((s) => s.date >= today && s.skippedAt == null);
  return {
    week,
    next: n ? { id: n.id, date: n.date, kata: mainKata(n), title: n.title } : null,
  };
}
