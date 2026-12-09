"use client";

import { useId, useState } from "react";
import { LONG_DATE } from "@/components/display/feedback-rows";
import { RatingMarks } from "@/components/display/rating-marks";
import { Fields, LongTextRow } from "@/components/ui/form-rows";
import { EmptyLine, Group } from "@/components/ui/grouped-list";
import { RatingPills } from "@/components/ui/rating";
import {
  type CompetitionPrepItem,
  crBeforeField,
  crImprovementField,
  crLessonField,
  crNotesField,
  crPerformanceField,
  crRatingField,
} from "@/features/feedback/schema";
import { useLocale, useMessages } from "@/i18n/client";
import { formatDate } from "@/i18n/format";
import { type FBRegister, fillText, TextField } from "./feedback-fields";

/**
 * Athlete's per-competition reflection (CADET+), shown on the prepare link and as a
 * read-only recap after submit. Renders ONLY competition meta + the athlete's own
 * inputs — never the coach's per-entry feedback (that's revealed at the meeting).
 */
export function CompetitionReflectionFields({
  competitions,
  register,
  readOnly = false,
}: {
  competitions: CompetitionPrepItem[];
  register?: FBRegister;
  readOnly?: boolean;
}) {
  const nl = useMessages();
  const locale = useLocale();
  const cs = nl.feedback.competitionSection;
  const ct = nl.competition.types;

  if (competitions.length === 0) {
    return <EmptyLine>{cs.empty}</EmptyLine>;
  }

  return (
    <div className="flex flex-col gap-3.5 md:gap-6">
      {competitions.map((c) => (
        <Group
          key={c.competitionId}
          as="h3"
          heading={`${c.competitionName}, ${formatDate(c.competitionDate, locale, LONG_DATE)}`}
        >
          <Fields>
            <div className="flex min-h-[52px] items-center justify-between gap-3 px-4 py-2 md:min-h-11">
              <span className="min-w-0 text-[17px] leading-[22px] md:text-[15px] md:leading-5">
                {c.categories.join(", ")}
              </span>
              <span className="flex-none text-muted-foreground">{ct[c.competitionType]}</span>
            </div>

            {readOnly ? (
              <ReadonlyReflection item={c} fields={cs} />
            ) : (
              <>
                <CompetitionRating
                  label={cs.ratingShort}
                  name={crRatingField(c.competitionId)}
                  defaultValue={c.reflection.overallRating}
                />
                <TextField
                  label={cs.before}
                  name={crBeforeField(c.competitionId)}
                  register={register!}
                />
                <TextField
                  label={cs.performance}
                  name={crPerformanceField(c.competitionId)}
                  register={register!}
                />
                <TextField
                  label={cs.improvement}
                  name={crImprovementField(c.competitionId)}
                  register={register!}
                />
                <TextField
                  label={cs.lesson}
                  name={crLessonField(c.competitionId)}
                  register={register!}
                />
                <TextField
                  label={cs.notes}
                  name={crNotesField(c.competitionId)}
                  register={register!}
                  rows={3}
                />
              </>
            )}
          </Fields>
        </Group>
      ))}
    </div>
  );
}

// Kept out of RHF (local state, hidden input) so it works without threading the
// reflection values through the form's default values.
function CompetitionRating({
  label,
  name,
  defaultValue,
}: {
  label: string;
  name: string;
  defaultValue: number | null;
}) {
  const t = useMessages().feedback.form;
  const id = useId();
  const [value, setValue] = useState<number | null>(defaultValue);
  return (
    <LongTextRow label={label} labelId={id}>
      <RatingPills
        labelledBy={id}
        value={value}
        onChange={setValue}
        clearable
        name={name}
        optionLabel={(n) => fillText(t.ratingOption, { n, max: 5 })}
      />
    </LongTextRow>
  );
}

function ReadonlyReflection({
  item,
  fields,
}: {
  item: CompetitionPrepItem;
  fields: {
    rating: string;
    before: string;
    performance: string;
    improvement: string;
    lesson: string;
    notes: string;
  };
}) {
  const { form: t, competitionSection: cs } = useMessages().feedback;
  const r = item.reflection;
  const rows: Array<[string, string | null]> = [
    [fields.before, r.before],
    [fields.performance, r.performance],
    [fields.improvement, r.improvement],
    [fields.lesson, r.lesson],
    [fields.notes, r.notes],
  ];
  return (
    <>
      {r.overallRating != null ? (
        <div className="flex min-h-[52px] items-center justify-between gap-3 px-4 py-2 md:min-h-11">
          <span className="min-w-0 text-[17px] leading-[22px] md:text-[15px] md:leading-5">
            {cs.ratingShort}
          </span>
          <RatingMarks
            value={r.overallRating}
            label={fillText(t.ratingOption, { n: r.overallRating, max: 5 })}
          />
        </div>
      ) : null}
      {rows.map(([label, value]) =>
        value ? (
          <div key={label} className="flex flex-col gap-0.5 px-4 py-3">
            <span className="text-[13px] leading-[18px] text-muted-foreground">{label}</span>
            <span className="text-[17px] leading-[22px] whitespace-pre-wrap md:text-[15px] md:leading-5">
              {value}
            </span>
          </div>
        ) : null,
      )}
    </>
  );
}
