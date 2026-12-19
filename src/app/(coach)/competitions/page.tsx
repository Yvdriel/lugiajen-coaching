import type { Metadata } from "next";
import { CompetitionsScreen } from "@/components/competition/competitions-screen";
import { fill, todayIso } from "@/components/competition/view";
import { CompetitionList } from "@/components/display/competition-list";
import { isUpcoming } from "@/features/competitions/dates";
import { getCompetitionsList } from "@/lib/queries/competitions";
import { getMessages } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const nl = await getMessages();
  return { title: `${nl.competition.title}, ${nl.app.name}` };
}

export default async function CompetitionsPage() {
  const nl = await getMessages();
  const items = await getCompetitionsList();
  const today = todayIso();
  const ui = nl.competition.ui;

  const upcoming = items.filter((it) => isUpcoming(it, today)).length;
  const past = items.length - upcoming;
  const caption =
    upcoming > 0
      ? fill(ui.caption, { past, upcoming })
      : fill(ui.captionNone, { past });

  return (
    <CompetitionsScreen caption={caption} today={today}>
      <CompetitionList items={items} today={today} />
    </CompetitionsScreen>
  );
}
