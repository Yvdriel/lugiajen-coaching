import { AnswerRow, filled } from "@/components/display/feedback-rows";
import { EmptyLine, Group, List, Row } from "@/components/ui/grouped-list";
import { RatingDots } from "@/components/ui/rating";
import { getMessages } from "@/i18n/server";
import type {
  FeedbackKataRatingRow,
  FeedbackRow,
} from "@/lib/queries/feedback";
import { cn } from "@/lib/utils";

/**
 * Read-only Side A (athlete self-assessment) and kata self-ratings: the athlete's own
 * answers as groups (scores, answers, kata), with no coach, goal or action content.
 * Used by the public prepare page after sending, the portal's prepared-form card, the
 * coach's gesprek page and the athlete column of `FeedbackDetail`. Empty fields drop out.
 */
export async function AthleteAnswers({
  form,
  kataRatings = [],
  headingLevel = "h3",
  className,
}: {
  form: FeedbackRow;
  kataRatings?: FeedbackKataRatingRow[];
  /** Level of the group headings ("Zelfscores", "Antwoorden"). */
  headingLevel?: "h2" | "h3";
  className?: string;
}) {
  const nl = await getMessages();
  const ff = nl.feedback.fields;
  const d = nl.feedback.detail;
  const sl = d.scoreLabels;
  const outOf = (value: number, max: number) =>
    d.outOf.replace("{value}", String(value)).replace("{max}", String(max));

  const scores = (
    [
      ["athleteFunScore", sl.athleteFunScore, form.athleteFunScore],
      ["selfRatingTraining", sl.selfRatingTraining, form.selfRatingTraining],
      [
        "selfRatingTrainingQuality",
        sl.selfRatingTrainingQuality,
        form.selfRatingTrainingQuality,
      ],
      ["selfRatingMotivation", sl.selfRatingMotivation, form.selfRatingMotivation],
      ["selfRatingBody", sl.selfRatingBody, form.selfRatingBody],
      ["selfRatingRecovery", sl.selfRatingRecovery, form.selfRatingRecovery],
      [
        "selfRatingCompetition",
        sl.selfRatingCompetition,
        form.selfRatingCompetition,
      ],
      ["selfRatingMental", sl.selfRatingMental, form.selfRatingMental],
    ] as const
  ).flatMap(([key, label, value]) =>
    value != null ? [{ key, label, value }] : [],
  );

  const answers = (
    [
      ["athleteProudOf", ff.athleteProudOf, form.athleteProudOf],
      ["athleteHardestThing", ff.athleteHardestThing, form.athleteHardestThing],
      ["athleteShowParents", ff.athleteShowParents, form.athleteShowParents],
      ["athleteMakeMoreFun", ff.athleteMakeMoreFun, form.athleteMakeMoreFun],
      ["athleteNeedsWork", ff.athleteNeedsWork, form.athleteNeedsWork],
      [
        "trainingQualityReflection",
        ff.trainingQualityReflection,
        form.trainingQualityReflection,
      ],
      [
        "trainingPeriodReflection",
        ff.trainingPeriodReflection,
        form.trainingPeriodReflection,
      ],
      ["physicalStateNotes", ff.physicalStateNotes, form.physicalStateNotes],
      [
        "competitionReflection",
        ff.competitionReflection,
        form.competitionReflection,
      ],
      ["mentalPreparation", ff.mentalPreparation, form.mentalPreparation],
      [
        "mentalPreparationReview",
        ff.mentalPreparationReview,
        form.mentalPreparationReview,
      ],
      ["athleteQuestion", ff.athleteQuestion, form.athleteQuestion],
      [
        "athleteDiscussionPoints",
        ff.athleteDiscussionPoints,
        form.athleteDiscussionPoints,
      ],
    ] as const
  ).flatMap(([key, label, value]) => {
    const text = filled(value);
    return text != null ? [{ key, label, text }] : [];
  });

  if (scores.length === 0 && answers.length === 0 && kataRatings.length === 0) {
    return <EmptyLine className={className}>{d.noAnswers}</EmptyLine>;
  }

  return (
    <div className={cn("flex flex-col gap-3.5 md:gap-6", className)}>
      {scores.length > 0 ? (
        <Group heading={d.scores} as={headingLevel}>
          <List>
            {scores.map(({ key, label, value }) => (
              <Row
                key={key}
                label={label}
                trailing={<RatingDots value={value} label={outOf(value, 5)} />}
              />
            ))}
          </List>
        </Group>
      ) : null}

      {answers.length > 0 ? (
        <Group heading={d.answers} as={headingLevel}>
          <List>
            {answers.map(({ key, label, text }) => (
              <AnswerRow key={key} label={label}>
                {text}
              </AnswerRow>
            ))}
          </List>
        </Group>
      ) : null}

      {kataRatings.length > 0 ? (
        <Group heading={d.kataSelf} as={headingLevel}>
          <List>
            {kataRatings.map((k) => (
              <Row
                key={k.kataId}
                label={k.kataName}
                secondary={
                  filled(k.notes) ? (
                    <span className="whitespace-pre-wrap">{k.notes}</span>
                  ) : undefined
                }
                value={k.score != null ? outOf(k.score, 10) : d.noScore}
                valueTone={k.score != null ? "strong" : "muted"}
              />
            ))}
          </List>
        </Group>
      ) : null}
    </div>
  );
}
