"use client";

import { useActionState } from "react";
import { DestructiveButton } from "@/components/ui/actions";
import {
  type AthleteKataFormState,
  removeAthleteKata,
} from "@/features/kata/actions";
import { useMessages } from "@/i18n/client";

/** Red text button that removes a kata from the repertoire after a confirm. */
export function RemoveKataButton({
  athleteId,
  id,
  label,
}: {
  athleteId: string;
  id: string;
  /** Button text; defaults to "Verwijderen". */
  label?: string;
}) {
  const nl = useMessages();
  const [, formAction, pending] = useActionState<AthleteKataFormState, FormData>(
    removeAthleteKata,
    { ok: false },
  );

  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (!confirm(nl.kata.confirmRemove)) e.preventDefault();
      }}
    >
      <input type="hidden" name="athleteId" value={athleteId} />
      <input type="hidden" name="id" value={id} />
      <DestructiveButton type="submit" disabled={pending}>
        {label ?? nl.kata.remove}
      </DestructiveButton>
    </form>
  );
}
