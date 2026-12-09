"use client";

import { type ReactNode, useCallback, useState } from "react";
import { CompetitionForm } from "@/components/forms/competition-form";
import { PillButton, PlusIcon, TextLink } from "@/components/ui/actions";
import { StatusLine } from "@/components/ui/form-rows";
import { PageHeader, Screen, ScreenMain } from "@/components/ui/screen";
import { createCompetition } from "@/features/competitions/actions";
import { useMessages } from "@/i18n/client";
import { FormSheet } from "./form-sheet";

const FORM_ID = "new-competition";

/**
 * Wedstrijden (K12, M12): the two groups in the main column and the new-competition
 * form beside them (desktop) or in a sheet opened from the header pill (phone).
 */
export function CompetitionsScreen({
  caption,
  today,
  children,
}: {
  caption: string;
  today: string;
  children: ReactNode;
}) {
  const nl = useMessages();
  const c = nl.competition;
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState("");

  const onSaved = useCallback(
    (date: string) => {
      setOpen(false);
      setSaved(date && date >= today ? c.ui.savedUpcoming : c.ui.savedPast);
    },
    [today, c.ui.savedUpcoming, c.ui.savedPast],
  );

  return (
    <Screen>
      <ScreenMain>
        <PageHeader caption={caption} title={c.title} />
        <div className="-mt-1.5 flex items-center gap-3 md:hidden">
          <PillButton
            onClick={() => {
              setSaved("");
              setOpen(true);
            }}
          >
            <PlusIcon />
            {c.new}
          </PillButton>
          <StatusLine className="min-w-0">{saved}</StatusLine>
        </div>
        {children}
      </ScreenMain>
      <FormSheet
        label={c.new}
        title={c.new}
        meta={c.ui.newHint}
        formId={FORM_ID}
        submitLabel={nl.common.save}
        cancelLabel={nl.common.cancel}
        pending={pending}
        status={saved}
        open={open}
        onOpenChange={setOpen}
        after={
          <TextLink href="/competitions/new" className="text-[15px] font-normal">
            {c.ui.wizardLink}
          </TextLink>
        }
      >
        <CompetitionForm
          action={createCompetition}
          formId={FORM_ID}
          onSaved={onSaved}
          onPendingChange={setPending}
        />
      </FormSheet>
    </Screen>
  );
}
