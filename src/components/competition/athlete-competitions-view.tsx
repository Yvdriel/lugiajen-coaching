"use client";

import Link from "next/link";
import { type ReactNode, useState } from "react";
import { TextLink } from "@/components/ui/actions";
import { FOCUS } from "@/components/ui/focus";
import { Group, List, ListNote, Row } from "@/components/ui/grouped-list";
import { PanelBox } from "@/components/ui/panel";
import { RatingDots } from "@/components/ui/rating";
import { Screen, ScreenMain } from "@/components/ui/screen";
import { DetailSheet } from "@/components/ui/side-sheet";
import { useIsDesktop } from "@/components/ui/use-desktop";
import { useMessages } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { ResultLabel, RoundChip } from "./result-mark";
import { fill, type RoundView } from "./view";

type Text = { label: string; text: string };

export type AthleteCompetitionEntry = {
  id: string;
  category: string;
  placed: boolean;
  place: string;
  roundReached: string | null;
  rounds: RoundView[];
  /** Coach only: "Feedback 2 van 4". */
  status: string | null;
  noFeedback: boolean;
  /** Revealed coach feedback (public), or all of it plus the coach notes (coach). */
  feedback: Text[];
};

export type AthleteCompetitionGroup = {
  competitionId: string;
  name: string;
  /** "29 november 2026, nationaal". */
  meta: string;
  /** Coach only: the competition page. */
  href: string | null;
  reflection: { rating: number | null; items: Text[] } | null;
  entries: AthleteCompetitionEntry[];
};

