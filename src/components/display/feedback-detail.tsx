import { AthleteAnswers } from "@/components/display/athlete-answers";
import {
  AnswerRow,
  ClaimLine,
  filled,
  LONG_DATE,
  SHORT_DATE,
} from "@/components/display/feedback-rows";
import { EmptyLine, Group, List, Row } from "@/components/ui/grouped-list";
import { SectionTitle } from "@/components/ui/screen";
import { formatDate } from "@/i18n/format";
import { getLocale, getMessages } from "@/i18n/server";
import type {
  FeedbackActionRow,
  FeedbackGoalRow,
  FeedbackKataRatingRow,
  FeedbackRow,
} from "@/lib/queries/feedback";
import { cn } from "@/lib/utils";

/**
 * Read-only gesprek for any template (U12 / CADET / JUNIOR / SENIOR): the athlete's
 * own part next to the coach's part (feedback, goals, action items). Only fields with
 * a value are shown, so the four templates' overlapping field sets share one layout.
 * Two columns when its own box is wide enough, stacked otherwise (or always stacked
 * with `layout="stacked"`); it reads the same inside the coach shell and on the portal.
 */
export type FeedbackDetailProps = {
  form: FeedbackRow;
  kataRatings?: FeedbackKataRatingRow[];
  goals?: FeedbackGoalRow[];
  actions?: FeedbackActionRow[];
  /** Title of the athlete column; "Atleet" when left out. */
  athleteName?: string;
  /** Who reads it: the coach ("Jouw deel") or the athlete and parents (default). */
  audience?: "coach" | "athlete";
  /** The meta line (type, gesprek, date, season); off when the page title says it. */
  showMeta?: boolean;
  /** The athlete's claims on goals and actions inline; off when a side sheet shows them. */
  showClaims?: boolean;
  /**
   * `columns` (default): athlete and coach side by side when the box is wide enough.
   * `stacked`: the athlete's part, then the coach's, each at the full width (the coach
   * screen, whose column is too narrow for two readable halves next to its side sheet).
   */
  layout?: "columns" | "stacked";
  className?: string;
};

export async function FeedbackDetail({
  form,
  kataRatings = [],
  goals = [],
  actions = [],
  athleteName,
  audience = "athlete",
  showMeta = true,
  showClaims = true,
  layout = "columns",
  className,
}: FeedbackDetailProps) {
  const nl = await getMessages();
  const locale = await getLocale();
  const f = nl.feedback;
  const ff = f.fields;
  const d = f.detail;
  const isU12 = form.formType === "U12";

  const goalLabel = (cat: FeedbackGoalRow["category"]): string =>
    cat === "main"
      ? isU12
        ? ff.goalMain
        : ff.goalMainProcess
      : cat === "performance"
        ? ff.goalPerformance
        : cat === "outcome"
          ? ff.goalOutcome
          : ff.kataFocus;
  const claimWord = (claim: keyof typeof f.disposition) =>
    d.athleteClaim.replace("{claim}", f.disposition[claim]);

  const coachRows = (
    [
      ["coachStrength", ff.coachStrength, form.coachStrength],
      ["coachDevelopmentArea", ff.coachDevelopmentArea, form.coachDevelopmentArea],
      [
        "trainingStructureFeedback",
        ff.trainingStructureFeedback,
        form.trainingStructureFeedback,
      ],
      [
        "previousGoalsReview",
        d.coachLabels.previousGoalsReview,
        form.previousGoalsReview,
      ],
      [
        "periodizationNotes",
        d.coachLabels.periodizationNotes,
        form.periodizationNotes,
      ],
      ["physicalPlan", d.coachLabels.physicalPlan, form.physicalPlan],
    ] as const
  ).flatMap(([key, label, value]) => {
    const text = filled(value);
    return text != null ? [{ key, label, text }] : [];
  });

  const meta = [
    f.list.formTypes[form.formType],
    f.list.title
      .replace("{n}", String(form.meetingNumber))
      .replace("{date}", formatDate(form.meetingDate, locale, LONG_DATE))
      .toLocaleLowerCase(locale),
    f.list.season.replace("{season}", form.season),
  ].join(", ");

  const coachEmpty =
    coachRows.length === 0 && goals.length === 0 && actions.length === 0;

  return (
    <div className={cn("@container flex flex-col gap-3.5 md:gap-6", className)}>
      {showMeta ? <p className="px-4 text-muted-foreground">{meta}</p> : null}

      <div
        className={cn(
          "grid items-start",
          layout === "columns"
            ? "gap-6 @2xl:grid-cols-2 @2xl:gap-x-6"
            : "gap-3.5 md:gap-6",
        )}
      >
        <div className="flex min-w-0 flex-col gap-3.5 md:gap-6">
          <SectionTitle
            title={athleteName ?? d.athleteTitle}
            description={d.athleteHint.replace(
              "{date}",
              formatDate(form.meetingDate, locale, SHORT_DATE),
            )}
          />
          <AthleteAnswers form={form} kataRatings={kataRatings} />
        </div>

        <div className="flex min-w-0 flex-col gap-3.5 md:gap-6">
          <SectionTitle
            title={d.coachTitle}
            description={
              audience === "coach" ? d.coachHintCoach : d.coachHintAthlete
            }
          />

          {coachRows.length > 0 ? (
            <Group heading={d.feedback} as="h3">
              <List>
                {coachRows.map(({ key, label, text }) => (
                  <AnswerRow key={key} label={label}>
                    {text}
                  </AnswerRow>
                ))}
              </List>
            </Group>
          ) : null}

          {goals.length > 0 ? (
            <Group heading={f.goals} as="h3">
              <List>
                {goals.map((g) => (
                  <Row
                    key={g.id}
                    label={
                      <>
                        <span className="block text-[13px] leading-[18px] text-muted-foreground">
                          {goalLabel(g.category)}
                        </span>
                        <span className="whitespace-pre-wrap">{g.text}</span>
                      </>
                    }
                    value={f.goalStatus[g.status]}
                    valueTone="muted"
                  >
                    {filled(g.coachReason) ? (
                      <span className="whitespace-pre-wrap text-muted-foreground">
                        {g.coachReason}
                      </span>
                    ) : null}
                    {showClaims && g.athleteDisposition ? (
                      <ClaimLine
                        claim={g.athleteDisposition}
                        word={claimWord(g.athleteDisposition)}
                        reason={g.athleteReason}
                      />
                    ) : null}
                  </Row>
                ))}
              </List>
            </Group>
          ) : null}

          {actions.length > 0 ? (
            <Group heading={f.actionItems} as="h3">
              <List>
                {actions.map((a) => (
                  <Row
                    key={a.id}
                    label={<span className="whitespace-pre-wrap">{a.text}</span>}
                    secondary={[
                      a.kataName ?? f.actions.general,
                      a.carriedFromActionId
                        ? f.goalStatus.carried.toLocaleLowerCase(locale)
                        : null,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                    value={f.disposition[a.coachDisposition]}
                    valueTone="muted"
                  >
                    {filled(a.coachNote) ? (
                      <span className="whitespace-pre-wrap text-muted-foreground">
                        {a.coachNote}
                      </span>
                    ) : null}
                    {showClaims && a.athleteDisposition ? (
                      <ClaimLine
                        claim={a.athleteDisposition}
                        word={claimWord(a.athleteDisposition)}
                        reason={a.athleteReason}
                      />
                    ) : null}
                  </Row>
                ))}
              </List>
            </Group>
          ) : null}

          {coachEmpty ? <EmptyLine>{d.noCoachPart}</EmptyLine> : null}
        </div>
      </div>
    </div>
  );
}
