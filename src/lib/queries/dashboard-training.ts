import { and, asc, eq, gte, inArray, isNull, lte, or } from "drizzle-orm";
import {
  athletes,
  kata,
  trainingBlocks,
  trainingPlans,
  trainingSessions,
} from "@/db/schema";
import { type SessionWithVli, withVli } from "@/features/training/context";
import { loggableFrom, slotEnd } from "@/features/training/day-view";
import { addDays, todayIso, weekStartOf } from "@/features/training/vli";
import { db } from "@/lib/db";

// Read-only training views across athletes, for Vandaag and the sidebar roster.

export type AthleteWeek = {
  id: string;
  firstName: string;
  lastName: string;
  /** A plan overlaps this week, or sessions are written for it. */
  hasPlan: boolean;
  /** This week's sessions, oldest first, blocks attached. */
  sessions: SessionWithVli[];
};

export type TeamWeek = {
  today: string;
  weekStart: string;
  /** Every active athlete, by first name. */
  athletes: AthleteWeek[];
};

// Durations are not shown here, so no section timings are read.
const noTiming = () => null;

/** This week's training for every active athlete. */
export async function getTeamWeek(today: string = todayIso()): Promise<TeamWeek> {
  const weekStart = weekStartOf(today);
  const weekEnd = addDays(weekStart, 6);

  const roster = await db
    .select({
      id: athletes.id,
      firstName: athletes.firstName,
      lastName: athletes.lastName,
    })
    .from(athletes)
    .where(eq(athletes.isActive, true))
    .orderBy(asc(athletes.firstName), asc(athletes.lastName));
  if (roster.length === 0) return { today, weekStart, athletes: [] };
  const ids = roster.map((a) => a.id);

  const [sessions, plans] = await Promise.all([
    db
      .select()
      .from(trainingSessions)
      .where(
        and(
          inArray(trainingSessions.athleteId, ids),
          gte(trainingSessions.date, weekStart),
          lte(trainingSessions.date, weekEnd),
        ),
      )
      .orderBy(asc(trainingSessions.date), asc(trainingSessions.createdAt)),
    db
      .select({ athleteId: trainingPlans.athleteId })
      .from(trainingPlans)
      .where(
        and(
          inArray(trainingPlans.athleteId, ids),
          lte(trainingPlans.startDate, weekEnd),
          gte(trainingPlans.endDate, weekStart),
        ),
      ),
  ]);

  const blocks =
    sessions.length === 0
      ? []
      : (
          await db
            .select({ block: trainingBlocks, kataName: kata.name })
            .from(trainingBlocks)
            .leftJoin(kata, eq(trainingBlocks.kataId, kata.id))
            .where(
              inArray(
                trainingBlocks.sessionId,
                sessions.map((s) => s.id),
              ),
            )
            .orderBy(asc(trainingBlocks.part), asc(trainingBlocks.sortOrder))
        ).map((r) => ({ ...r.block, kataName: r.kataName }));

  const withPlan = new Set(plans.map((p) => p.athleteId));
  const rows = sessions.map((s) =>
    withVli({ ...s, blocks: blocks.filter((b) => b.sessionId === s.id) }, noTiming, today),
  );

  return {
    today,
    weekStart,
    athletes: roster.map((a) => {
      const own = rows.filter((s) => s.athleteId === a.id);
      return { ...a, hasPlan: withPlan.has(a.id) || own.length > 0, sessions: own };
    }),
  };
}

/**
 * Active athletes with a training in today's slot that is neither skipped nor
 * logged on an earlier day (Saturday and Sunday are one slot: the athlete picks the
 * day). One query, for the sidebar.
 */
export async function getTrainsTodayIds(today: string = todayIso()): Promise<string[]> {
  const rows = await db
    .selectDistinct({ id: trainingSessions.athleteId })
    .from(trainingSessions)
    .innerJoin(athletes, eq(trainingSessions.athleteId, athletes.id))
    .where(
      and(
        eq(athletes.isActive, true),
        isNull(trainingSessions.skippedAt),
        or(
          isNull(trainingSessions.loggedAt),
          gte(trainingSessions.loggedAt, new Date(`${today}T00:00:00Z`)),
        ),
        gte(trainingSessions.date, loggableFrom(today)),
        lte(trainingSessions.date, slotEnd(today)),
      ),
    );
  return rows.map((r) => r.id);
}
