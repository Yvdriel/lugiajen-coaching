import Link from "next/link";
import type { ReactNode } from "react";
import { ClampedText, MoreList } from "@/components/athletes/show-more";
import type { KataRepertoireItem } from "@/components/display/kata-repertoire";
import { DeleteLearningButton } from "@/components/training/delete-learning-button";
import { FOCUS } from "@/components/ui/focus";
import { Group, List, ListNote, Row, type Tone } from "@/components/ui/grouped-list";
import { Chevron, Delta, Mark, NumberBadge } from "@/components/ui/marks";
import { Meter } from "@/components/ui/rating";
import { athleteTabHref } from "@/components/layout/athlete-tabs";
import { RotateLinkButton } from "@/components/athletes/rotate-link-button";
import { SendConsentButton } from "@/components/athletes/send-consent-button";
import { isConsentLinkValid, isPortalBlocked } from "@/features/athletes/consent";
import { allowedSplits } from "@/features/training/schema";
import { fill } from "@/features/training/day-view";
import { formatDays } from "@/features/competitions/dates";
import { formatDate } from "@/i18n/format";
import { getLocale, getMessages } from "@/i18n/server";
import type { Locale } from "@/messages";
import type { getAthleteById } from "@/lib/queries/athletes";
import type { AthleteCompetitionRow } from "@/lib/queries/competitions";
import type { FeedbackRow } from "@/lib/queries/feedback";
import type { KataLibraryItem } from "@/lib/queries/kata";
import type { LearningRow } from "@/lib/queries/training";
import { cn } from "@/lib/utils";

// Groups of the coach athlete profile (Overzicht and its Notities sheet).

type Athlete = NonNullable<Awaited<ReturnType<typeof getAthleteById>>>;

const DATE_LOCALE: Record<Locale, string> = { nl: "nl-NL", en: "en-GB" };

/** "4 december", with the year when it is not this year. Date-only values are UTC. */
export function shortDate(iso: string, locale: Locale) {
  const sameYear = iso.slice(0, 4) === new Date().toISOString().slice(0, 4);
  return formatDate(iso, locale, {
    day: "numeric",
    month: "long",
    year: sameYear ? undefined : "numeric",
    timeZone: "UTC",
  });
}

const LONG: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" };

