import { entriesCount, resultLines } from "@/components/competition/view";
import { Group, List, ListNote, Row } from "@/components/ui/grouped-list";
import { formatDays, isUpcoming, lastDay } from "@/features/competitions/dates";
import { getLocale, getMessages } from "@/i18n/server";
import type { CompetitionListItem } from "@/lib/queries/competitions";
import { cn } from "@/lib/utils";

/**
 * The competitions as two groups, Komend (soonest first) and Geweest (newest
 * first). Each row links to the competition. Server-rendered, no actions.
 */
export type CompetitionListProps = {
  items: CompetitionListItem[];
  /** `YYYY-MM-DD`; a competition still running on this day counts as upcoming. */
  today: string;
};

export async function CompetitionList({ items, today }: CompetitionListProps) {
  const nl = await getMessages();
  const locale = await getLocale();
  const c = nl.competition;
  const ui = c.ui;

  const upcoming = items
    .filter((it) => isUpcoming(it, today))
    .sort((a, b) => a.date.localeCompare(b.date));
  const past = items
    .filter((it) => !isUpcoming(it, today))
    .sort((a, b) => lastDay(b).localeCompare(lastDay(a)));

  const row = (it: CompetitionListItem) => {
    // Past rows show the results (the board's "3e, U21"); upcoming ones the entry count.
    const lines = isUpcoming(it, today) ? null : resultLines(ui, it.placements);
    const value = lines ? (
      <span className="flex flex-col items-end">
        <span>{lines[0]}</span>
        {lines[1] ? (
          <span className="text-[13px] leading-[18px] font-normal text-muted-foreground">
            {lines[1]}
          </span>
        ) : null}
      </span>
    ) : (
      entriesCount(ui, it.entryCount)
    );
    return (
      <Row
        key={it.id}
        href={`/competitions/${it.id}`}
        label={it.name}
        secondary={[
          formatDays(it, locale, ui.dateRange),
          it.location,
          c.types[it.competitionType].toLowerCase(),
        ]
          .filter(Boolean)
          .join(", ")}
        value={<span className="max-md:hidden">{value}</span>}
        valueTone={lines ? "strong" : "muted"}
      >
        <span
          className={cn(
            "-mt-1 flex flex-col text-[15px] leading-5 tabular-nums md:hidden",
            lines ? "font-semibold" : "text-muted-foreground",
          )}
        >
          {lines ? (
            <>
              <span>{lines[0]}</span>
              {lines[1] ? (
                <span className="text-[13px] leading-[18px] font-normal text-muted-foreground">
                  {lines[1]}
                </span>
              ) : null}
            </>
          ) : (
            entriesCount(ui, it.entryCount)
          )}
        </span>
      </Row>
    );
  };

  return (
    <>
      <Group heading={ui.upcoming} id="competitions-upcoming">
        <List>
          {upcoming.length === 0 ? (
            <ListNote>
              <span className="max-md:hidden">{ui.noUpcoming}</span>
              <span className="md:hidden">{ui.noUpcomingPhone}</span>
            </ListNote>
          ) : (
            upcoming.map(row)
          )}
        </List>
      </Group>
      <Group heading={ui.past} id="competitions-past">
        <List>
          {past.length === 0 ? <ListNote>{ui.noPast}</ListNote> : past.map(row)}
        </List>
      </Group>
    </>
  );
}
