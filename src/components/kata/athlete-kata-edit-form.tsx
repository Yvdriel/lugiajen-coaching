"use client";

import { useActionState, useEffect, useId } from "react";
import { Controller, useForm } from "react-hook-form";
import { PillButton, TextLink } from "@/components/ui/actions";
import {
  ErrorLine,
  FieldRow,
  Fields,
  FieldTextarea,
  LongTextRow,
} from "@/components/ui/form-rows";
import { Group } from "@/components/ui/grouped-list";
import { SegmentedChoice } from "@/components/ui/segmented";
import { Stepper } from "@/components/ui/stepper";
import {
  type AthleteKataFormState,
  updateAthleteKata,
} from "@/features/kata/actions";
import { useMessages } from "@/i18n/client";
import type { AthleteKataItem } from "@/lib/queries/kata";

type Values = {
  roundOrder: string;
  isCompetitionKata: boolean;
  notes: string;
};

/** Edit one repertoire entry: round order, competition kata, notes. */
export function AthleteKataEditForm({
  athleteId,
  item,
}: {
  athleteId: string;
  item: AthleteKataItem;
}) {
  const nl = useMessages();
  const k = nl.kata;
  const uid = useId();
  const [state, formAction, pending] = useActionState<
    AthleteKataFormState,
    FormData
  >(updateAthleteKata, { ok: false });
  const {
    register,
    control,
    setError,
    formState: { errors },
  } = useForm<Values>({
    mode: "onBlur",
    defaultValues: {
      roundOrder: item.roundOrder != null ? String(item.roundOrder) : "",
      isCompetitionKata: item.isCompetitionKata,
      notes: item.notes ?? "",
    },
  });

  useEffect(() => {
    if (!state.fieldErrors) return;
    for (const [key, message] of Object.entries(state.fieldErrors)) {
      setError(key as keyof Values, { message });
    }
  }, [state, setError]);

  const ids = {
    round: `${uid}-round`,
    roundError: `${uid}-round-error`,
    competition: `${uid}-competition`,
    notes: `${uid}-notes`,
  };

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="athleteId" value={athleteId} />
      <input type="hidden" name="id" value={item.id} />
      <Group heading={k.editTitle.replace("{name}", item.kataName)}>
        <Fields>
          <FieldRow
            label={k.roundOrder}
            labelId={ids.round}
            control="auto"
            error={errors.roundOrder?.message}
            errorId={ids.roundError}
          >
            <Controller
              name="roundOrder"
              control={control}
              render={({ field }) => (
                <Stepper
                  labelledBy={ids.round}
                  name="roundOrder"
                  value={field.value === "" ? null : Number(field.value)}
                  onChange={(n) => field.onChange(n == null ? "" : String(n))}
                  min={1}
                  max={20}
                  clearable
                  emptyLabel={k.noRound}
                  decrementLabel={k.roundLower}
                  incrementLabel={k.roundHigher}
                />
              )}
            />
          </FieldRow>
          <FieldRow label={k.isCompetitionKata} labelId={ids.competition} control="auto">
            <Controller
              name="isCompetitionKata"
              control={control}
              render={({ field }) => (
                <SegmentedChoice
                  labelledBy={ids.competition}
                  name="isCompetitionKata"
                  fill={false}
                  options={[
                    { value: "true", label: k.yes },
                    { value: "false", label: k.no },
                  ]}
                  value={field.value ? "true" : "false"}
                  onChange={(v) => field.onChange(v === "true")}
                />
              )}
            />
          </FieldRow>
          <LongTextRow label={k.notes} htmlFor={ids.notes} error={errors.notes?.message}>
            <FieldTextarea id={ids.notes} rows={2} {...register("notes")} />
          </LongTextRow>
        </Fields>
      </Group>
      <ErrorLine alert className="px-4">
        {state.message}
      </ErrorLine>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 px-4 md:px-0">
        <PillButton type="submit" disabled={pending}>
          {pending ? nl.common.loading : nl.common.save}
        </PillButton>
        <TextLink href={`/athletes/${athleteId}?tab=kata&scoreKata=${item.kataId}`}>{nl.common.cancel}</TextLink>
      </div>
    </form>
  );
}
