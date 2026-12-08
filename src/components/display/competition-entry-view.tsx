import type { ReactNode } from "react";
import { ResultLabel } from "@/components/competition/result-mark";
import { entryRounds, placeText } from "@/components/competition/view";
import { getMessages } from "@/i18n/server";
import type { CompetitionEntry } from "@/lib/queries/competitions";
import { cn } from "@/lib/utils";

/**
 * Presentational pieces of a competition entry, shared by the competition detail
 * (`competition-entries`). No session, no actions, no links.
 */

/** The placement line ("3e plaats" in 600, or muted "Geen plaatsing") and the round reached. */
export async function ResultBadges({ entry }: { entry: CompetitionEntry }) {
  const nl = await getMessages();
  const ui = nl.competition.ui;
  if (entry.resultPlacement == null && !entry.resultRoundReached) return null;
  return (
    <p className="flex flex-wrap gap-x-2 tabular-nums">
      <span className={cn(entry.resultPlacement != null ? "font-semibold" : "text-muted-foreground")}>
        {placeText(ui, entry.resultPlacement)}
      </span>
      {entry.resultRoundReached ? (
        <span className="text-muted-foreground">{entry.resultRoundReached}</span>
      ) : null}
    </p>
  );
}

/**
 * One `li` per round with a kata: the kata (17/22 on the phone) with the round label
 * under it, or the label left of the kata from `md`; the result on the right.
 */
export async function RoundList({
  entry,
  kataNames,
}: {
  entry: CompetitionEntry;
  kataNames: Map<string, string>;
}) {
  const nl = await getMessages();
  const c = nl.competition;
  const rounds = entryRounds(entry, c.rounds, (id) => kataNames.get(id) ?? "?");
  return rounds.map((r) => (
    <li
      key={r.key}
      className="flex min-h-[52px] items-center justify-between gap-3 px-4 py-1.5 md:min-h-11 md:py-2.5"
    >
      <span className="flex min-w-0 flex-col md:flex-row md:items-baseline md:gap-3">
        <span className="text-[17px] leading-[22px] md:text-[15px] md:leading-5">{r.kata}</span>
        <span className="text-[13px] leading-[18px] text-muted-foreground tabular-nums md:order-first md:w-16 md:flex-none">
          {r.label}
        </span>
      </span>
      {r.result ? (
        <ResultLabel
          result={r.result}
          className="flex-none text-[17px] leading-[22px] font-normal md:text-[15px] md:leading-5"
        >
          {c.result[r.result]}
        </ResultLabel>
      ) : (
        <span className="flex-none text-muted-foreground">{c.ui.noResult}</span>
      )}
    </li>
  ));
}

/**
 * The entry's feedback as label and text pairs (two columns from `md`). Returns
 * null when there is nothing to show.
 */
export async function EntryFeedback({
  entry,
  mode = "coach",
  revealCoachFeedback = true,
}: {
  entry: CompetitionEntry;
  mode?: "coach" | "public";
  // Public surfaces only reveal the coach's per-entry feedback once a completed
  // meeting has covered the competition (the reveal happens at the parent meeting).
  // Always revealed for the coach.
  revealCoachFeedback?: boolean;
}) {
  const nl = await getMessages();
  const e = nl.competition.entry;
  const showFeedback = mode === "coach" || revealCoachFeedback;
  // coachNotes is coach-private: never shown in the public portal.
  const items: { label: string; text: string | null }[] = [
    ...(showFeedback
      ? [
          { label: e.feedbackBefore, text: entry.feedbackBefore },
          { label: e.feedbackPerformance, text: entry.feedbackPerformance },
          { label: e.feedbackImprovement, text: entry.feedbackImprovement },
          { label: e.feedbackLesson, text: entry.feedbackLesson },
        ]
      : []),
    ...(mode === "coach" ? [{ label: e.coachNotes, text: entry.coachNotes }] : []),
  ].filter((it) => it.text != null && it.text.trim() !== "");
  if (items.length === 0) return null;
  return (
    <dl className="grid gap-3 md:grid-cols-2 md:gap-x-6">
      {items.map((it) => (
        <div key={it.label} className="flex min-w-0 flex-col">
          <dt className="text-[13px] leading-[18px] text-muted-foreground">{it.label}</dt>
          <dd className="text-[17px] leading-[22px] whitespace-pre-wrap md:text-[15px] md:leading-5">
            {it.text}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Result, rounds and feedback of one entry in a white group, with an optional actions slot. */
export function EntryBody({
  entry,
  kataNames,
  actions,
  mode = "coach",
  revealCoachFeedback = true,
}: {
  entry: CompetitionEntry;
  kataNames: Map<string, string>;
  actions?: ReactNode;
  mode?: "coach" | "public";
  revealCoachFeedback?: boolean;
}) {
  return (
    <div className="flex flex-col gap-3">
      <ResultBadges entry={entry} />
      <ul className="-mx-4 divide-y divide-hairline">
        <RoundList entry={entry} kataNames={kataNames} />
      </ul>
      <EntryFeedback entry={entry} mode={mode} revealCoachFeedback={revealCoachFeedback} />
      {actions ? <div className="flex gap-2">{actions}</div> : null}
    </div>
  );
}
