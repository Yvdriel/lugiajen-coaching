import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SessionPage } from "@/components/training/session-page";
import { shellAthlete } from "@/components/training/shell-athlete";
import { trainingWrite } from "@/features/training/actions";
import { withVli } from "@/features/training/context";
import { todayIso, weekStartOf } from "@/features/training/vli";
import { planWeekOf } from "@/features/training/week-view";
import { getMessages } from "@/i18n/server";
import { getAthleteById } from "@/lib/queries/athletes";
import {
  getActivePlan,
  getSessionById,
  getTimingLookup,
} from "@/lib/queries/training";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const nl = await getMessages();
  const a = await getAthleteById((await params).id);
  return { title: a ? `${a.firstName} ${a.lastName}, ${nl.athlete.training.title}` : nl.athlete.training.title };
}

export default async function CoachSessionPage({
  params,
}: {
  params: Promise<{ id: string; sessionId: string }>;
}) {
  const { id, sessionId } = await params;
  const a = await getAthleteById(id);
  if (!a) notFound();
  const row = await getSessionById(sessionId);
  if (!row || row.athleteId !== a.id) notFound();
  const today = todayIso();
  const [timing, plan] = await Promise.all([
    getTimingLookup(a.id),
    getActivePlan(a.id, row.date),
  ]);

  return (
    <SessionPage
      athlete={shellAthlete(a)}
      session={withVli(row, timing, today)}
      planWeek={planWeekOf(plan, weekStartOf(row.date))}
      today={today}
      basePath={`/athletes/${a.id}/training`}
      mode="coach"
      action={trainingWrite}
    />
  );
}
