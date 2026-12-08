import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CompetitionScreen, type SelectedEntry } from "@/components/competition/competition-screen";
import { CompetitionEntries } from "@/components/display/competition-entries";
import { ENTRY_ROUNDS } from "@/features/competitions/schema";
import { entryToValues } from "@/features/competitions/values";
import {
  getAthletesNotInCompetition,
  getCompetitionById,
  getCompetitionEntries,
} from "@/lib/queries/competitions";
import { getAthleteKata, getKataLibrary } from "@/lib/queries/kata";
import { getCategories } from "@/lib/categories";
import { getLocale, getMessages } from "@/i18n/server";
import { formatDate } from "@/i18n/format";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const nl = await getMessages();
  const comp = await getCompetitionById((await params).id);
  return { title: `${comp?.name ?? nl.competition.title}, ${nl.app.name}` };
}

export default async function CompetitionDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ edit?: string; entry?: string }>;
}) {
  const nl = await getMessages();
  const locale = await getLocale();
  const { id } = await params;
  const { edit, entry } = await searchParams;
  const comp = await getCompetitionById(id);
  if (!comp) notFound();

  const [entries, kataLib, notInComp] = await Promise.all([
    getCompetitionEntries(comp.id),
    getKataLibrary(),
    getAthletesNotInCompetition(comp.id),
  ]);
  const kataNames = new Map(kataLib.map((k) => [k.id, k.name]));

  const editing = edit === "1";
  const picked = entry ? (entries.find((e) => e.entry.id === entry) ?? null) : null;
  // Desktop always shows an entry in the side sheet: the picked one, else the first.
  const selectedRow = picked ?? entries[0] ?? null;

  let selected: SelectedEntry | null = null;
  if (selectedRow) {
    // Kata options for the entry form: that athlete's competition repertoire
    // (fallback to full repertoire) so the per-round selects are never empty.
    const rep = await getAthleteKata(selectedRow.entry.athleteId);
    const compRep = rep.filter((r) => r.isCompetitionKata);
    const options = (compRep.length > 0 ? compRep : rep).map((r) => ({
      kataId: r.kataId,
      kataName: r.kataName,
    }));
    // A saved round kata outside that list stays selectable, or saving would clear it.
    for (const r of ENTRY_ROUNDS) {
      const kataId = selectedRow.entry[r.kata];
      if (kataId && !options.some((o) => o.kataId === kataId)) {
        options.push({ kataId, kataName: kataNames.get(kataId) ?? kataId });
      }
    }
    selected = {
      entryId: selectedRow.entry.id,
      athleteId: selectedRow.entry.athleteId,
      athleteName: `${selectedRow.athleteFirstName} ${selectedRow.athleteLastName}`,
      athleteFirstName: selectedRow.athleteFirstName,
      category: selectedRow.entry.category,
      defaultValues: entryToValues(selectedRow.entry),
      kataOptions: options,
      categories: getCategories(new Date(selectedRow.athleteDateOfBirth)),
      explicit: picked != null,
    };
  }

  const c = nl.competition;
  const longDate = formatDate(comp.date, locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const caption = [
    longDate.charAt(0).toUpperCase() + longDate.slice(1),
    comp.location,
    c.types[comp.competitionType].toLowerCase(),
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <CompetitionScreen
      competition={{
        id: comp.id,
        name: comp.name,
        date: comp.date,
        competitionType: comp.competitionType,
        location: comp.location ?? "",
        notes: comp.notes ?? "",
      }}
      caption={caption}
      dateLabel={formatDate(comp.date, locale, {
        day: "numeric",
        month: "long",
        year: "numeric",
      })}
      editing={editing}
      addAthletes={notInComp}
      selected={selected}
    >
      <CompetitionEntries
        entries={entries}
        kataNames={kataNames}
        competitionId={comp.id}
        selectedId={selected?.entryId ?? null}
      />
    </CompetitionScreen>
  );
}
