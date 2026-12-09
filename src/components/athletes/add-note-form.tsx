"use client";

import {
  type FormEvent,
  startTransition,
  useActionState,
  useRef,
  useState,
} from "react";
import { PlusIcon, PrimaryButton } from "@/components/ui/actions";
import { FOCUS } from "@/components/ui/focus";
import { ErrorLine, FieldTextarea } from "@/components/ui/form-rows";
import { CreateSheet, Dock, DockNote } from "@/components/ui/side-sheet";
import { useIsDesktop } from "@/components/ui/use-desktop";
import {
  addAthleteNote,
  type AthleteFormState,
} from "@/features/athletes/actions";
import { useMessages } from "@/i18n/client";
import { cn } from "@/lib/utils";

/**
 * The new-note form of the Notities sheet. From `md`: inline in the side panel, its
 * black button in the panel's dock row. On the phone: an add row at the top of the
 * Notities group that opens a bottom sheet with the field and the black save button.
 * Either way the field keeps what was typed when the save is rejected.
 */
export function AddNoteForm({ athleteId }: { athleteId: string }) {
  const nl = useMessages();
  const desktop = useIsDesktop();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          // `order-first`: the top row of the Notities group, above the general notes.
          "order-first flex min-h-[52px] w-full items-center gap-2.5 px-4 py-1.5 text-left text-[17px] leading-[22px] md:hidden",
          FOCUS,
          "focus-visible:-outline-offset-2",
        )}
      >
        <PlusIcon />
        {nl.athlete.notes.add}
      </button>
      <InlineNoteForm athleteId={athleteId} />
      {desktop ? null : (
        <NoteSheet athleteId={athleteId} open={open} onOpenChange={setOpen} />
      )}
    </>
  );
}

/**
 * The note action, dispatched by hand so React does not reset the form after a
 * rejected save; the form is cleared only when the note was saved.
 */
function useNoteAction(onSaved?: () => void) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, dispatch, pending] = useActionState<AthleteFormState, FormData>(
    async (prev, formData) => {
      const next = await addAthleteNote(prev, formData);
      if (next.ok) {
        formRef.current?.reset();
        onSaved?.();
      }
      return next;
    },
    { ok: false },
  );
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => dispatch(formData));
  };
  return { formRef, state, pending, onSubmit };
}

function NoteField({
  id,
  athleteId,
  state,
  rows,
  autoFocus,
}: {
  id: string;
  athleteId: string;
  state: AthleteFormState;
  rows: number;
  autoFocus?: boolean;
}) {
  const nl = useMessages();
  const error = state.fieldErrors?.body;
  return (
    <>
      <input type="hidden" name="athleteId" value={athleteId} />
      <FieldTextarea
        id={id}
        name="body"
        rows={rows}
        autoFocus={autoFocus}
        placeholder={nl.athlete.notes.placeholder}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      <ErrorLine id={`${id}-error`}>{error}</ErrorLine>
      {!state.ok && state.message ? <ErrorLine alert>{state.message}</ErrorLine> : null}
    </>
  );
}

/** From `md`: label, field and the dock row with the black button, inside the side panel. */
function InlineNoteForm({ athleteId }: { athleteId: string }) {
  const nl = useMessages();
  const { formRef, state, pending, onSubmit } = useNoteAction();
  const status = pending
    ? nl.common.loading
    : state.ok
      ? nl.athlete.profile.noteSaved
      : null;

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      className="flex flex-col gap-3 max-md:hidden"
    >
      <label htmlFor="new-note" className="font-semibold">
        {nl.athlete.profile.newNote}
      </label>
      <NoteField id="new-note" athleteId={athleteId} state={state} rows={4} />
      <Dock>
        {status ? <DockNote>{status}</DockNote> : null}
        <PrimaryButton disabled={pending}>{nl.athlete.notes.add}</PrimaryButton>
      </Dock>
    </form>
  );
}

/** Phone: the bottom sheet with the field; the bar's black button saves, a save closes it. */
function NoteSheet({
  athleteId,
  open,
  onOpenChange,
}: {
  athleteId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const nl = useMessages();
  const { formRef, state, pending, onSubmit } = useNoteAction(() => onOpenChange(false));

  return (
    <CreateSheet
      label={nl.athlete.profile.newNote}
      title={nl.athlete.profile.newNote}
      formId="new-note-sheet-form"
      submitLabel={nl.common.save}
      cancelLabel={nl.common.cancel}
      pending={pending}
      open={open}
      onOpenChange={onOpenChange}
    >
      <form
        id="new-note-sheet-form"
        ref={formRef}
        onSubmit={onSubmit}
        className="flex flex-col gap-2"
      >
        <label htmlFor="new-note-sheet" className="sr-only">
          {nl.athlete.profile.newNote}
        </label>
        <NoteField id="new-note-sheet" athleteId={athleteId} state={state} rows={8} autoFocus />
      </form>
    </CreateSheet>
  );
}
