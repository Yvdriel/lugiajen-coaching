"use client";

import { useActionState } from "react";
import { DestructiveButton, PrimaryButton, TextButton } from "@/components/ui/actions";
import { ErrorLine, FieldInput, FieldTextarea, StatusLine } from "@/components/ui/form-rows";
import type { TrainingFormState } from "@/features/training/actions";
import { useMessages } from "@/i18n/client";
import { cn } from "@/lib/utils";

export type TrainingAction = (
  prev: TrainingFormState,
  fd: FormData,
) => Promise<TrainingFormState>;

const INIT: TrainingFormState = { ok: false };

function Hidden({ athleteId, kind, id }: { athleteId: string; kind: string; id: string }) {
  return (
    <>
      <input type="hidden" name="athleteId" value={athleteId} />
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
    </>
  );
}

/** Skip (red text) or undo a skip (underlined text) for a session or a block. */
export function SkipToggle({
  action,
  athleteId,
  kind,
  id,
  skipped,
  label,
  className,
}: {
  action: TrainingAction;
  athleteId: string;
  kind: "session" | "block";
  id: string;
  skipped: boolean;
  /** Replaces the default "Overslaan" / "Toch gedaan". */
  label?: string;
  className?: string;
}) {
  const t = useMessages().athlete.training;
  const [state, formAction, pending] = useActionState(action, INIT);
  const text = label ?? (skipped ? t.unskip : t.skip);
  return (
    <form action={formAction} className={cn("print-hide flex flex-col", className)}>
      <Hidden athleteId={athleteId} kind={kind === "session" ? "skipSession" : "skipBlock"} id={id} />
      <input type="hidden" name="skipped" value={skipped ? "false" : "true"} />
      {skipped ? (
        <TextButton type="submit" disabled={pending}>
          {text}
        </TextButton>
      ) : (
        <DestructiveButton type="submit" disabled={pending}>
          {text}
        </DestructiveButton>
      )}
      <ErrorLine alert>{state.message}</ErrorLine>
    </form>
  );
}

export function ActualReps({
  action,
  athleteId,
  blockId,
  rounds,
  planned,
  actual,
}: {
  action: TrainingAction;
  athleteId: string;
  blockId: string;
  /** Counts rounds instead of reps (blocks with rounds > 1). */
  rounds: boolean;
  planned: number;
  actual: number | null;
}) {
  const t = useMessages().athlete.training;
  const [state, formAction, pending] = useActionState(action, INIT);
  return (
    <form action={formAction} className="print-hide flex flex-wrap items-center gap-x-3 gap-y-1">
      <Hidden athleteId={athleteId} kind="actualReps" id={blockId} />
      <label className="text-[13px] leading-[18px] text-muted-foreground" htmlFor={`reps-${blockId}`}>
        {rounds ? t.actualRounds : t.actualReps}
      </label>
      <FieldInput
        id={`reps-${blockId}`}
        name="reps"
        type="number"
        inputMode="numeric"
        min={0}
        max={99}
        defaultValue={actual ?? ""}
        placeholder={String(planned)}
        aria-invalid={state.message ? true : undefined}
        className="w-20 text-center tabular-nums"
      />
      <TextButton type="submit" disabled={pending}>
        {t.save}
      </TextButton>
      {state.ok ? <StatusLine>{t.saved}</StatusLine> : null}
      <ErrorLine alert>{state.message}</ErrorLine>
    </form>
  );
}

export function AthleteNotesForm({
  action,
  athleteId,
  sessionId,
  value,
  label,
}: {
  action: TrainingAction;
  athleteId: string;
  sessionId: string;
  value: string | null;
  /** Replaces "Mijn notities" when the coach writes on the athlete's behalf. */
  label?: string;
}) {
  const t = useMessages().athlete.training;
  const [state, formAction, pending] = useActionState(action, INIT);
  return (
    <form action={formAction} className="print-hide flex flex-col gap-2">
      <Hidden athleteId={athleteId} kind="athleteNotes" id={sessionId} />
      <label className="font-semibold" htmlFor={`notes-${sessionId}`}>
        {label ?? t.athleteNotes}
      </label>
      <FieldTextarea
        id={`notes-${sessionId}`}
        name="text"
        defaultValue={value ?? ""}
        placeholder={t.athleteNotesHint}
        rows={4}
        maxLength={2000}
      />
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-end md:gap-3">
        <StatusLine className="md:mr-auto">{state.ok ? t.saved : null}</StatusLine>
        <ErrorLine alert>{state.message}</ErrorLine>
        <PrimaryButton disabled={pending}>{t.save}</PrimaryButton>
      </div>
    </form>
  );
}