function longDate(iso: string, locale: Locale) {
  return formatDate(iso, locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/** Empty state of an Overzicht group: its heading over a white group with one muted line. */
export function ProfileEmptyGroup({ heading, children }: { heading: ReactNode; children: ReactNode }) {
  return (
    <Group heading={heading}>
      <List>
        <ListNote>{children}</ListNote>
      </List>
    </Group>
  );
}

/** Wedstrijdkata in round order and ontwikkelkata: latest score, change, or the allowed splits. */
export async function ProfileKataGroups({
  athleteId,
  items,
  library,
  kataFocus,
}: {
  athleteId: string;
  items: KataRepertoireItem[];
  library: KataLibraryItem[];
  kataFocus?: string | null;
}) {
  const nl = await getMessages();
  const locale = await getLocale();
  const p = nl.athlete.profile;
  const lib = new Map(library.map((k) => [k.id, k]));
  const list = new Intl.ListFormat(locale, { type: "conjunction" });
  const focus = kataFocus?.trim().toLocaleLowerCase(locale);

  const row = (k: KataRepertoireItem, round: boolean) => {
    const scored = k.proficiency != null;
    const prev = k.trend.length > 1 ? k.trend[k.trend.length - 2] : null;
    const delta = scored && prev != null ? k.proficiency! - prev : null;
    const isFocus = !!focus && k.kataName.toLocaleLowerCase(locale) === focus;
    const libItem = lib.get(k.kataId);
    const detail =
      scored && k.lastAssessmentDate
        ? [fill(p.assessedOn, { date: shortDate(k.lastAssessmentDate, locale) }), isFocus ? p.kataFocus : null]
            .filter(Boolean)
            .join(", ")
        : libItem
          ? list.format(allowedSplits(libItem).map((s) => p.splits[s]))
          : undefined;
    return (
      <Row
        key={k.id}
        href={`/athletes/${athleteId}?tab=scoring&scoreKata=${k.kataId}`}
        leading={round && k.roundOrder != null ? <NumberBadge>{k.roundOrder}</NumberBadge> : null}
        label={k.kataName}
        secondary={detail}
        trailing={
          scored ? (
            <>
              <span className="flex items-center gap-2.5 max-md:hidden">
                <Meter value={k.proficiency!} />
                <Delta value={delta} className="w-7 text-[13px]" />
              </span>
              <span className="flex flex-col items-end md:hidden">
                <span className="text-[17px] leading-[22px] font-semibold tabular-nums">
                  {k.proficiency}
                </span>
                <Delta value={delta} className="text-[13px] leading-[18px]" />
              </span>
            </>
          ) : null
        }
        value={scored ? undefined : nl.kata.noAssessment}
        valueTone="muted"
      />
    );
  };

  const competition = items.filter((k) => k.isCompetitionKata);
  const development = items.filter((k) => !k.isCompetitionKata);

  if (items.length === 0) {
    return <ProfileEmptyGroup heading={p.competitionKata}>{nl.kata.empty}</ProfileEmptyGroup>;
  }
  return (
    <>
      {competition.length > 0 ? (
        <Group heading={p.competitionKata}>
          <List>{competition.map((k) => row(k, true))}</List>
        </Group>
      ) : null}
      {development.length > 0 ? (
        <Group heading={p.developmentKata}>
          <List>{development.map((k) => row(k, false))}</List>
        </Group>
      ) : null}
    </>
  );
}

/** The latest competitions with placement and category; the full list is on the Wedstrijden tab. */
export async function ProfileCompetitionsGroup({
  athleteId,
  rows,
  limit = 3,
}: {
  athleteId: string;
  rows: AthleteCompetitionRow[];
  limit?: number;
}) {
  const nl = await getMessages();
  const locale = await getLocale();
  const p = nl.athlete.profile;
  if (rows.length === 0) {
    return (
      <ProfileEmptyGroup heading={nl.competition.title}>
        {nl.athlete.overview.noCompetitions}
      </ProfileEmptyGroup>
    );
  }
  return (
    <Group heading={fill(p.competitionsTotal, { n: rows.length })}>
      <List>
        {rows.slice(0, limit).map((r) => (
          <Row
            key={r.entry.id}
            href={athleteTabHref(athleteId, "competitions")}
            label={r.competitionName}
            secondary={[
              formatDays(
                { date: r.competitionDate, endDate: r.competitionEndDate },
                locale,
                nl.competition.ui.dateRange,
              ),
              nl.competition.types[r.competitionType].toLocaleLowerCase(locale),
              r.entry.category,
            ]
              .filter(Boolean)
              .join(", ")}
            value={
              r.entry.resultPlacement != null
                ? fill(p.placement, { n: r.entry.resultPlacement })
                : undefined
            }
            valueTone="strong"
          />
        ))}
      </List>
    </Group>
  );
}

/** Link to the latest gesprek with its number and counts. Nothing when there is none. */
export async function ProfileLatestMeeting({
  athleteId,
  feedback,
  goals,
  actions,
  tone,
  as = "h2",
  className,
}: {
  athleteId: string;
  feedback: FeedbackRow | null;
  goals: number;
  actions: number;
  tone?: Tone;
  as?: "h2" | "h3";
  className?: string;
}) {
  if (!feedback) return null;
  const nl = await getMessages();
  const locale = await getLocale();
  const p = nl.athlete.profile;
  const secondary = [
    fill(p.meetingNumber, { n: feedback.meetingNumber }),
    goals > 0 ? (goals === 1 ? p.goalCount : fill(p.goalsCount, { n: goals })) : null,
    actions > 0 ? (actions === 1 ? p.actionCount : fill(p.actionsCount, { n: actions })) : null,
  ]
    .filter(Boolean)
    .join(", ");
  return (
    <Group heading={p.latestMeeting} as={as} flush={tone === "ground"} className={className}>
      <List tone={tone}>
        <Row
          href={`/athletes/${athleteId}/feedback/${feedback.id}`}
          label={longDate(feedback.meetingDate, locale)}
          secondary={secondary}
        />
      </List>
    </Group>
  );
}

/** Portal blocked for want of parental consent: shown under the header on every tab. */
export async function ConsentNotice({ athlete }: { athlete: Athlete }) {
  if (athlete.parentalConsentAt || !isPortalBlocked(athlete)) return null;
  const nl = await getMessages();
  const locale = await getLocale();
  const t = nl.athlete.privacy;
  return (
    <section
      aria-label={t.section}
      className="flex flex-col gap-1 rounded-[14px] bg-card px-4 py-3.5 md:flex-row md:items-center md:justify-between md:gap-4"
    >
      <div className="flex min-w-0 flex-col">
        <p className="font-semibold text-destructive">{t.portalBlocked}</p>
        {isConsentLinkValid(athlete) && athlete.consentTokenExpiresAt ? (
          <p className="text-[13px] leading-[18px] text-muted-foreground">
            {t.consentPending} {formatDate(athlete.consentTokenExpiresAt, locale, LONG)}
          </p>
        ) : athlete.consentToken ? (
          <p className="text-[13px] leading-[18px] text-muted-foreground">{t.consentExpired}</p>
        ) : null}
      </div>
      <SendConsentButton
        athleteId={athlete.id}
        hasEmail={!!athlete.contactEmail}
        resend={athlete.consentToken != null}
        className="flex-none"
      />
    </section>
  );
}

/** Consent state, the athlete PDF and a fresh share link. */
export async function ProfilePrivacyGroup({ athlete }: { athlete: Athlete }) {
  const nl = await getMessages();
  const locale = await getLocale();
  const t = nl.athlete.privacy;
  const blocked = !athlete.parentalConsentAt && isPortalBlocked(athlete);

  let status: ReactNode = null;
  if (athlete.parentalConsentAt) {
    status = (
      <Row
        leading={<Mark kind="tick" />}
        label={`${t.consentGivenOn} ${formatDate(athlete.parentalConsentAt, locale, LONG)}`}
        secondary={athlete.parentalConsentName ? `${t.consentBy} ${athlete.parentalConsentName}` : undefined}
      />
    );
  } else if (!blocked && !athlete.contactEmail) {
    status = <Row label={<span className="text-muted-foreground">{t.noContactEmail}</span>} />;
  }

  return (
    <Group heading={t.section}>
      <List>
        {status}
        <li className="max-md:hidden">
          <a
            href={`/api/athletes/${athlete.id}/pdf`}
            target="_blank"
            rel="noopener"
            className={cn(
              "flex min-h-11 w-full items-center justify-between gap-3 py-2.5 pr-3 pl-4",
              FOCUS,
              "focus-visible:-outline-offset-2",
            )}
          >
            <span>{nl.common.downloadPdf}</span>
            <Chevron />
          </a>
        </li>
        <li>
          <RotateLinkButton athleteId={athlete.id} />
        </li>
      </List>
    </Group>
  );
}

/**
 * The athlete's notes, newest first: date over the text. On the phone the entries are
 * rows of the white Notities group, under its add row; from `md` they sit in the side panel.
 */
export async function ProfileNotes({
  notes,
}: {
  notes: { id: string; body: string; createdAt: Date }[];
}) {
  const nl = await getMessages();
  const locale = await getLocale();
  if (notes.length === 0) {
    return (
      <p className="text-muted-foreground max-md:min-h-11 max-md:border-t max-md:border-hairline max-md:px-4 max-md:py-3">
        {nl.athlete.notes.empty}
      </p>
    );
  }
  const when = new Intl.DateTimeFormat(DATE_LOCALE[locale], {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  return (
    <ul className="flex flex-col">
      {notes.map((n) => {
        const text = when.format(n.createdAt);
        return (
          <li
            key={n.id}
            className="flex flex-col gap-1 border-t border-hairline py-3 max-md:px-4 md:py-4 md:first:border-t-0 md:first:pt-0 md:last:pb-0"
          >
            <time
              dateTime={n.createdAt.toISOString()}
              className="text-[13px] leading-[18px] text-muted-foreground"
            >
              {text.charAt(0).toLocaleUpperCase(locale) + text.slice(1)}
            </time>
            <p className="text-[17px] leading-[22px] whitespace-pre-wrap md:text-[15px] md:leading-5">
              {n.body}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

const LEARNINGS_SHOWN = 3;

/**
 * Inzichten, newest first: the three newest, then a closing row that reveals the rest
 * in place. Tags of the planning skill's vocabulary read in the UI language; other
 * tags show as stored. Each entry has one small red delete at the end of its meta line.
 */
export async function ProfileLearnings({
  athleteId,
  items,
}: {
  athleteId: string;
  items: LearningRow[];
}) {
  const nl = await getMessages();
  const locale = await getLocale();
  const t = nl.athlete.learnings;
  const tags: Record<string, string> = t.tags;
  const box = "flex flex-col max-md:overflow-hidden max-md:rounded-[14px] max-md:bg-card";

  const entry = (l: LearningRow) => {
    const meta = [
      formatDate(l.createdAt, locale, { day: "numeric", month: "short", year: "numeric" }),
      l.author === "ai" ? t.byAi : t.byCoach,
      l.athleteId === null ? t.global : null,
      ...l.tags.map((tag) => tags[tag] ?? tag),
    ]
      .filter(Boolean)
      .join(", ");
    return (
      <li
        key={l.id}
        className="flex flex-col gap-1 border-t border-hairline py-3 first:border-t-0 max-md:px-4 md:first:pt-0"
      >
        <div className="flex items-start justify-between gap-3">
          <p className="text-[13px] leading-[18px] text-muted-foreground">{meta}</p>
          <DeleteLearningButton
            athleteId={athleteId}
            id={l.id}
            className="-my-[13px] text-[13px] md:-my-[7px]"
          />
        </div>
        <p className="text-[17px] leading-[22px] whitespace-pre-wrap md:text-[15px] md:leading-5">
          {l.body}
        </p>
      </li>
    );
  };

  return (
    <section aria-labelledby="learnings-heading" className="flex flex-col gap-1.5 md:gap-2">
      <h3 id="learnings-heading" className="text-[13px] leading-[18px] font-normal text-muted-foreground max-md:px-4">
        {t.title}
      </h3>
      {items.length === 0 ? (
        <p className={cn(box, "text-muted-foreground max-md:min-h-11 max-md:px-4 max-md:py-3")}>{t.empty}</p>
      ) : (
        <MoreList
          className={box}
          rowClassName="max-md:px-4 md:pt-1"
          head={items.slice(0, LEARNINGS_SHOWN).map(entry)}
          rest={items.slice(LEARNINGS_SHOWN).map(entry)}
          hasRest={items.length > LEARNINGS_SHOWN}
          moreLabel={fill(nl.athlete.profile.allLearnings, { n: items.length })}
          lessLabel={nl.athlete.profile.showLess}
        />
      )}
    </section>
  );
}

/**
 * Height, weight and the physical notes, clamped with "Toon alles". On the phone the
 * group ends in the "Atleet bewerken" row (the header pill is left out there).
 */
export async function ProfilePhysicalGroup({
  athlete,
}: {
  athlete: Pick<Athlete, "id" | "heightCm" | "weightKg" | "physicalNotes">;
}) {
  const nl = await getMessages();
  const o = nl.athlete.overview;
  const p = nl.athlete.profile;
  const notes = athlete.physicalNotes?.trim();
  return (
    <Group heading={o.physical}>
      {/* The last row (edit) is phone-only: from md the row before it is the last one
          drawn, so it must not keep its divider. */}
      <List className="md:[&>li:nth-last-child(2)]:border-b-0">
        <Row
          label={o.height}
          value={athlete.heightCm ? fill(p.cm, { n: athlete.heightCm }) : p.unknown}
          valueTone={athlete.heightCm ? "default" : "muted"}
        />
        <Row
          label={o.weight}
          value={athlete.weightKg ? fill(p.kg, { n: athlete.weightKg }) : p.unknown}
          valueTone={athlete.weightKg ? "default" : "muted"}
        />
        {notes ? (
          <li className="flex min-h-[60px] flex-col justify-center px-4 py-2 md:py-2.5">
            <span className="text-[13px] leading-[18px] text-muted-foreground">
              {nl.athlete.fields.physicalNotes}
            </span>
            <span className="flex flex-col text-[17px] leading-[22px] break-words md:text-[15px] md:leading-5">
              <ClampedText text={notes} moreLabel={p.showAll} lessLabel={p.showLess} />
            </span>
          </li>
        ) : null}
        <li className="md:hidden">
          <Link
            href={`/athletes/${athlete.id}/edit`}
            className={cn(
              "flex min-h-[52px] w-full items-center justify-between gap-3 py-2 pr-3 pl-4",
              FOCUS,
              "focus-visible:-outline-offset-2",
            )}
          >
            <span className="text-[17px] leading-[22px]">{nl.athlete.edit}</span>
            <Chevron />
          </Link>
        </li>
      </List>
    </Group>
  );
}
