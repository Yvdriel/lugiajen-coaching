"use client";

import { useActionState, useState } from "react";
import { DestructiveButton, TextButton } from "@/components/ui/actions";
import { ErrorLine } from "@/components/ui/form-rows";
import {
  type CompetitionFormState,
  removeCompetition,
} from "@/features/competitions/actions";
import { useMessages } from "@/i18n/client";

/** Red "Verwijder wedstrijd", last in the edit sheet. Asks inline first; the action redirects to the list. */
export function RemoveCompetitionButton({ id }: { id: string }) {
  const nl = useMessages();
  const c = nl.competition;
  const [asking, setAsking] = useState(false);
  const [state, formAction, pending] = useActionState<CompetitionFormState, FormData>(
    removeCompetition,
    { ok: false },
  );

  if (!asking) {
    return (
      <DestructiveButton onClick={() => setAsking(true)}>
        {c.ui.removeCompetition}
      </DestructiveButton>
    );
  }

  return (
    <form action={formAction} className="flex flex-col">
      <input type="hidden" name="id" value={id} />
      <p role="alert" className="text-[17px] leading-[22px] md:text-[15px] md:leading-5">
        {c.confirmRemove}
      </p>
      <div className="flex flex-wrap gap-x-6">
        <DestructiveButton type="submit" disabled={pending} className="font-semibold">
          {c.remove}
        </DestructiveButton>
        <TextButton onClick={() => setAsking(false)} className="max-md:text-[17px]">
          {nl.common.cancel}
        </TextButton>
      </div>
      <ErrorLine>{state.message}</ErrorLine>
    </form>
  );
}
