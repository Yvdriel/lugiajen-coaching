import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PortalBlocked } from "@/components/display/portal-blocked";
import { isPortalBlocked } from "@/features/athletes/consent";
import { getMessages } from "@/i18n/server";
import { getAthleteByViewToken } from "@/lib/queries/athletes";
import { getSessionById } from "@/lib/queries/training";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const nl = await getMessages();
  return { title: `${nl.portal.title} — ${nl.athlete.training.title}`, robots: { index: false, follow: false } };
}

/** Old session links: the session now lives in the day flow of its date. */
export default async function PortalSessionPage({
  params,
}: {
  params: Promise<{ token: string; sessionId: string }>;
}) {
  const { token, sessionId } = await params;
  const a = await getAthleteByViewToken(token);
  if (!a) notFound();
  if (isPortalBlocked(a)) return <PortalBlocked />;
  const row = await getSessionById(sessionId);
  if (!row || row.athleteId !== a.id) notFound();
  redirect(`/athlete/view/${token}/training?date=${row.date}&session=${row.id}`);
}
