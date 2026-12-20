import type { ReactNode } from "react";
import {
  type AthleteCompetitionGroup,
  AthleteCompetitionsView,
} from "@/components/competition/athlete-competitions-view";
import {
  entryRounds,
  FEEDBACK_FIELDS,
  feedbackStatus,
  fill,
  placeText,
  todayIso,
} from "@/components/competition/view";
import { EmptyLine } from "@/components/ui/grouped-list";
import { Screen, ScreenMain } from "@/components/ui/screen";
import { entryKataNames } from "@/features/competitions/entry";
import { summarizeAthleteCompetitions } from "@/features/competitions/summary";
import { formatDays, isUpcoming } from "@/features/competitions/dates";
import { getLocale, getMessages } from "@/i18n/server";
import type { AthleteReflectionRow } from "@/lib/queries/competition-reflections";
import type { AthleteCompetitionRow } from "@/lib/queries/competitions";

/**
 * The athlete's Wedstrijden (K8, M8): a summary line, then one group per competition
 * with a row per entry. Picking a row fills the side sheet (desktop) or opens a
 * bottom sheet (phone). Read-only: the coach writes an entry's feedback on the
 * competition page. Used by the coach profile and the public portal; in `public`
 * mode nothing coach-private reaches the client.
 */
export type AthleteCompetitionsProps = {
  rows: AthleteCompetitionRow[];
  kataNames: Map<string, string>;
  mode?: "coach" | "public";
  // Public surface: the athlete's most recent completed meeting date. A competition's
  // coach feedback is revealed once a completed meeting has happened on/after it.
  latestCompletedMeetingDate?: string | null;
  /** The athlete's own reflections (`getAthleteReflections`); shown in the sheet when given. */
  reflections?: AthleteReflectionRow[];
  /** The athlete header (coach profile): the component then renders the whole screen, sheet beside it. */
  header?: ReactNode;
};

export async function AthleteCompetitions({
  rows,
  kataNames,
  mode = "coach",
  latestCompletedMeetingDate = null,
  reflections,
  header,
}: AthleteCompetitionsProps) {
  const nl = await getMessages();
  const locale = await getLocale();
  const c = nl.competition;
  const ui = c.ui;
  if (rows.length === 0) {
    const empty = <EmptyLine>{c.empty}</EmptyLine>;
    return header ? (
      <Screen>
        <ScreenMain>
          {header}
          {empty}
        </ScreenMain>
      </Screen>
    ) : (
      empty
    );
  }

  const coach = mode === "coach";
  const days = (row: AthleteCompetitionRow) =>
    formatDays({ date: row.competitionDate, endDate: row.competitionEndDate }, locale, ui.dateRange);
  const kataName = (id: string) => kataNames.get(id) ?? "?";
  const cs = nl.feedback.competitionSection;
  const e = c.entry;

  const groups = new Map<string, AthleteCompetitionGroup>();
  for (const row of rows) {
    const entry = row.entry;
    let group = groups.get(entry.competitionId);
    if (!group) {
      const r = reflections?.find((x) => x.competitionId === entry.competitionId);
      group = {
        competitionId: entry.competitionId,
        name: row.competitionName,
        meta: [days(row), c.types[row.competitionType].toLowerCase()].join(", "),
        href: coach ? `/competitions/${entry.competitionId}` : null,
        reflection: r
          ? {
              rating: r.overallRating,
              items: [
                { label: cs.notes, text: r.reflectionNotes },
                { label: cs.before, text: r.reflectionBefore },
                { label: cs.performance, text: r.reflectionPerformance },
                { label: cs.improvement, text: r.reflectionImprovement },
                { label: cs.lesson, text: r.reflectionLesson },
              ].filter((it): it is { label: string; text: string } => Boolean(it.text?.trim())),
            }
          : null,
        entries: [],
      };
      groups.set(entry.competitionId, group);
    }

    const revealed =
      coach ||
      (latestCompletedMeetingDate != null && row.competitionDate <= latestCompletedMeetingDate);
    const filled = FEEDBACK_FIELDS.filter((k) => entry[k]?.trim()).length;
    group.entries.push({
      id: entry.id,
      category: entry.category,
      placed: entry.resultPlacement != null,
      place: placeText(ui, entry.resultPlacement),
      roundReached: entry.resultRoundReached,
      rounds: entryRounds(entry, c.rounds, kataName),
      status: coach ? feedbackStatus(ui, filled) : null,
      noFeedback: filled === 0,
      // Coach-private fields and unrevealed feedback never leave the server in public mode.
      feedback: revealed
        ? [
            { label: e.feedbackBefore, text: entry.feedbackBefore },
            { label: e.feedbackPerformance, text: entry.feedbackPerformance },
            { label: e.feedbackImprovement, text: entry.feedbackImprovement },
            { label: e.feedbackLesson, text: entry.feedbackLesson },
            ...(coach ? [{ label: e.coachNotes, text: entry.coachNotes }] : []),
          ].filter((it): it is { label: string; text: string } => Boolean(it.text?.trim()))
        : [],
    });
  }

  const summary = summarizeAthleteCompetitions(
    rows.map((r) => ({
      placement: r.entry.resultPlacement,
      katas: entryKataNames(r.entry, kataNames),
    })),
  );
  const { first, second, third } = summary.podium;
  const podium = first + second + third;
  const today = todayIso();
  const next = rows
    .filter((r) => isUpcoming({ date: r.competitionDate, endDate: r.competitionEndDate }, today))
    .sort((a, b) => a.competitionDate.localeCompare(b.competitionDate))[0];

  const entriesLabel =
    rows.length === 1 ? ui.entriesSummaryOne : fill(ui.entriesSummaryMany, { n: rows.length });
  const competitionsLabel =
    groups.size === 1 ? ui.competitionsOne : fill(ui.competitionsMany, { n: groups.size });
  const summaryLine = [
    podium > 0 ? fill(ui.podiumLine, { n: podium, first, second, third }) : ui.noPodium,
    summary.mostKata ? fill(ui.mostKataLine, { kata: summary.mostKata }) : null,
    next
      ? fill(ui.nextPlanned, { name: next.competitionName, date: days(next) })
      : ui.nothingPlanned,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <AthleteCompetitionsView
      mode={mode}
      summaryHead={fill(ui.summaryHead, { entries: entriesLabel, competitions: competitionsLabel })}
      summaryLine={summaryLine}
      groups={[...groups.values()]}
      header={header}
    />
  );
}
