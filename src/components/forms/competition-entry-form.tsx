"use client";

import { type FormEvent, useEffect, useRef, useState, useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { ResultChoice } from "@/components/competition/result-choice";
import { fill } from "@/components/competition/view";
import { PrimaryButton } from "@/components/ui/actions";
import {
  ErrorLine,
  FieldInput,
  FieldRow,
  Fields,
  FieldSelect,
  FieldTextarea,
  LongTextRow,
  StatusLine,
} from "@/components/ui/form-rows";
import { Group } from "@/components/ui/grouped-list";
import { Stepper } from "@/components/ui/stepper";
import {
  type EntryFormState,
  updateCompetitionEntry,
} from "@/features/competitions/actions";
import { ENTRY_ROUNDS } from "@/features/competitions/schema";
import type { EntryValues } from "@/features/competitions/values";
import { useMessages } from "@/i18n/client";
import type { Category } from "@/lib/categories";
import { cn } from "@/lib/utils";

export type KataOption = { kataId: string; kataName: string };

export type CompetitionEntryFormProps = {
  competitionId: string;
  athleteId: string;
  entryId: string;
  athleteName: string;
  /** For the kata heading ("uit het repertoire van Sam"). */
  athleteFirstName: string;
  defaultValues: EntryValues;
  kataOptions: KataOption[];
  categories: Category[];
  /** Called after a successful save (the screen closes the phone sheet). */
  onSaved?: () => void;
};

// Label and control on one line in the narrow sheet; the label keeps its width.
const ROW_INLINE = "flex-nowrap [&>div:first-child]:flex-none";

const FEEDBACK = [
  "feedbackBefore",
  "feedbackPerformance",
  "feedbackImprovement",
  "feedbackLesson",
  "coachNotes",
] as const;

/**
 * Result and feedback of one entry (K13 side sheet, M13 bottom sheet): category,
 * placement, round reached, kata and win or loss per round, then the feedback.
 * The black save button closes the form; on the phone it sticks to the sheet's bottom.
 */
export function CompetitionEntryForm({
  competitionId,
  athleteId,
  entryId,
  athleteName,
  athleteFirstName,
  defaultValues,
  kataOptions,
  categories,
  onSaved,
}: CompetitionEntryFormProps) {
  const nl = useMessages();
  const c = nl.competition;
  const ui = c.ui;
  const [state, setState] = useState<EntryFormState>({ ok: false });
  const [pending, startTransition] = useTransition();
  const {
    register,
    control,
    setError,
    clearErrors,
    setValue,
    reset,
    getValues,
    formState: { errors, isDirty },
  } = useForm<EntryValues>({ mode: "onChange", defaultValues });
  const [saved, setSaved] = useState(false);
  const handled = useRef<EntryFormState | null>(null);

  useEffect(() => {
    if (!state.fieldErrors) return;
    for (const [key, message] of Object.entries(state.fieldErrors)) {
      setError(key, { message });
    }
  }, [state, setError]);

  useEffect(() => {
    if (!state.ok || handled.current === state) return;
    handled.current = state;
    reset(getValues());
    // Synchronizing with the server-action result, not deriving render state.
    setSaved(true);
    onSaved?.();
  }, [state, reset, getValues, onSaved]);

  // Submitted by hand, not through `<form action>`: React would reset the uncontrolled
  // fields after the action, and a dropped connection (a sports hall) would throw to
  // the error page. Here the typed values stay and the error shows under the form.
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    const fd = new FormData(e.currentTarget);
    setSaved(false);
    clearErrors();
    startTransition(async () => {
      try {
        setState(await updateCompetitionEntry({ ok: false }, fd));
      } catch {
        setState({ ok: false, message: nl.error.network });
      }
    });
  }

  const legacyCategory =
    defaultValues.category &&
    !categories.includes(defaultValues.category as Category)
      ? defaultValues.category
      : null;
  const katas = useWatch({ control, name: ENTRY_ROUNDS.map((r) => r.kata) });
  const id = (name: string) => `entry-${entryId}-${name}`;
  const status = isDirty ? ui.unsaved : saved ? ui.saved : "";
  // Field errors without a field line of their own (a round's kata or result).
  const otherError = Object.entries(state.fieldErrors ?? {}).find(
    ([key]) => key !== "category" && key !== "resultPlacement",
  )?.[1];

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="id" value={entryId} />
      <input type="hidden" name="competitionId" value={competitionId} />
      <input type="hidden" name="athleteId" value={athleteId} />

      <Fields tone="ground">
        <FieldRow
          label={c.entry.category}
          htmlFor={id("category")}
          error={errors.category?.message}
          errorId={id("category-error")}
          className={ROW_INLINE}
        >
          <FieldSelect
            id={id("category")}
            tone="surface"
            aria-invalid={errors.category ? true : undefined}
            aria-describedby={errors.category ? id("category-error") : undefined}
            {...register("category")}
          >
            {/* keep a legacy free-text category that is not in the age-eligible set */}
            {legacyCategory ? (
              <option value={legacyCategory}>{legacyCategory}</option>
            ) : null}
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </FieldSelect>
        </FieldRow>
        <FieldRow
          label={c.entry.placement}
          labelId={id("placement")}
          control="auto"
          error={errors.resultPlacement?.message}
          errorId={id("placement-error")}
        >
          <Controller
            name="resultPlacement"
            control={control}
            render={({ field }) => (
              <Stepper
                labelledBy={id("placement")}
                name="resultPlacement"
                tone="surface"
                value={field.value ? Number(field.value) : null}
                onChange={(n) => field.onChange(n == null ? "" : String(n))}
                min={1}
                max={99}
                clearable
                emptyLabel={ui.none}
                format={(n) => fill(ui.placeShort, { n })}
                emphasis={Boolean(field.value)}
                decrementLabel={ui.placeLower}
                incrementLabel={ui.placeHigher}
              />
            )}
          />
        </FieldRow>
        <FieldRow label={c.entry.roundReached} htmlFor={id("reached")} className={ROW_INLINE}>
          <FieldInput
            id={id("reached")}
            autoComplete="off"
            placeholder={ui.notFilled}
            list={id("reached-options")}
            className="bg-transparent px-0 text-right"
            {...register("resultRoundReached")}
          />
          <datalist id={id("reached-options")}>
            {ENTRY_ROUNDS.map((r) => (
              <option key={r.labelKey} value={c.rounds[r.labelKey]} />
            ))}
          </datalist>
        </FieldRow>
      </Fields>

      <Group heading={fill(ui.kataFromRepertoire, { name: athleteFirstName })} as="h3" flush>
        <div className="flex flex-col divide-y divide-hairline overflow-hidden rounded-xl bg-ground">
          {ENTRY_ROUNDS.map((r, i) => {
            const label = c.rounds[r.labelKey];
            return (
              <div key={r.kata} className="flex flex-col gap-2 px-4 py-2">
                <div className="flex min-h-11 items-center justify-between gap-3">
                  <label
                    htmlFor={id(r.kata)}
                    className="text-[17px] leading-[22px] tabular-nums md:text-[15px] md:leading-5"
                  >
                    {label}
                  </label>
                  <FieldSelect
                    id={id(r.kata)}
                    tone="surface"
                    className="w-auto max-w-[200px] flex-[0_1_200px]"
                    {...register(r.kata, {
                      onChange: (e: { target: { value: string } }) => {
                        if (!e.target.value) setValue(r.result, "", { shouldDirty: true });
                      },
                    })}
                  >
                    <option value="">{ui.noKata}</option>
                    {kataOptions.map((k) => (
                      <option key={k.kataId} value={k.kataId}>
                        {k.kataName}
                      </option>
                    ))}
                  </FieldSelect>
                </div>
                {katas[i] ? (
                  <Controller
                    name={r.result}
                    control={control}
                    render={({ field }) => (
                      <ResultChoice
                        label={fill(ui.resultOf, { round: label.toLowerCase() })}
                        name={r.result}
                        value={field.value}
                        onChange={field.onChange}
                        winLabel={c.result.win}
                        lossLabel={c.result.loss}
                        className="mb-1"
                      />
                    )}
                  />
                ) : null}
              </div>
            );
          })}
        </div>
      </Group>

      <div className="flex flex-col gap-4">
        {FEEDBACK.map((key) => (
          <LongTextRow key={key} label={c.entry[key]} htmlFor={id(key)} className="px-0 py-0">
            <FieldTextarea id={id(key)} rows={key === "coachNotes" ? 2 : 3} {...register(key)} />
          </LongTextRow>
        ))}
      </div>

      <ErrorLine alert>{state.message ?? otherError}</ErrorLine>

      <div
        data-panel-footer
        className={cn(
          "flex flex-col gap-2 md:flex-row md:items-center md:justify-end md:gap-3",
          "max-md:sticky max-md:-bottom-1 max-md:z-10 max-md:-mx-4 max-md:border-t max-md:border-hairline max-md:bg-card max-md:px-4 max-md:pt-3 max-md:pb-1",
        )}
      >
        <StatusLine className="max-md:text-center md:mr-auto">{status}</StatusLine>
        <PrimaryButton disabled={pending} aria-label={`${c.entry.save}, ${athleteName}`}>
          {pending ? nl.common.loading : c.entry.save}
        </PrimaryButton>
      </div>
    </form>
  );
}
