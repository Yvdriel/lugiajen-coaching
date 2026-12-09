"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { PrimaryButton } from "@/components/ui/actions";
import { ErrorLine } from "@/components/ui/form-rows";
import { EmptyLine, type Tone } from "@/components/ui/grouped-list";
import {
  addCompetitionAthletes,
  type EntryFormState,
} from "@/features/competitions/actions";
import { useMessages } from "@/i18n/client";
import type { Category } from "@/lib/categories";
import type { AthleteForAdd } from "@/lib/queries/competitions";
import { AthletePickList } from "./athlete-pick";

/**
 * Picker to add athletes to a competition. Per athlete, the coach picks one or more
 * age-eligible categories (auto-picked when only one is open); categories already
 * entered for this competition are disabled. Posts repeated `entry` =
 * "<athleteId>:<category>" hidden inputs; the action inserts one row per pair.
 * With `formId` the submit button lives outside (in the sheet around it).
 */
export function AddAthletesForm({
  competitionId,
  athletes,
  formId,
  onAdded,
  onPendingChange,
  tone = "ground",
}: {
  competitionId: string;
  athletes: AthleteForAdd[];
  formId?: string;
  onAdded?: () => void;
  onPendingChange?: (pending: boolean) => void;
  tone?: Tone;
}) {
  const nl = useMessages();
  const [state, formAction, pending] = useActionState<EntryFormState, FormData>(
    addCompetitionAthletes,
    { ok: false },
  );
  const formRef = useRef<HTMLFormElement>(null);
  const [picks, setPicks] = useState<Record<string, Category[]>>({});
  const [missing, setMissing] = useState(false);
  const handled = useRef<EntryFormState | null>(null);

  useEffect(() => {
    if (!state.ok || handled.current === state) return;
    handled.current = state;
    // Clear the picker once the action confirms the insert (synchronizing with the
    // server-action result, not deriving render state).
    formRef.current?.reset();
    setPicks({});
    onAdded?.();
  }, [state, onAdded]);

  useEffect(() => {
    onPendingChange?.(pending);
  }, [pending, onPendingChange]);

  const c = nl.competition;
  if (athletes.length === 0) {
    return <EmptyLine className="px-0">{c.noAthletesToAdd}</EmptyLine>;
  }

  function toggleAthlete(a: { id: string; categories: Category[]; enteredCategories?: string[] }) {
    setMissing(false);
    setPicks((prev) => {
      const next = { ...prev };
      if (Object.hasOwn(next, a.id)) {
        delete next[a.id];
      } else {
        const available = a.categories.filter(
          (cat) => !(a.enteredCategories ?? []).includes(cat),
        );
        next[a.id] = available.length === 1 ? [available[0]] : [];
      }
      return next;
    });
  }

  function toggleCategory(athleteId: string, cat: Category) {
    setMissing(false);
    setPicks((prev) => {
      const cur = prev[athleteId] ?? [];
      return {
        ...prev,
        [athleteId]: cur.includes(cat)
          ? cur.filter((x) => x !== cat)
          : [...cur, cat],
      };
    });
  }

  return (
    <form
      id={formId}
      ref={formRef}
      action={formAction}
      onSubmit={(e) => {
        // A ticked athlete without a category would be left out without a word.
        if (Object.values(picks).some((cats) => cats.length === 0)) {
          e.preventDefault();
          setMissing(true);
        }
      }}
      className="flex flex-col gap-3"
    >
      <input type="hidden" name="competitionId" value={competitionId} />

      {Object.entries(picks).flatMap(([athleteId, cats]) =>
        cats.map((cat) => (
          <input
            key={`${athleteId}:${cat}`}
            type="hidden"
            name="entry"
            value={`${athleteId}:${cat}`}
          />
        )),
      )}

      <AthletePickList
        label={c.wizard.selectAthletes}
        athletes={athletes}
        picks={picks}
        onToggleAthlete={toggleAthlete}
        onToggleCategory={toggleCategory}
        tone={tone}
      />

      <ErrorLine alert>{missing ? c.wizard.pickAtLeastOneCategory : null}</ErrorLine>
      <ErrorLine alert>{state.fieldErrors?.athleteId}</ErrorLine>
      <ErrorLine alert>{state.message}</ErrorLine>

      {formId ? null : (
        <PrimaryButton size="pill" disabled={pending} className="self-end">
          {pending ? nl.common.loading : c.addAthlete}
        </PrimaryButton>
      )}
    </form>
  );
}
