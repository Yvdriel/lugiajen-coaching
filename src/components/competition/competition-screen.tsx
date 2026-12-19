"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useCallback, useState } from "react";
import { CompetitionEntryForm, type KataOption } from "@/components/forms/competition-entry-form";
import { CompetitionForm } from "@/components/forms/competition-form";
import { PillButton, PillLink, PlusIcon, TextButton, TextLink } from "@/components/ui/actions";
import { FOCUS } from "@/components/ui/focus";
import { SidePanel } from "@/components/ui/panel";
import { BackLink, PageHeader, Screen, ScreenMain } from "@/components/ui/screen";
import { DetailSheet } from "@/components/ui/side-sheet";
import { useIsDesktop } from "@/components/ui/use-desktop";
import { updateCompetition } from "@/features/competitions/actions";
import type { CompetitionType } from "@/features/competitions/schema";
import type { EntryValues } from "@/features/competitions/values";
import { useMessages } from "@/i18n/client";
import type { Category } from "@/lib/categories";
import type { AthleteForAdd } from "@/lib/queries/competitions";
import { cn } from "@/lib/utils";
import { AddAthletesForm } from "./add-athletes-form";
import { FormSheet } from "./form-sheet";
import { RemoveCompetitionButton } from "./remove-competition-button";
import { RemoveEntryButton } from "./remove-entry-button";

export type SelectedEntry = {
  entryId: string;
  athleteId: string;
  athleteName: string;
  athleteFirstName: string;
  category: string;
  defaultValues: EntryValues;
  kataOptions: KataOption[];
  categories: Category[];
  /** Chosen through `?entry=`; only then does the phone sheet open. */
  explicit: boolean;
};

const ADD_FORM = "add-athletes";
const EDIT_FORM = "edit-competition";

/**
 * One competition (K13, M13): the entries in the main column; beside them the
 * selected entry's form (desktop) or a bottom sheet after a tap (phone). "Atleet
 * toevoegen" swaps the sheet for the add form; `?edit=1` for the competition form.
 */
