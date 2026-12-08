import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { shellAthlete } from "@/components/training/shell-athlete";
import { TrainingPage } from "@/components/training/training-page";
import { trainingWrite } from "@/features/training/actions";
import { loadTrainingPage } from "@/features/training/page-data";
import { getMessages } from "@/i18n/server";
import { getAthleteById } from "@/lib/queries/athletes";
import { getAthleteKata } from "@/lib/queries/kata";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const nl = await getMessages();
  const a = await getAthleteById((await params).id);
  return { title: a ? `${a.firstName} ${a.lastName}, ${nl.athlete.training.title}` : nl.athlete.training.title };
}

export default async function CoachTrainingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ view?: string; week?: string }>;
}) {
  const { id } = await params;
  const q = await searchParams;
  const a = await getAthleteById(id);
  if (!a) notFound();
  // Same kata as the profile's "Nieuwe beoordeling": the first of the repertoire.
  const [data, repertoire] = await Promise.all([loadTrainingPage(a.id, q, "coach"), getAthleteKata(a.id)]);

  return (
    <TrainingPage
      mode="coach"
      athlete={shellAthlete(a)}
      action={trainingWrite}
      newCardKata={repertoire[0]?.kataId ?? null}
      data={data}
      basePath={`/athletes/${a.id}/training`}
    />
  );
}
