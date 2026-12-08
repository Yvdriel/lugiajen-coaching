import Link from "next/link";
import { LONG_DATE } from "@/components/display/feedback-rows";
import { textLinkClass } from "@/components/ui/actions";
import { EmptyLine, groupClass } from "@/components/ui/grouped-list";
import { RatingDots } from "@/components/ui/rating";
import type { MeetingCompetition } from "@/features/feedback/competitions";
import type { CompetitionEntry } from "@/lib/queries/competitions";
import { formatDate } from "@/i18n/format";
import { getLocale, getMessages } from "@/i18n/server";

/**
 * Coach-only, read-only competition section for the meeting (CADET+). Per competition
 * it pairs the athlete's single reflection against the coach's per-entry feedback (one
 * block per category), field by field: lining up the two reads is the point. Three
 * columns when its box is wide enough, stacked pairs otherwise. Coach-private (renders
 * coach feedback), so never used on athlete surfaces.
 */
export async function CompetitionMeetingPanel({
  competitions,
  athleteName,
}: {
  competitions: MeetingCompetition[];
  /** Heads the athlete column ("Atleet" when left out). */
  athleteName?: string;
}) {
  const nl = await getMessages();
  const locale = await getLocale();
  const cs = nl.feedback.competitionSection;
  const t = nl.feedback.detail.competitions;
  const e = nl.competition.entry;
  const ct = nl.competition.types;

  if (competitions.length === 0) {
    return <EmptyLine>{cs.empty}</EmptyLine>;
  }

  const athleteColumn = athleteName ?? cs.athleteColumn;
  const feeling = athleteName
    ? t.feeling.replace("{name}", athleteName)
    : t.feelingGeneric;

  const dimensions = [
    { coach: "feedbackBefore", reflection: "before", label: e.feedbackBefore },
    {
      coach: "feedbackPerformance",
      reflection: "performance",
      label: e.feedbackPerformance,
    },
    {
      coach: "feedbackImprovement",
      reflection: "improvement",
      label: e.feedbackImprovement,
    },
    { coach: "feedbackLesson", reflection: "lesson", label: e.feedbackLesson },
  ] as const;

  return (
    <div className="flex flex-col gap-3.5 md:gap-6">
      {competitions.map((c) => {
        const r = c.reflection;
        const meta = [
          formatDate(c.competitionDate, locale, LONG_DATE),
          ct[c.competitionType].toLocaleLowerCase(locale),
          c.categories.join(", "),
        ]
          .filter(Boolean)
          .join(", ");
        return (
          <section
            key={c.competitionId}
            aria-label={c.competitionName}
            className={groupClass("surface", "@container divide-y divide-hairline")}
          >
            <div className="flex min-h-[60px] flex-col gap-2 px-4 py-2.5 @md:flex-row @md:items-center @md:justify-between @md:gap-3">
              <span className="flex min-w-0 flex-col">
                <span className="text-[17px] leading-[22px] font-semibold md:text-[15px] md:leading-5">
                  {c.competitionName}
                </span>
                <span className="text-[13px] leading-[18px] text-muted-foreground">{meta}</span>
              </span>
              {r?.overallRating != null ? (
                <span className="flex flex-none items-center justify-between gap-3 @md:flex-col @md:items-end @md:gap-0.5">
                  <span className="order-2 @md:order-1">
                    <RatingDots
                      value={r.overallRating}
                      label={nl.feedback.detail.outOf
                        .replace("{value}", String(r.overallRating))
                        .replace("{max}", "5")}
                    />
                  </span>
                  <span className="order-1 text-[13px] leading-[18px] text-muted-foreground @md:order-2">
                    {feeling}
                  </span>
                </span>
              ) : null}
            </div>

            {!r ? (
              <p className="px-4 py-2.5 text-muted-foreground">{cs.noReflection}</p>
            ) : null}

            {c.entries.map((entry) => {
              const coachColumn = t.coachAt.replace("{category}", entry.category);
              const coachEmpty = dimensions.every((d) => entryField(entry, d.coach) == null);
              return (
                <div key={entry.id} className="flex flex-col">
                  <div className="hidden gap-4 px-4 pt-2 text-[13px] leading-[18px] text-muted-foreground @xl:grid @xl:grid-cols-[132px_minmax(0,1fr)_minmax(0,1fr)]">
                    <span />
                    <span>{athleteColumn}</span>
                    <span>{coachColumn}</span>
                  </div>
                  <div className="flex flex-col divide-y divide-hairline">
                    {dimensions.map((d) => (
                      <PairRow
                        key={d.coach}
                        label={d.label}
                        athleteLabel={athleteColumn}
                        coachLabel={coachColumn}
                        athlete={r ? reflectionField(r, d.reflection) : null}
                        coach={entryField(entry, d.coach)}
                        empty={t.notFilled}
                      />
                    ))}
                    {coachEmpty ? (
                      <div className="flex min-h-[52px] items-center justify-between gap-2 py-1 pr-2 pl-4 md:min-h-11">
                        <span className="min-w-0 text-muted-foreground">
                          {t.noCoachFeedback.replace("{category}", entry.category)}
                        </span>
                        <Link
                          href={`/competitions/${c.competitionId}`}
                          aria-label={t.completeLabel.replace("{name}", c.competitionName)}
                          className={textLinkClass("flex-none px-2")}
                        >
                          {t.complete}
                        </Link>
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}

            {r?.reflectionNotes ? (
              <div className="flex flex-col gap-0.5 px-4 py-2.5">
                <span className="text-[13px] leading-[18px] text-muted-foreground">{cs.notes}</span>
                <span className="text-[17px] leading-[22px] whitespace-pre-wrap md:text-[15px] md:leading-5">
                  {r.reflectionNotes}
                </span>
              </div>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}

function PairRow({
  label,
  athleteLabel,
  coachLabel,
  athlete,
  coach,
  empty,
}: {
  label: string;
  athleteLabel: string;
  coachLabel: string;
  athlete: string | null;
  coach: string | null;
  empty: string;
}) {
  const value = (text: string | null) =>
    text ? (
      <span className="text-[17px] leading-[22px] whitespace-pre-wrap md:text-[15px] md:leading-5">
        {text}
      </span>
    ) : (
      <span className="text-muted-foreground">{empty}</span>
    );
  return (
    <div className="flex flex-col gap-2 px-4 py-2.5 @xl:grid @xl:grid-cols-[132px_minmax(0,1fr)_minmax(0,1fr)] @xl:gap-4">
      <span className="font-semibold @xl:text-[13px] @xl:leading-5 @xl:font-normal @xl:text-muted-foreground">
        {label}
      </span>
      <span className="flex flex-col gap-0.5">
        <span className="text-[13px] leading-[18px] text-muted-foreground @xl:sr-only">
          {athleteLabel}
        </span>
        {value(athlete)}
      </span>
      <span className="flex flex-col gap-0.5">
        <span className="text-[13px] leading-[18px] text-muted-foreground @xl:sr-only">
          {coachLabel}
        </span>
        {value(coach)}
      </span>
    </div>
  );
}

function entryField(entry: CompetitionEntry, key: string): string | null {
  const v = (entry as Record<string, unknown>)[key];
  return typeof v === "string" && v !== "" ? v : null;
}

function reflectionField(
  r: NonNullable<MeetingCompetition["reflection"]>,
  key: string,
): string | null {
  const map: Record<string, string | null> = {
    before: r.reflectionBefore,
    performance: r.reflectionPerformance,
    improvement: r.reflectionImprovement,
    lesson: r.reflectionLesson,
  };
  const v = map[key];
  return v && v !== "" ? v : null;
}