export function CompetitionScreen({
  competition,
  caption,
  dateLabel,
  editing,
  addAthletes,
  selected,
  children,
}: {
  competition: {
    id: string;
    name: string;
    date: string;
    endDate: string;
    competitionType: CompetitionType;
    location: string;
    notes: string;
  };
  /** "Zondag 29 november 2026, Zwolle, nationaal". */
  caption: string;
  /** "29 november 2026", for the entry sheet. */
  dateLabel: string;
  editing: boolean;
  addAthletes: AthleteForAdd[];
  selected: SelectedEntry | null;
  children: ReactNode;
}) {
  const nl = useMessages();
  const c = nl.competition;
  const ui = c.ui;
  const router = useRouter();
  const desktop = useIsDesktop();
  const base = `/competitions/${competition.id}`;

  // The add form belongs to the selection it was opened on: picking another entry
  // (a link) or a fresh selection after the insert puts the entry back in the sheet.
  const selKey = selected ? `${selected.entryId}:${selected.explicit}` : "none";
  const [addKey, setAddKey] = useState<string | null>(null);
  const adding = addKey === selKey;
  const setAdding = useCallback((open: boolean) => setAddKey(open ? selKey : null), [selKey]);
  const [addPending, setAddPending] = useState(false);
  const [editPending, setEditPending] = useState(false);
  // Closing the phone sheet hides it at once, before `?entry=` is gone from the URL.
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [prevKey, setPrevKey] = useState(selKey);
  if (prevKey !== selKey) {
    setPrevKey(selKey);
    setDismissed(null);
  }

  const leave = useCallback(() => router.replace(base, { scroll: false }), [router, base]);

  const closeEntry = useCallback(() => {
    if (!selected) return;
    setDismissed(selected.entryId);
    leave();
  }, [selected, leave]);

  const onEntrySaved = useCallback(() => {
    if (!desktop) closeEntry();
  }, [desktop, closeEntry]);

  const onAdded = useCallback(() => setAdding(false), [setAdding]);

  const openAdd = () => {
    setAdding(true);
    if (editing) leave();
  };

  const entryOpen = Boolean(selected?.explicit) && dismissed !== selected?.entryId;
  const entryTitle = selected ? `${selected.athleteName}, ${selected.category}` : "";
  const entryMeta = `${competition.name}, ${dateLabel}`;

  const addSheet = (
    <FormSheet
      label={c.addAthlete}
      title={c.addAthlete}
      meta={competition.name}
      formId={ADD_FORM}
      submitLabel={c.addAthlete}
      cancelLabel={nl.common.cancel}
      pending={addPending || addAthletes.length === 0}
      open={adding}
      onOpenChange={setAdding}
      secondary={<TextButton onClick={() => setAdding(false)}>{nl.common.cancel}</TextButton>}
    >
      <AddAthletesForm
        competitionId={competition.id}
        athletes={addAthletes}
        formId={ADD_FORM}
        onAdded={onAdded}
        onPendingChange={setAddPending}
      />
    </FormSheet>
  );

  const editSheet = (
    <FormSheet
      label={c.edit}
      title={c.edit}
      meta={competition.name}
      formId={EDIT_FORM}
      submitLabel={nl.common.save}
      cancelLabel={nl.common.cancel}
      pending={editPending}
      open={editing}
      onOpenChange={(open) => {
        if (!open) leave();
      }}
      secondary={<TextLink href={base} scroll={false}>{nl.common.cancel}</TextLink>}
      after={<RemoveCompetitionButton id={competition.id} />}
    >
      <CompetitionForm
        action={updateCompetition}
        competitionId={competition.id}
        formId={EDIT_FORM}
        onPendingChange={setEditPending}
        defaultValues={{
          name: competition.name,
          date: competition.date,
          endDate: competition.endDate,
          competitionType: competition.competitionType,
          location: competition.location,
          notes: competition.notes,
        }}
      />
    </FormSheet>
  );

  const entrySheet = selected ? (
    <DetailSheet
      label={`${c.entry.title}, ${entryTitle}`}
      caption={desktop ? c.entry.title : undefined}
      title={desktop ? entryTitle : undefined}
      // The phone bar carries the name; under it one muted line, as M13.
      meta={desktop ? entryMeta : `${c.entry.title}, ${entryMeta}`}
      barTitle={`${selected.athleteFirstName}, ${selected.category}`}
      cancelLabel={nl.common.cancel}
      open={entryOpen}
      onOpenChange={(open) => {
        if (!open) closeEntry();
      }}
    >
      <CompetitionEntryForm
        key={selected.entryId}
        competitionId={competition.id}
        athleteId={selected.athleteId}
        entryId={selected.entryId}
        athleteName={selected.athleteName}
        athleteFirstName={selected.athleteFirstName}
        defaultValues={selected.defaultValues}
        kataOptions={selected.kataOptions}
        categories={selected.categories}
        onSaved={onEntrySaved}
      />
      <div className="flex flex-col md:mt-auto">
        <RemoveEntryButton
          key={selected.entryId}
          id={selected.entryId}
          competitionId={competition.id}
          athleteId={selected.athleteId}
        />
      </div>
    </DetailSheet>
  ) : (
    <SidePanel
      label={ui.noSelection}
      title={ui.noSelection}
      meta={ui.noSelectionBody}
      className="max-md:hidden"
    >
      <span />
    </SidePanel>
  );

  let panel: ReactNode;
  if (desktop) {
    panel = editing ? editSheet : adding ? addSheet : entrySheet;
  } else {
    panel = (
      <>
        {entrySheet}
        {addSheet}
        {editSheet}
      </>
    );
  }

  return (
    <Screen>
      <ScreenMain>
        <BackLink href="/competitions" variant="phone" className="-mt-4 -mb-2">
          {c.title}
        </BackLink>
        <BackLink href="/competitions" className="max-md:hidden">
          {ui.allCompetitions}
        </BackLink>
        <PageHeader
          caption={caption}
          title={competition.name}
          description={competition.notes || undefined}
          actions={
            <>
              <PillButton onClick={openAdd}>
                <PlusIcon />
                {c.addAthlete}
              </PillButton>
              <PillLink href={`${base}?edit=1`} scroll={false}>
                {c.edit}
              </PillLink>
            </>
          }
        />
        {children}
        <button
          type="button"
          onClick={openAdd}
          className={cn(
            "flex min-h-[52px] items-center gap-2.5 rounded-[14px] bg-card px-4 py-1.5 text-left text-[17px] leading-[22px] md:min-h-11 md:text-[15px] md:leading-5",
            FOCUS,
          )}
        >
          <PlusIcon />
          {c.addAthlete}
        </button>
      </ScreenMain>
      {panel}
    </Screen>
  );
}
