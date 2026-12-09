import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PortalBlocked } from "@/components/display/portal-blocked";
import { DayFlow } from "@/components/training/day-flow";
import { TrainingPage } from "@/components/training/training-page";
import { isPortalBlocked } from "@/features/athletes/consent";
import { portalTrainingWrite } from "@/features/training/actions";
import { loadDayFlow, loadTrainingPage } from "@/features/training/page-data";
import { getMessages } from "@/i18n/server";
import { getAthleteByViewToken } from "@/lib/queries/athletes";

// Athlete writes land here (log, skip, notes), so no ISR.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const nl = await getMessages();
  return { title: `${nl.portal.title}, ${nl.athlete.training.title}`, robots: { index: false, follow: false } };
}

export default async function PortalTrainingPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ view?: string; week?: string; date?: string; session?: string }>;
}) {
  const { token } = await params;
  const q = await searchParams;
  const a = await getAthleteByViewToken(token);
  if (!a) notFound();
  if (isPortalBlocked(a)) return <PortalBlocked />;
  // No `view`: the day flow (today, or `?date=`). The week sheet, agenda and
  // progress stay behind `?view=`.
  if (q.view === undefined) {
    const day = await loadDayFlow(a.id, q);
    return (
      <DayFlow
        key={day.grid.weekStart}
        token={token}
        data={day}
        action={portalTrainingWrite.bind(null, token)}
      />
    );
  }
  const data = await loadTrainingPage(a.id, q, "public");
  const basePath = `/athlete/view/${token}/training`;

  // `wide`: the training views keep their own centered 1400px box (TrainingPage);
  // the brand line aligns to it. The back link to the day flow carries a chevron,
  // so it drops the underline like every other navigating row of the portal.
  return (
    <div data-public-width="wide" className="[&_a[href$='/training']>span]:no-underline">
      <TrainingPage
        mode="public"
        athleteId={a.id}
        firstName={a.firstName}
        backHref={basePath}
        data={data}
        basePath={basePath}
      />
    </div>
  );
}
