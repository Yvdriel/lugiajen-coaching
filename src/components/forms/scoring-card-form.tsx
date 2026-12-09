"use client";

import { type ReactNode, useActionState, useEffect, useId } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { deltaSaid, fill, longDate } from "@/components/kata/scoring-view";
import { PrimaryButton, TextLink } from "@/components/ui/actions";
import { FOCUS } from "@/components/ui/focus";
import {
  ErrorLine,
  FieldInput,
  FieldRow,
  Fields,
  FieldTextarea,
  LongTextRow,
} from "@/components/ui/form-rows";
import { Group, groupClass } from "@/components/ui/grouped-list";
import { Delta } from "@/components/ui/marks";
import { SidePanel } from "@/components/ui/panel";
import { BackLink, Screen, ScreenMain, SectionTitle } from "@/components/ui/screen";
import { Dock, DockNote } from "@/components/ui/side-sheet";
import {
  type ScoringFormState,
  saveScoringCard,
} from "@/features/scoring/actions";
import {
  criteriaForGroup,
  INPUT_CRITERIA,
  type InputCriterionKey,
  TEXT_FIELDS,
  type TextFieldKey,
} from "@/features/scoring/criteria";
import { useLocale, useMessages } from "@/i18n/client";
import type { ScoringCardRow } from "@/lib/queries/scoring";
import { cn } from "@/lib/utils";

type Values = Record<string, string>;

export type ScoringCardFormProps = {
  athleteId: string;
  kataId: string;
  previousCard: ScoringCardRow | null;
  today: string;
  /** Kata name for the title, the side panel caption and a placeholder. */
  kataName?: string;
  /** Round order of the kata in the repertoire, for the side panel caption. */
  roundOrder?: number | null;
  /** The athlete header; the form then renders the whole screen with its side panel. */
  header?: ReactNode;
};

const MIN = 0;
const MAX = 100;
const TEXT_ORDER: readonly TextFieldKey[] = [
  "strengths",
  "priorityImprovements",
  "kataSpecificNotes",
  "coachNotes",
];

