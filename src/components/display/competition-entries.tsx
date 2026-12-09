import Link from "next/link";
import type { ReactNode } from "react";
import { entriesCount, fill, placeText } from "@/components/competition/view";
import { EntryFeedback, RoundList } from "@/components/display/competition-entry-view";
import { FOCUS } from "@/components/ui/focus";
import { groupClass, groupHeadingClass } from "@/components/ui/grouped-list";
import { Chevron } from "@/components/ui/marks";
import { ENTRY_ROUNDS } from "@/features/competitions/schema";
import { getMessages } from "@/i18n/server";
import type { CompetitionEntryRow } from "@/lib/queries/competitions";
import { cn } from "@/lib/utils";

/**
 * A competition's entries (K13, M13): one white group per entry with the athlete
 * row (a link that selects it: `?entry=<id>`), its rounds and its feedback. The
 * selected entry is black from `md`; its form fills the side sheet.
 */
export type CompetitionEntriesProps = {
  entries: CompetitionEntryRow[];
  kataNames: Map<string, string>;
  competitionId: string;
  /** The entry whose form is in the side sheet (desktop highlight). */
  selectedId?: string | null;
};

export async function CompetitionEntries({
  entries,
  kataNames,
  competitionId,
  selectedId,
}: CompetitionEntriesProps) {
  const nl = await getMessages();
  const c = nl.competition;
  const ui = c.ui;

  return (
    <section aria-labelledby="competition-entries" className="flex flex-col">
      <h2 id="competition-entries" className={cn(groupHeadingClass, "px-4 pb-1.5")}>
        {entries.length === 0 ? fill(ui.entriesMany, { n: 0 }) : entriesCount(ui, entries.length)}
      </h2>
      {entries.length === 0 ? (
        <p className={groupClass("surface", "min-h-[52px] px-4 py-3.5 text-muted-foreground")}>
          {ui.noEntriesDetail}
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {entries.map((row) => {
            const e = row.entry;
            const selected = e.id === selectedId;
            const name = `${row.athleteFirstName} ${row.athleteLastName}`;
            const hasRounds = ENTRY_ROUNDS.some((r) => Boolean(e[r.kata]));
            const feedback = <EntryFeedback entry={e} mode="coach" />;
            return (
              <ul
                key={e.id}
                aria-label={`${name}, ${e.category}`}
                className={groupClass("surface", "divide-y divide-hairline")}
              >
                <li>
                  <Link
                    href={`/competitions/${competitionId}?entry=${e.id}`}
                    scroll={false}
                    aria-current={selected ? "true" : undefined}
                    className={cn(
                      "flex min-h-16 w-full items-center gap-3 py-2 pr-3 pl-4 md:min-h-[60px] md:py-2.5",
                      selected && "md:bg-primary md:text-primary-foreground",
                      FOCUS,
                      "focus-visible:-outline-offset-2",
                    )}
                  >
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-[17px] leading-[22px] font-semibold md:text-[15px] md:leading-5">
                        {name}
                      </span>
                      <span
                        className={cn(
                          "text-[13px] leading-[18px] text-muted-foreground",
                          selected && "md:text-primary-foreground",
                        )}
                      >
                        {e.category}
                      </span>
                    </span>
                    <span className="flex flex-none flex-col items-end tabular-nums">
                      <span
                        className={cn(
                          "text-[17px] leading-[22px] md:text-[15px] md:leading-5",
                          e.resultPlacement != null
                            ? "font-semibold"
                            : cn("text-muted-foreground", selected && "md:text-primary-foreground"),
                        )}
                      >
                        {placeText(ui, e.resultPlacement)}
                      </span>
                      {e.resultRoundReached ? (
                        <span
                          className={cn(
                            "text-[13px] leading-[18px] text-muted-foreground",
                            selected && "md:text-primary-foreground",
                          )}
                        >
                          {e.resultRoundReached}
                        </span>
                      ) : null}
                      <span
                        className={cn(
                          "text-[13px] leading-[18px] text-muted-foreground max-md:hidden",
                          selected && "md:text-primary-foreground",
                        )}
                      >
                        {selected ? ui.openInPanel : ui.pickToEdit}
                      </span>
                    </span>
                    <Chevron className="md:hidden" />
                  </Link>
                </li>
                {hasRounds ? (
                  <RoundList entry={e} kataNames={kataNames} />
                ) : (
                  <li className="min-h-11 px-4 py-3 text-muted-foreground">{ui.noRounds}</li>
                )}
                <FeedbackItem
                  feedback={feedback}
                  empty={
                    <>
                      <span className="max-md:hidden">{ui.noFeedbackDetail}</span>
                      <span className="md:hidden">{ui.noFeedbackDetailPhone}</span>
                    </>
                  }
                  has={hasFeedback(e)}
                />
              </ul>
            );
          })}
        </div>
      )}
    </section>
  );
}

function hasFeedback(e: CompetitionEntryRow["entry"]): boolean {
  return [
    e.feedbackBefore,
    e.feedbackPerformance,
    e.feedbackImprovement,
    e.feedbackLesson,
    e.coachNotes,
  ].some((t) => t != null && t.trim() !== "");
}

function FeedbackItem({
  feedback,
  empty,
  has,
}: {
  feedback: ReactNode;
  empty: ReactNode;
  has: boolean;
}) {
  return has ? (
    <li className="px-4 pt-3 pb-3.5">{feedback}</li>
  ) : (
    <li className="min-h-11 px-4 py-3 text-muted-foreground">{empty}</li>
  );
}
