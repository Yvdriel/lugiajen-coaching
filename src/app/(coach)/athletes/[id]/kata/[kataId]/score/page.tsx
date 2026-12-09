import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ShareLinkButton } from "@/components/athletes/share-link-button";
import { ScoringCardForm } from "@/components/forms/scoring-card-form";
import { AthleteShell } from "@/components/layout/athlete-shell";
import { athleteTabHref } from "@/components/layout/athlete-tabs";
import { calculateAge, getCategories } from "@/lib/categories";
import { getAthleteById } from "@/lib/queries/athletes";
import { getAthleteKata } from "@/lib/queries/kata";
import { getLatestScoringCard } from "@/lib/queries/scoring";
import { getMessages } from "@/i18n/server";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string; kataId: string }>;
}): Promise<Metadata> {
  const nl = await getMessages();
  const a = await getAthleteById((await params).id);
  return {
    title: a ? `${nl.scoring.newCard}, ${a.firstName} ${a.lastName}, ${nl.app.name}` : nl.app.name,
  };
}

export default async function ScoreKataPage({
  params,
}: {
  params: Promise<{ id: string; kataId: string }>;
}) {
  const nl = await getMessages();
  const { id, kataId } = await params;
  const athlete = await getAthleteById(id);
  if (!athlete) notFound();

  // Scoring is only allowed for kata in the athlete's repertoire.
  const repertoire = await getAthleteKata(id);
  const entry = repertoire.find((r) => r.kataId === kataId);
  if (!entry) notFound();

  const previousCard = await getLatestScoringCard(id, kataId);
  const today = new Date().toISOString().slice(0, 10);
  const dob = new Date(athlete.dateOfBirth);

  return (
    <ScoringCardForm
      athleteId={id}
      kataId={kataId}
      previousCard={previousCard}
      today={today}
      kataName={entry.kataName}
      roundOrder={entry.roundOrder}
      header={
        <AthleteShell
          athlete={{
            id: athlete.id,
            firstName: athlete.firstName,
            lastName: athlete.lastName,
            beltRank: athlete.beltRank,
            age: calculateAge(dob),
            categories: getCategories(dob),
            isActive: athlete.isActive,
          }}
          tab="kata"
          back={{
            href: `${athleteTabHref(id, "kata")}&scoreKata=${kataId}`,
            label: nl.nav.athleteTabs.kata,
          }}
          phoneTabs={false}
          actions={<ShareLinkButton token={athlete.viewToken} />}
        />
      }
    />
  );
}
