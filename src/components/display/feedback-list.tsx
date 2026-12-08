import type { Route } from "next";
import {
  LONG_DATE,
  nextMeetingNumber,
  SHORT_DATE,
} from "@/components/display/feedback-rows";
import { PrimaryLink } from "@/components/ui/actions";
import { EmptyLine, Group, List, Row } from "@/components/ui/grouped-list";
import { Mark } from "@/components/ui/marks";
import { Dock } from "@/components/ui/side-sheet";
import type { FormType } from "@/features/feedback/form-type";
import { formatDate } from "@/i18n/format";
import { getLocale, getMessages } from "@/i18n/server";
import type { FeedbackRow } from "@/lib/queries/feedback";

/**
 * The Gesprekken tab: open gesprekken (waiting for the athlete, or prepared and waiting
 * for the meeting) above the completed ones, each a row with its state that opens the
 * gesprek's own page.
 */
export type FeedbackListProps = {
  items: FeedbackRow[];
  /** Where a row links; default the coach's gesprek page. */
  href?: (item: FeedbackRow) => string;
  /** The coach's "Gesprek N voorbereiden" button (the screen's black button). */
  next?: { athleteId: string; formType: FormType };
};

/** "Gesprek N voorbereiden": starts the next gesprek. In a `Dock`, so it is the screen's black button. */
export async function NextGesprekButton({
  athleteId,
  formType,
  items,
  className,
}: {
  athleteId: string;
  formType: FormType;
  items: { meetingNumber: number; season: string }[];
  className?: string;
}) {
  const f = (await getMessages()).feedback;
  const n = nextMeetingNumber(items, formType);
  return (
    <Dock className={className}>
      <PrimaryLink href={`/athletes/${athleteId}/feedback/new` as Route}>
        {n != null ? f.list.prepareNext.replace("{n}", String(n)) : f.new}
      </PrimaryLink>
    </Dock>
  );
}

export async function FeedbackList({ items, href, next }: FeedbackListProps) {
  const nl = await getMessages();
  const locale = await getLocale();
  const f = nl.feedback;
  const l = f.list;
  const nextButton = next ? (
    <NextGesprekButton {...next} items={items} className="md:justify-start" />
  ) : null;
  if (items.length === 0) {
    return (
      <>
        <EmptyLine>{f.empty}</EmptyLine>
        {nextButton}
      </>
    );
  }

  const link = (it: FeedbackRow) =>
    href ? href(it) : `/athletes/${it.athleteId}/feedback/${it.id}`;
  const title = (it: FeedbackRow) =>
    l.title
      .replace("{n}", String(it.meetingNumber))
      .replace("{date}", formatDate(it.meetingDate, locale, LONG_DATE));
  const short = (d: Date) => formatDate(d, locale, SHORT_DATE);

  const stateLine = (it: FeedbackRow): string => {
    if (it.status === "awaiting_athlete") {
      return it.athleteOpenedAt
        ? l.awaitingOpened.replace("{date}", short(it.athleteOpenedAt))
        : l.awaitingNotOpened;
    }
    if (it.status === "athlete_submitted") {
      return it.athleteSubmittedAt
        ? l.submittedOn.replace("{date}", short(it.athleteSubmittedAt))
        : l.submitted;
    }
    return [
      l.formTypes[it.formType],
      l.season.replace("{season}", it.season),
      it.completedAt ? l.completedOn.replace("{date}", short(it.completedAt)) : null,
    ]
      .filter(Boolean)
      .join(", ");
  };

  const open = items.filter((it) => it.status !== "completed");
  const done = items.filter((it) => it.status === "completed");

  const rows = (list: FeedbackRow[], isDone: boolean) =>
    list.map((it) => (
      <Row
        key={it.id}
        href={link(it)}
        leading={<Mark kind={isDone ? "tick" : "dot"} label={isDone ? l.done : l.open} />}
        label={<span className="font-semibold">{title(it)}</span>}
        secondary={stateLine(it)}
      />
    ));

  return (
    <div className="flex flex-col gap-3.5 md:gap-6">
      {open.length > 0 ? (
        <Group heading={l.open}>
          <List>{rows(open, false)}</List>
        </Group>
      ) : null}
      {done.length > 0 ? (
        <Group heading={l.done}>
          <List>{rows(done, true)}</List>
        </Group>
      ) : null}
      {nextButton}
    </div>
  );
}
