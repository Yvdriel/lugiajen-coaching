"use client";

import { useActionState, useId, useState } from "react";
import { PillButton, PlusIcon, TextButton } from "@/components/ui/actions";
import { FOCUS } from "@/components/ui/focus";
import {
  ErrorLine,
  FieldRow,
  Fields,
  FieldSelect,
  FieldTextarea,
  LongTextRow,
} from "@/components/ui/form-rows";
import { EmptyLine, Group } from "@/components/ui/grouped-list";
import { SegmentedChoice } from "@/components/ui/segmented";
import { Stepper } from "@/components/ui/stepper";
import {
  type AthleteKataFormState,
  assignKata,
} from "@/features/kata/actions";
import { useMessages } from "@/i18n/client";
import { cn } from "@/lib/utils";

export type AssignKataOption = { id: string; name: string };

/**
 * "Kata toevoegen": a muted text button under the repertoire that opens the assign
 * form inline as a grouped form (kata, round order, competition kata, notes).
 */
export function AssignKataForm({
  athleteId,
  options,
}: {
  athleteId: string;
  options: AssignKataOption[];
}) {
  const nl = useMessages();
  const k = nl.kata;
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [round, setRound] = useState<number | null>(null);
  const [competition, setCompetition] = useState<"true" | "false">("false");
  const [state, formAction, pending] = useActionState<AthleteKataFormState, FormData>(
    async (prev, formData) => {
      const result = await assignKata(prev, formData);
      if (result.ok) {
        setOpen(false);
        setRound(null);
        setCompetition("false");
      }
      return result;
    },
    { ok: false },
  );

  if (options.length === 0) {
    return <EmptyLine>{k.allAssigned}</EmptyLine>;
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "flex min-h-11 items-center gap-2 self-start px-4 text-muted-foreground md:min-h-9",
          FOCUS,
        )}
      >
        <PlusIcon />
        {k.assign}
      </button>
    );
  }

  const ids = {
    kata: `${uid}-kata`,
    kataError: `${uid}-kata-error`,
    round: `${uid}-round`,
    roundError: `${uid}-round-error`,
    competition: `${uid}-competition`,
    notes: `${uid}-notes`,
  };
  const fe = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="athleteId" value={athleteId} />
      <Group heading={k.assignTitle}>
        <Fields>
          <FieldRow
            label={k.selectKata}
            htmlFor={ids.kata}
            error={fe.kataId}
            errorId={ids.kataError}
          >
            <FieldSelect
              id={ids.kata}
              name="kataId"
              defaultValue=""
              aria-invalid={fe.kataId ? true : undefined}
              aria-describedby={fe.kataId ? ids.kataError : undefined}
            >
              <option value="" disabled>
                {k.selectKata}
              </option>
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </FieldSelect>
          </FieldRow>
          <FieldRow
            label={k.roundOrder}
            labelId={ids.round}
            control="auto"
            error={fe.roundOrder}
            errorId={ids.roundError}
          >
            <Stepper
              labelledBy={ids.round}
              name="roundOrder"
              value={round}
              onChange={setRound}
              min={1}
              max={20}
              clearable
              emptyLabel={k.noRound}
              decrementLabel={k.roundLower}
              incrementLabel={k.roundHigher}
            />
          </FieldRow>
          <FieldRow label={k.isCompetitionKata} labelId={ids.competition} control="auto">
            <SegmentedChoice
              labelledBy={ids.competition}
              name="isCompetitionKata"
              fill={false}
              options={[
                { value: "true", label: k.yes },
                { value: "false", label: k.no },
              ]}
              value={competition}
              onChange={setCompetition}
            />
          </FieldRow>
          <LongTextRow label={k.notes} htmlFor={ids.notes} error={fe.notes}>
            <FieldTextarea id={ids.notes} name="notes" rows={2} />
          </LongTextRow>
        </Fields>
      </Group>
      <ErrorLine alert className="px-4">
        {state.message}
      </ErrorLine>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 px-4 md:px-0">
        <PillButton type="submit" disabled={pending}>
          {pending ? nl.common.loading : k.assign}
        </PillButton>
        <TextButton onClick={() => setOpen(false)}>{nl.common.cancel}</TextButton>
      </div>
    </form>
  );
}
