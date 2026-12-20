"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { Controller, useForm } from "react-hook-form";
import {
  ErrorLine,
  FieldInput,
  FieldRow,
  Fields,
  FieldTextarea,
  LongTextRow,
} from "@/components/ui/form-rows";
import { SegmentedChoice } from "@/components/ui/segmented";
import type { CompetitionFormState } from "@/features/competitions/actions";
import { COMPETITION_TYPES } from "@/features/competitions/schema";
import { useMessages } from "@/i18n/client";

type CompetitionType = (typeof COMPETITION_TYPES)[number];

type Values = {
  name: string;
  date: string;
  endDate: string;
  location: string;
  competitionType: "" | CompetitionType;
  notes: string;
};

const EMPTY: Values = {
  name: "",
  date: "",
  endDate: "",
  location: "",
  competitionType: "",
  notes: "",
};

export type CompetitionFormProps = {
  action: (
    prev: CompetitionFormState,
    formData: FormData,
  ) => Promise<CompetitionFormState>;
  defaultValues?: Partial<Values>;
  competitionId?: string;
  /** The form's id; the sheet around it holds the submit button (`form={formId}`). */
  formId: string;
  /** Called after a create that did not redirect, with the saved last day. */
  onSaved?: (date: string) => void;
  onPendingChange?: (pending: boolean) => void;
};

export function CompetitionForm({
  action,
  defaultValues,
  competitionId,
  formId,
  onSaved,
  onPendingChange,
}: CompetitionFormProps) {
  const nl = useMessages();
  const c = nl.competition;
  const f = c.fields;
  const [state, formAction, pending] = useActionState<
    CompetitionFormState,
    FormData
  >(action, { ok: false });
  const {
    register,
    control,
    setError,
    clearErrors,
    reset,
    getValues,
    formState: { errors },
  } = useForm<Values>({
    mode: "onChange",
    defaultValues: { ...EMPTY, ...defaultValues },
  });
  const submittedDate = useRef("");
  const handled = useRef<CompetitionFormState | null>(null);

  useEffect(() => {
    if (!state.fieldErrors) return;
    for (const [key, message] of Object.entries(state.fieldErrors)) {
      setError(key as keyof Values, { message });
    }
  }, [state, setError]);

  useEffect(() => {
    if (!state.ok || handled.current === state) return;
    handled.current = state;
    reset(EMPTY);
    onSaved?.(submittedDate.current);
  }, [state, reset, onSaved]);

  useEffect(() => {
    onPendingChange?.(pending);
  }, [pending, onPendingChange]);

  const id = (name: string) => `${formId}-${name}`;

  return (
    <form
      id={formId}
      // Submitted by hand: with `action` React resets the fields after every save,
      // so a rejected form would lose what the coach typed.
      onSubmit={(e) => {
        e.preventDefault();
        if (pending) return;
        submittedDate.current = getValues("endDate") || getValues("date");
        clearErrors();
        const fd = new FormData(e.currentTarget);
        startTransition(() => formAction(fd));
      }}
      className="flex flex-col gap-5"
      noValidate
    >
      {competitionId ? (
        <input type="hidden" name="id" value={competitionId} />
      ) : null}

      <Fields tone="ground">
        <FieldRow
          label={f.name}
          htmlFor={id("name")}
          error={errors.name?.message}
          errorId={id("name-error")}
        >
          <FieldInput
            id={id("name")}
            autoComplete="off"
            className="bg-transparent px-0 text-right"
            placeholder={c.ui.required}
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? id("name-error") : undefined}
            {...register("name")}
          />
        </FieldRow>
        <FieldRow
          label={f.date}
          htmlFor={id("date")}
          error={errors.date?.message}
          errorId={id("date-error")}
        >
          <FieldInput
            id={id("date")}
            type="date"
            tone="surface"
            className="tabular-nums"
            aria-invalid={errors.date ? true : undefined}
            aria-describedby={errors.date ? id("date-error") : undefined}
            {...register("date")}
          />
        </FieldRow>
        <FieldRow
          label={f.endDate}
          htmlFor={id("endDate")}
          error={errors.endDate?.message}
          errorId={id("endDate-error")}
        >
          <FieldInput
            id={id("endDate")}
            type="date"
            tone="surface"
            className="tabular-nums"
            aria-invalid={errors.endDate ? true : undefined}
            aria-describedby={errors.endDate ? id("endDate-error") : undefined}
            {...register("endDate")}
          />
        </FieldRow>
        <div className="flex flex-col gap-2 px-4 py-3">
          <span
            id={id("type")}
            className="text-[17px] leading-[22px] md:text-[15px] md:leading-5"
          >
            {f.type}
          </span>
          <Controller
            name="competitionType"
            control={control}
            render={({ field }) => (
              <SegmentedChoice
                labelledBy={id("type")}
                name="competitionType"
                value={field.value || null}
                onChange={(v) => field.onChange(v === field.value ? "" : v)}
                options={COMPETITION_TYPES.map((t) => ({
                  value: t,
                  label: c.types[t],
                }))}
                className="w-full grid-flow-row grid-cols-2 md:grid"
              />
            )}
          />
          <ErrorLine>{errors.competitionType?.message}</ErrorLine>
        </div>
        <FieldRow label={f.location} htmlFor={id("location")}>
          <FieldInput
            id={id("location")}
            autoComplete="off"
            className="bg-transparent px-0 text-right"
            placeholder={c.ui.optional}
            {...register("location")}
          />
        </FieldRow>
      </Fields>

      <LongTextRow label={f.notes} htmlFor={id("notes")} className="px-0 py-0">
        <FieldTextarea
          id={id("notes")}
          placeholder={c.ui.notesPlaceholder}
          {...register("notes")}
        />
      </LongTextRow>

      <ErrorLine alert>{state.message}</ErrorLine>
    </form>
  );
}