export function AthleteCompetitionsView({
  mode,
  summaryHead,
  summaryLine,
  groups,
  header,
}: {
  mode: "coach" | "public";
  summaryHead: string;
  summaryLine: string;
  groups: AthleteCompetitionGroup[];
  /** The athlete header: given, this renders the whole screen with the sheet beside it (K8). */
  header?: ReactNode;
}) {
  const nl = useMessages();
  const c = nl.competition;
  const ui = c.ui;
  const coach = mode === "coach";
  const desktop = useIsDesktop();
  const [selectedId, setSelectedId] = useState<string | null>(
    groups[0]?.entries[0]?.id ?? null,
  );
  const [open, setOpen] = useState(false);

  const group = groups.find((g) => g.entries.some((e) => e.id === selectedId)) ?? groups[0];
  const entry = group?.entries.find((e) => e.id === selectedId) ?? group?.entries[0];
  const title = group && entry ? `${group.name}, ${entry.category}` : "";

  const main = (
    <>
      <div className="flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <h2 className="text-[17px] leading-[22px] font-semibold">{summaryHead}</h2>
          {coach ? (
            <TextLink href="/competitions" className="max-md:text-[17px]">
              {ui.allCompetitions}
            </TextLink>
          ) : null}
        </div>
        <p className="text-muted-foreground">{summaryLine}</p>
      </div>

      {groups.map((g) => (
        <Group
          key={g.competitionId}
          as="h3"
          heading={
            <span className="flex flex-col items-start md:flex-row md:flex-wrap md:items-baseline md:gap-x-2">
              {g.href ? (
                <Link
                  href={g.href}
                  className={cn(
                    "flex min-h-11 items-end text-[17px] leading-[22px] font-semibold text-foreground underline underline-offset-2 md:min-h-0 md:text-[15px] md:leading-5",
                    FOCUS,
                  )}
                >
                  {g.name}
                </Link>
              ) : (
                <span className="text-[17px] leading-[22px] font-semibold text-foreground md:text-[15px] md:leading-5">
                  {g.name}
                </span>
              )}
              <span>{g.meta}</span>
            </span>
          }
        >
          <List label={g.name}>
            {g.entries.map((en) => {
              const selected = en.id === entry?.id;
              return (
                <Row
                  key={en.id}
                  selected={selected}
                  chevron={!desktop}
                  onClick={() => {
                    setSelectedId(en.id);
                    setOpen(true);
                  }}
                  label={<span className="font-semibold">{en.category}</span>}
                  value={en.place}
                  valueTone={en.placed ? "strong" : "muted"}
                >
                  {en.rounds.length > 0 ? (
                    <span className="flex flex-wrap gap-1.5">
                      {en.rounds.map((r) => (
                        <RoundChip
                          key={r.key}
                          label={r.label}
                          kata={r.kata}
                          result={r.result}
                          resultLabel={r.result ? c.result[r.result].toLowerCase() : undefined}
                        />
                      ))}
                    </span>
                  ) : null}
                  {en.status ? (
                    <span
                      className={cn(
                        "text-[13px] leading-[18px]",
                        en.noFeedback ? "font-semibold" : "text-muted-foreground",
                        selected && "md:text-primary-foreground",
                      )}
                    >
                      {en.status}
                    </span>
                  ) : null}
                </Row>
              );
            })}
          </List>
        </Group>
      ))}
    </>
  );

  const sheet =
    group && entry ? (
      <DetailSheet
        label={`${c.entry.title}, ${title}`}
        caption={group.meta}
        title={title}
        meta={[entry.place, entry.roundReached].filter(Boolean).join(", ")}
        barTitle={title}
        cancelLabel={ui.close}
        open={open}
        onOpenChange={setOpen}
        className={
          header ? undefined : "md:mx-0 md:mb-0 lg:my-0 lg:h-auto lg:max-h-[calc(100dvh-2rem)]"
        }
      >
        <Group heading={ui.roundsHeading} as="h3" flush>
          <List tone="ground">
            {entry.rounds.length === 0 ? (
              <ListNote>{ui.noRounds}</ListNote>
            ) : (
              entry.rounds.map((r) => (
                <Row
                  key={r.key}
                  label={r.kata}
                  secondary={r.label}
                  value={
                    r.result ? (
                      <ResultLabel result={r.result}>{c.result[r.result]}</ResultLabel>
                    ) : (
                      <span className="text-muted-foreground">{ui.noResult}</span>
                    )
                  }
                />
              ))
            )}
          </List>
        </Group>

        {coach || entry.feedback.length > 0 ? (
          <Group heading={coach ? ui.yourFeedback : ui.coachFeedback} as="h3" flush>
            {entry.feedback.length > 0 ? (
              <PanelBox className="flex flex-col gap-2.5 px-3 py-3">
                <TextPairs items={entry.feedback} />
              </PanelBox>
            ) : (
              <p className="text-muted-foreground">{ui.noFeedbackYet}</p>
            )}
            {group.href ? (
              // The entry's form on the competition page is the one place it is written.
              <TextLink
                href={`${group.href}?entry=${entry.id}`}
                className="mt-2 self-start max-md:mt-0 max-md:text-[17px]"
              >
                {entry.noFeedback ? ui.writeFeedback : ui.editFeedback}
              </TextLink>
            ) : null}
          </Group>
        ) : null}

        {group.reflection ? (
          <Group
            heading={fill(ui.reflectionHead, { name: group.name })}
            as="h3"
            flush
            action={
              group.reflection.rating != null ? (
                <RatingDots
                  value={group.reflection.rating}
                  label={fill(ui.ratingOf, { n: group.reflection.rating })}
                  className="text-[13px] leading-[18px]"
                />
              ) : null
            }
          >
            {group.reflection.items.length > 0 ? (
              <PanelBox className="flex flex-col gap-2.5 px-3 py-3">
                <TextPairs items={group.reflection.items} />
              </PanelBox>
            ) : null}
            {coach ? (
              <p className="pt-1.5 text-[13px] leading-[18px] text-muted-foreground">
                {ui.reflectionNote}
              </p>
            ) : null}
          </Group>
        ) : null}

        {group.href ? (
          <TextLink href={group.href} className="self-start max-md:text-[17px]">
            {fill(ui.openCompetition, { name: group.name })}
          </TextLink>
        ) : null}
      </DetailSheet>
    ) : null;

  if (header) {
    return (
      <Screen>
        <ScreenMain>
          {header}
          {main}
        </ScreenMain>
        {sheet}
      </Screen>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-3.5 md:gap-6 lg:flex-row lg:items-start">
      <div className="flex min-w-0 flex-1 flex-col gap-3.5 md:gap-6">{main}</div>
      {sheet}
    </div>
  );
}

function TextPairs({ items }: { items: Text[] }) {
  return (
    <dl className="flex flex-col gap-2.5">
      {items.map((it) => (
        <div key={it.label} className="flex flex-col">
          <dt className="text-[13px] leading-[18px] text-muted-foreground">{it.label}</dt>
          <dd className="text-[17px] leading-[22px] whitespace-pre-wrap md:text-[15px] md:leading-5">
            {it.text}
          </dd>
        </div>
      ))}
    </dl>
  );
}
