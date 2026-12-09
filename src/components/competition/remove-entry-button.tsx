"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { DestructiveButton, TextButton } from "@/components/ui/actions";
import { ErrorLine } from "@/components/ui/form-rows";
import {
  type EntryFormState,
  removeCompetitionEntry,
} from "@/features/competitions/actions";
import { useMessages } from "@/i18n/client";

/**
 * Red "Verwijder inschrijving", last in the entry sheet. Asks inline first
 * (Verwijderen in red, Annuleren underlined); after the delete the page drops the
 * `?entry=` selection.
 */
export function RemoveEntryButton({
  id,
  competitionId,
  athleteId,
}: {
  id: string;
  competitionId: string;
  athleteId: string;
}) {
  const nl = useMessages();
  const c = nl.competition;
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [state, setState] = useState<EntryFormState>({ ok: false });
  const [pending, startTransition] = useTransition();

  if (!asking) {
    return (
      <DestructiveButton onClick={() => setAsking(true)}>
        {c.ui.removeEntry}
      </DestructiveButton>
    );
  }

  return (
    <form
      className="flex flex-col"
      // Navigates from the submit itself: once the entry is gone the page re-renders
      // another entry's sheet, and an effect here would never see the result.
      onSubmit={(e) => {
        e.preventDefault();
        if (pending) return;
        const fd = new FormData(e.currentTarget);
        startTransition(async () => {
          try {
            const result = await removeCompetitionEntry({ ok: false }, fd);
            if (result.ok) router.replace(`/competitions/${competitionId}`, { scroll: false });
            else setState(result);
          } catch {
            setState({ ok: false, message: nl.error.network });
          }
        });
      }}
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="competitionId" value={competitionId} />
      <input type="hidden" name="athleteId" value={athleteId} />
      <p role="alert" className="text-[17px] leading-[22px] md:text-[15px] md:leading-5">
        {c.confirmRemoveEntry}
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
