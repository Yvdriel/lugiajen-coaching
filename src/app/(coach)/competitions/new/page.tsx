import type { Metadata } from "next";
import { CompetitionWizard } from "@/components/competition/competition-wizard";
import { getActiveAthletesWithRepertoire } from "@/lib/queries/competitions";
import { getMessages } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const nl = await getMessages();
  return { title: `${nl.competition.new}, ${nl.app.name}` };
}

export default async function NewCompetitionPage() {
  const athletes = await getActiveAthletesWithRepertoire();
  return <CompetitionWizard athletes={athletes} />;
}