function toScore(raw: string | undefined): number | null {
  if (raw == null || raw.trim() === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

/**
 * The score control K5 draws: round minus and plus around the value. The value is
 * also a text field (numeric keyboard), so a first card can be typed instead of stepped.
 */
function ScoreStepper({
  id,
  name,
  value,
  onChange,
  onBlur,
  start,
  emphasis,
  invalid,
  describedBy,
  decrementLabel,
  incrementLabel,
}: {
  id: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  start: number;
  emphasis: boolean;
  invalid: boolean;
  describedBy?: string;
  decrementLabel: string;
  incrementLabel: string;
}) {
  const n = toScore(value);
  const round = cn(
    "flex size-11 flex-none items-center justify-center rounded-full bg-ground disabled:text-chevron md:size-9",
    FOCUS,
  );
  return (
    <div className="flex flex-none items-center gap-0.5 md:gap-1">
      <button
        type="button"
        aria-label={decrementLabel}
        disabled={n == null || n <= MIN}
        onClick={() => n != null && onChange(String(Math.max(MIN, Math.min(MAX, n - 1))))}
        className={round}
      >
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
          <path d="M2 7h10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>
      <input
        id={id}
        name={name}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 3))}
        onBlur={onBlur}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className={cn(
          "h-11 w-11 rounded-lg bg-transparent text-center text-[17px] leading-[22px] tabular-nums md:h-9",
          "aria-invalid:shadow-[inset_0_0_0_1.5px_var(--destructive)]",
          emphasis && "font-semibold",
          FOCUS,
        )}
      />
      <button
        type="button"
        aria-label={incrementLabel}
        disabled={n != null && n >= MAX}
        onClick={() => onChange(String(n == null ? start : Math.max(MIN, Math.min(MAX, n + 1))))}
        className={round}
      >
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
          <path d="M7 2v10M2 7h10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}

export function ScoringCardForm({
  athleteId,
  kataId,
  previousCard,
  today,
  kataName,
  roundOrder,
  header,
}: ScoringCardFormProps) {
  const nl = useMessages();
  const locale = useLocale();
  const uid = useId();
  const formId = `${uid}-score`;
  const s = nl.scoring;
  const f = s.form;
  const [state, formAction, pending] = useActionState<ScoringFormState, FormData>(
    saveScoringCard,
    { ok: false },
  );

  // Scores start on the previous card's values (no change yet); text fields stay blank.
  // Overall impression is derived, not entered, so only the 12 input criteria get fields.
  const defaults: Values = { assessmentDate: today };
  for (const c of INPUT_CRITERIA) {
    defaults[c.key] = previousCard ? String(previousCard[c.key]) : "";
  }
  for (const k of TEXT_FIELDS) defaults[k] = "";

  const {
    register,
    setError,
    control,
    formState: { errors },
  } = useForm<Values>({ mode: "onBlur", defaultValues: defaults });

  useEffect(() => {
    if (!state.fieldErrors) return;
    for (const [key, message] of Object.entries(state.fieldErrors)) {
      setError(key, { message });
    }
  }, [state, setError]);

  const values = useWatch({ control }) as Values;

  const scores = INPUT_CRITERIA.map((c) => toScore(values[c.key]));
  const overall = scores.every((v) => v != null)
    ? Math.round((scores as number[]).reduce((a, b) => a + b, 0) / scores.length)
    : null;
  const before = previousCard?.overallImpression ?? null;
  const overallDelta = overall != null && before != null ? overall - before : 0;
  const changed = previousCard
    ? INPUT_CRITERIA.filter((c) => toScore(values[c.key]) !== previousCard[c.key as InputCriterionKey]).length
    : 0;
  const changedLine = previousCard
    ? `${s.overallHint}, ${
        changed === 0 ? f.changedNone : changed === 1 ? f.changedOne : fill(f.changedMany, { n: changed })
      }`
    : s.overallHint;

  const name = kataName ?? "";
  const cancelHref = `/athletes/${athleteId}?tab=kata&scoreKata=${kataId}`;
  const hasFieldErrors = Object.keys(errors).length > 0;
  const caption = [name || null, roundOrder != null ? `${nl.kata.round.toLowerCase()} ${roundOrder}` : null]
    .filter(Boolean)
    .join(", ");

  const main = (
    <>
      {header}
      <div className="flex flex-col gap-1">
        <BackLink href={cancelHref} className="max-md:hidden">
          {f.backToKata}
        </BackLink>
        <SectionTitle
          className="px-0 max-md:pt-2"
          title={name ? fill(f.title, { name }) : s.newCard}
          description={
            previousCard
              ? fill(f.prefilled, { date: longDate(previousCard.assessmentDate, locale) })
              : f.first
          }
        />
      </div>

      <form
        id={formId}
        action={formAction}
        noValidate
        className="flex flex-col gap-3.5 md:gap-6"
      >
        <input type="hidden" name="athleteId" value={athleteId} />
        <input type="hidden" name="kataId" value={kataId} />

        <section
          aria-label={s.criteria.overallImpression}
          className={groupClass(
            "surface",
            "flex-row items-center justify-between gap-3 px-4 py-3 md:py-3.5",
          )}
        >
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="text-[17px] leading-[22px] font-semibold md:text-[15px] md:leading-5">
              {s.criteria.overallImpression}
            </span>
            <span className="text-[13px] leading-[18px] text-muted-foreground">{changedLine}</span>
          </div>
          <div aria-live="polite" className="flex flex-none flex-col items-end tabular-nums">
            {overall != null ? (
              <span className="flex items-baseline gap-2">
                <span className="text-[34px] leading-[41px] font-bold tracking-[-0.02em]">{overall}</span>
                <Delta
                  value={overallDelta}
                  label={deltaSaid(overallDelta, nl)}
                  className="text-[17px] leading-[22px] md:text-[15px] md:leading-5"
                />
              </span>
            ) : (
              <span className="text-muted-foreground">{f.overallPending}</span>
            )}
            {before != null ? (
              <span className="text-[13px] leading-[18px] text-muted-foreground">
                {s.previous} {before}
              </span>
            ) : null}
          </div>
        </section>

        <div className="flex flex-wrap items-start gap-3.5 md:gap-6">
          {(["technical", "athletic"] as const).map((group) => (
            <Group
              key={group}
              heading={s.groups[group]}
              className="min-w-0 flex-[1_1_340px]"
            >
              <Fields>
                {criteriaForGroup(group).map((c) => {
                  const key = c.key as InputCriterionKey;
                  const label = s.criteria[key];
                  const prev = previousCard ? previousCard[key] : null;
                  const cur = toScore(values[key]);
                  const delta = prev != null && cur != null ? cur - prev : 0;
                  const error = errors[key]?.message as string | undefined;
                  const inputId = `${uid}-${key}`;
                  const errorId = `${inputId}-error`;
                  return (
                    <FieldRow
                      key={key}
                      label={label}
                      htmlFor={inputId}
                      control="auto"
                      className="max-md:pr-2 md:pr-3"
                      hint={
                        prev != null ? (
                          <span className="flex items-baseline gap-1.5 tabular-nums">
                            <span>
                              {s.previous} {prev}
                            </span>
                            <Delta value={delta} label={deltaSaid(delta, nl)} />
                          </span>
                        ) : undefined
                      }
                      error={error}
                      errorId={errorId}
                    >
                      <Controller
                        name={key}
                        control={control}
                        render={({ field }) => (
                          <ScoreStepper
                            id={inputId}
                            name={key}
                            value={field.value ?? ""}
                            onChange={field.onChange}
                            onBlur={field.onBlur}
                            start={prev ?? 50}
                            emphasis={delta !== 0}
                            invalid={Boolean(error)}
                            describedBy={error ? errorId : undefined}
                            decrementLabel={fill(f.lower, { label })}
                            incrementLabel={fill(f.higher, { label })}
                          />
                        )}
                      />
                    </FieldRow>
                  );
                })}
              </Fields>
            </Group>
          ))}
        </div>
      </form>
    </>
  );

  const dateId = `${uid}-date`;
  const dateErrorId = `${dateId}-error`;

  const panel = (
    <SidePanel label={f.explanationLabel} caption={caption || undefined} title={f.explanation}>
      <FieldRow
        label={s.assessmentDate}
        htmlFor={dateId}
        error={errors.assessmentDate?.message}
        errorId={dateErrorId}
        className="px-0 py-0 md:min-h-11"
      >
        <FieldInput
          id={dateId}
          type="date"
          form={formId}
          className="tabular-nums"
          aria-invalid={errors.assessmentDate ? true : undefined}
          aria-describedby={errors.assessmentDate ? dateErrorId : undefined}
          {...register("assessmentDate")}
        />
      </FieldRow>
      {TEXT_ORDER.map((k) => (
        <LongTextRow key={k} label={s.textFields[k]} htmlFor={`${uid}-${k}`} className="px-0 py-0">
          <FieldTextarea
            id={`${uid}-${k}`}
            form={formId}
            rows={k === "priorityImprovements" ? 4 : 3}
            placeholder={fill(f.placeholders[k], { name })}
            {...register(k)}
          />
        </LongTextRow>
      ))}
      <Dock className="md:mt-auto">
        <ErrorLine alert className="text-center md:mr-auto md:text-left">
          {state.message ?? (hasFieldErrors ? f.fixErrors : null)}
        </ErrorLine>
        <DockNote>{pending ? nl.common.loading : null}</DockNote>
        <TextLink href={cancelHref} className="font-normal text-muted-foreground max-md:self-center md:mr-auto">
          {nl.common.cancel}
        </TextLink>
        <PrimaryButton form={formId} disabled={pending}>
          {s.save}
        </PrimaryButton>
      </Dock>
    </SidePanel>
  );

  return (
    <Screen>
      <ScreenMain>{main}</ScreenMain>
      {panel}
    </Screen>
  );
}
