"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PrimaryButton, TextButton } from "@/components/ui/actions";
import {
  ErrorLine,
  FieldInput,
  FieldRow,
  Fields,
  FieldSelect,
  FieldTextarea,
  LongTextRow,
} from "@/components/ui/form-rows";
import { EmptyLine, Group, groupClass, Surface } from "@/components/ui/grouped-list";
import { Mark } from "@/components/ui/marks";
import { SidePanel } from "@/components/ui/panel";
import { BackLink, PageHeader, Screen, ScreenMain } from "@/components/ui/screen";
import { SegmentedChoice } from "@/components/ui/segmented";
import { Dock } from "@/components/ui/side-sheet";
import { Stepper } from "@/components/ui/stepper";
import {
  addCompetitionAthletes,
  createCompetition,
  updateCompetitionEntry,
} from "@/features/competitions/actions";
import {
  COMPETITION_TYPES,
  ENTRY_CONTENT_FIELDS,
  ENTRY_ROUNDS,
} from "@/features/competitions/schema";
import { useMessages } from "@/i18n/client";
import type { Category } from "@/lib/categories";
import type { AthleteWithRepertoire } from "@/lib/queries/competitions";
import { cn } from "@/lib/utils";
import { AthletePickList } from "./athlete-pick";
import { ResultChoice } from "./result-choice";
import { fill } from "./view";
import {
  DRAFT_KEY,
  type Draft,
  parseDraft,
  serializeDraft,
  type WizardEntry,
} from "./wizard-draft";

function blankDraft(category: string): Draft {
  const d: Draft = { category };
  for (const k of ENTRY_CONTENT_FIELDS) d[k] = "";
  return d;
}

const STEP_KEYS = [
  "competition",
  "athletes",
  "kata",
  "results",
  "feedback",
] as const;

export function CompetitionWizard({
  athletes,
}: {
  athletes: AthleteWithRepertoire[];
}) {
  const nl = useMessages();
  const router = useRouter();
  const c = nl.competition;
  const w = c.wizard;

  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [competitionId, setCompetitionId] = useState<string | null>(null);

  // Step 0 — competition fields.
  const [comp, setComp] = useState({
    name: "",
    date: "",
    endDate: "",
    competitionType: "" as "" | (typeof COMPETITION_TYPES)[number],
    location: "",
    notes: "",
  });

  // Step 1 — per-athlete category selection. Key present (even with []) = athlete
  // checked; the array holds their chosen age categories. One entry row per (athlete, category).
  const [picks, setPicks] = useState<Record<string, Category[]>>({});

  // Steps 2–4 — per-entry drafts.
  const [entries, setEntries] = useState<WizardEntry[]>([]);

  // Offline buffering (Ch12): rehydrate any in-progress wizard from localStorage
  // on mount, then mirror state to it on every change — so a reload or network
  // blip never loses entry work. `skipNextSave` avoids clobbering the stored draft
  // with the initial empty state before the restore commit lands.
  const skipNextSave = useRef(true);
  useEffect(() => {
    const draft = parseDraft(
      typeof localStorage === "undefined"
        ? null
        : localStorage.getItem(DRAFT_KEY),
    );
    if (!draft) return;
    // One-time hydration from localStorage — render empty on the server/first
    // paint, then restore on the client (SSR-safe; not a render-loop setState).
    /* eslint-disable react-hooks/set-state-in-effect */
    setStep(draft.step);
    setCompetitionId(draft.competitionId);
    setComp(draft.comp as typeof comp);
    setPicks(draft.picks as Record<string, Category[]>);
    setEntries(draft.entries);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    if (skipNextSave.current) {
      skipNextSave.current = false;
      return;
    }
    try {
      localStorage.setItem(
        DRAFT_KEY,
        serializeDraft({
          step,
          competitionId,
          comp,
          picks,
          entries,
        }),
      );
    } catch {
      // storage unavailable (private mode / quota) — non-fatal.
    }
  }, [step, competitionId, comp, picks, entries]);

  function clearDraft() {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // ignore
    }
  }

  function setDraft(entryId: string, key: string, value: string) {
    setEntries((prev) =>
      prev.map((e) =>
        e.id === entryId ? { ...e, draft: { ...e.draft, [key]: value } } : e,
      ),
    );
  }

  async function persistEntries() {
    for (const e of entries) {
      const fd = new FormData();
      fd.set("id", e.id);
      if (competitionId) fd.set("competitionId", competitionId);
      fd.set("athleteId", e.athleteId);
      fd.set("category", e.draft.category);
      for (const k of ENTRY_CONTENT_FIELDS) fd.set(k, e.draft[k] ?? "");
      await updateCompetitionEntry({ ok: false }, fd);
    }
  }

  async function submitCompetition() {
    setBusy(true);
    setError(null);
    const fd = new FormData();
    fd.set("name", comp.name);
    fd.set("date", comp.date);
    fd.set("endDate", comp.endDate);
    fd.set("competitionType", comp.competitionType);
    fd.set("location", comp.location);
    fd.set("notes", comp.notes);
    try {
      const res = await createCompetition({ ok: false }, fd);
      if (!res.ok || !res.id) {
        setError(
          res.fieldErrors
            ? Object.values(res.fieldErrors)[0]
            : (res.message ?? "Er ging iets mis."),
        );
        return;
      }
      setCompetitionId(res.id);
      setStep(1);
    } catch {
      setError(nl.error.network);
    } finally {
      setBusy(false);
    }
  }

  async function submitAthletes() {
    // Build the (athlete, category) pairs from picks. Block if a checked athlete has
    // no category, or if nothing is selected at all.
    const chosen = Object.entries(picks);
    if (chosen.length === 0 || chosen.some(([, cats]) => cats.length === 0)) {
      setError(w.pickAtLeastOneCategory);
      return;
    }

    setBusy(true);
    setError(null);
    const fd = new FormData();
    if (competitionId) fd.set("competitionId", competitionId);
    for (const [athleteId, cats] of chosen)
      for (const cat of cats) fd.append("entry", `${athleteId}:${cat}`);
    try {
      const res = await addCompetitionAthletes({ ok: false }, fd);
      if (!res.ok || !res.entries) {
        setError(
          res.fieldErrors
            ? Object.values(res.fieldErrors)[0]
            : (res.message ?? "Er ging iets mis."),
        );
        return;
      }
      const byId = new Map(athletes.map((a) => [a.id, a]));
      setEntries(
        res.entries.map((e) => {
          const a = byId.get(e.athleteId);
          return {
            id: e.id,
            athleteId: e.athleteId,
            category: e.category as Category,
            athleteName: a ? `${a.firstName} ${a.lastName}` : "",
            repertoire: a?.repertoire ?? [],
            draft: blankDraft(e.category),
          };
        }),
      );
      setStep(2);
    } catch {
      setError(nl.error.network);
    } finally {
      setBusy(false);
    }
  }

  async function next() {
    // Steps 2–4 persist the current drafts before advancing.
    setBusy(true);
    setError(null);
    try {
      await persistEntries();
      setStep((s) => s + 1);
    } catch {
      setError(nl.error.network); // stay on the step; draft is buffered
    } finally {
      setBusy(false);
    }
  }

  async function finish() {
    setBusy(true);
    setError(null);
    try {
      await persistEntries();
      clearDraft();
      if (competitionId) router.push(`/competitions/${competitionId}`);
    } catch {
      setError(nl.error.network);
      setBusy(false);
    }
  }

  // Check/uncheck an athlete. On check, auto-pick when there's only one eligible
  // category; otherwise start empty and let the coach pick categories below.
  function toggleAthlete(a: { id: string; categories: Category[] }) {
    setPicks((prev) => {
      const next = { ...prev };
      if (Object.hasOwn(next, a.id)) delete next[a.id];
      else next[a.id] = a.categories.length === 1 ? [a.categories[0]] : [];
      return next;
    });
  }

  function toggleCategory(athleteId: string, cat: Category) {
    setPicks((prev) => {
      const cur = prev[athleteId] ?? [];
      return {
        ...prev,
        [athleteId]: cur.includes(cat)
          ? cur.filter((c) => c !== cat)
          : [...cur, cat],
      };
    });
  }

  const stepTitle = `${w.step} ${step + 1} ${w.of} ${STEP_KEYS.length}`;
  const rounds = nl.competition.rounds;
  const onPrimary =
    step === 0 ? submitCompetition : step === 1 ? submitAthletes : step === 4 ? finish : next;

  return (
    <Screen>
      <ScreenMain>
        <BackLink href="/competitions" variant="phone" className="-mt-4 -mb-2">
          {c.title}
        </BackLink>
        <BackLink href="/competitions" className="max-md:hidden">
          {c.ui.allCompetitions}
        </BackLink>
        <PageHeader
          caption={`${stepTitle}, ${w.steps[STEP_KEYS[step]].toLowerCase()}`}
          title={c.new}
        />

        {step === 0 ? (
          <div className="flex flex-col gap-3.5 md:gap-6">
            <Fields>
              <FieldRow label={c.fields.name} htmlFor="wizard-name">
                <FieldInput
                  id="wizard-name"
                  autoComplete="off"
                  placeholder={c.ui.required}
                  value={comp.name}
                  onChange={(e) => setComp({ ...comp, name: e.target.value })}
                />
              </FieldRow>
              <FieldRow label={c.fields.date} htmlFor="wizard-date">
                <FieldInput
                  id="wizard-date"
                  type="date"
                  className="tabular-nums"
                  value={comp.date}
                  onChange={(e) => setComp({ ...comp, date: e.target.value })}
                />
              </FieldRow>
              <FieldRow label={c.fields.endDate} htmlFor="wizard-end-date">
                <FieldInput
                  id="wizard-end-date"
                  type="date"
                  className="tabular-nums"
                  value={comp.endDate}
                  onChange={(e) => setComp({ ...comp, endDate: e.target.value })}
                />
              </FieldRow>
              <div className="flex flex-col gap-2 px-4 py-3">
                <span
                  id="wizard-type"
                  className="text-[17px] leading-[22px] md:text-[15px] md:leading-5"
                >
                  {c.fields.type}
                </span>
                <SegmentedChoice
                  labelledBy="wizard-type"
                  value={comp.competitionType || null}
                  onChange={(t) =>
                    setComp({
                      ...comp,
                      competitionType: t === comp.competitionType ? "" : t,
                    })
                  }
                  options={COMPETITION_TYPES.map((t) => ({ value: t, label: c.types[t] }))}
                  className="w-full grid-flow-row grid-cols-2 md:grid md:max-w-[440px]"
                />
              </div>
              <FieldRow label={c.fields.location} htmlFor="wizard-location">
                <FieldInput
                  id="wizard-location"
                  autoComplete="off"
                  placeholder={c.ui.optional}
                  value={comp.location}
                  onChange={(e) => setComp({ ...comp, location: e.target.value })}
                />
              </FieldRow>
              <LongTextRow label={c.fields.notes} htmlFor="wizard-notes">
                <FieldTextarea
                  id="wizard-notes"
                  rows={2}
                  placeholder={c.ui.notesPlaceholder}
                  value={comp.notes}
                  onChange={(e) => setComp({ ...comp, notes: e.target.value })}
                />
              </LongTextRow>
            </Fields>
          </div>
        ) : null}

        {step === 1 ? (
          athletes.length === 0 ? (
            <EmptyLine>{w.noActiveAthletes}</EmptyLine>
          ) : (
            <Group heading={w.selectAthletes}>
              <AthletePickList
                label={w.selectAthletes}
                athletes={athletes}
                picks={picks}
                onToggleAthlete={toggleAthlete}
                onToggleCategory={toggleCategory}
              />
            </Group>
          )
        ) : null}

        {step === 2
          ? entries.map((e) => (
              <Group key={e.id} heading={`${e.athleteName}, ${e.category}`}>
                {e.repertoire.length === 0 ? (
                  <Surface className="text-muted-foreground">{w.noRepertoire}</Surface>
                ) : (
                  <Fields>
                    {ENTRY_ROUNDS.map((r) => (
                      <FieldRow
                        key={r.kata}
                        label={rounds[r.labelKey]}
                        htmlFor={`wizard-${e.id}-${r.kata}`}
                      >
                        <FieldSelect
                          id={`wizard-${e.id}-${r.kata}`}
                          value={e.draft[r.kata]}
                          onChange={(ev) => setDraft(e.id, r.kata, ev.target.value)}
                        >
                          <option value="">{c.ui.noKata}</option>
                          {e.repertoire.map((k) => (
                            <option key={k.kataId} value={k.kataId}>
                              {k.kataName}
                            </option>
                          ))}
                        </FieldSelect>
                      </FieldRow>
                    ))}
                  </Fields>
                )}
              </Group>
            ))
          : null}

        {step === 3
          ? entries.map((e) => (
              <Group key={e.id} heading={`${e.athleteName}, ${e.category}`}>
                <Fields>
                  <FieldRow
                    label={c.entry.placement}
                    labelId={`wizard-${e.id}-placement`}
                    control="auto"
                  >
                    <Stepper
                      labelledBy={`wizard-${e.id}-placement`}
                      value={e.draft.resultPlacement ? Number(e.draft.resultPlacement) : null}
                      onChange={(n) =>
                        setDraft(e.id, "resultPlacement", n == null ? "" : String(n))
                      }
                      min={1}
                      max={99}
                      clearable
                      emptyLabel={c.ui.none}
                      format={(n) => fill(c.ui.placeShort, { n })}
                      emphasis={Boolean(e.draft.resultPlacement)}
                      decrementLabel={c.ui.placeLower}
                      incrementLabel={c.ui.placeHigher}
                    />
                  </FieldRow>
                  <FieldRow label={c.entry.roundReached} htmlFor={`wizard-${e.id}-reached`}>
                    <FieldInput
                      id={`wizard-${e.id}-reached`}
                      autoComplete="off"
                      value={e.draft.resultRoundReached}
                      onChange={(ev) => setDraft(e.id, "resultRoundReached", ev.target.value)}
                    />
                  </FieldRow>
                  {ENTRY_ROUNDS.filter((r) => e.draft[r.kata]).map((r) => {
                    const label = rounds[r.labelKey];
                    const kata = e.repertoire.find((k) => k.kataId === e.draft[r.kata]);
                    const heading = kata ? `${label}, ${kata.kataName}` : label;
                    return (
                      <div key={r.result} className="flex flex-col gap-2 px-4 py-3">
                        <span className="text-[17px] leading-[22px] md:text-[15px] md:leading-5">
                          {heading}
                        </span>
                        <ResultChoice
                          label={fill(c.ui.resultOf, { round: heading })}
                          value={e.draft[r.result]}
                          onChange={(v) => setDraft(e.id, r.result, v)}
                          winLabel={c.result.win}
                          lossLabel={c.result.loss}
                          className="md:max-w-[320px]"
                        />
                      </div>
                    );
                  })}
                </Fields>
              </Group>
            ))
          : null}

        {step === 4
          ? entries.map((e) => (
              <Group key={e.id} heading={`${e.athleteName}, ${e.category}`}>
                <Fields>
                  {FEEDBACK_KEYS.map((key) => (
                    <LongTextRow key={key} label={c.entry[key]} htmlFor={`wizard-${e.id}-${key}`}>
                      <FieldTextarea
                        id={`wizard-${e.id}-${key}`}
                        rows={2}
                        value={e.draft[key]}
                        onChange={(ev) => setDraft(e.id, key, ev.target.value)}
                      />
                    </LongTextRow>
                  ))}
                </Fields>
              </Group>
            ))
          : null}

        <ErrorLine alert className="px-4">
          {error}
        </ErrorLine>
      </ScreenMain>

      <SidePanel label={stepTitle} phone="plain" className="max-md:p-0">
        <div className="flex flex-col gap-1.5 max-md:hidden">
          <h2 className="text-[22px] leading-7 font-bold tracking-[-0.01em]">
            {w.steps[STEP_KEYS[step]]}
          </h2>
          <p className="text-muted-foreground">{stepTitle}</p>
        </div>
        <ol className={groupClass("ground", "divide-y divide-hairline max-md:hidden")}>
          {STEP_KEYS.map((key, i) => (
            <li
              key={key}
              aria-current={i === step ? "step" : undefined}
              className={cn(
                "flex min-h-11 items-center gap-3 px-4 py-2.5",
                i === step && "font-semibold",
                i > step && "text-muted-foreground",
              )}
            >
              <span className="flex w-3 flex-none justify-center">
                {i < step ? (
                  <Mark kind="tick" />
                ) : i === step ? (
                  <Mark kind="dot" />
                ) : null}
              </span>
              {w.steps[key]}
            </li>
          ))}
        </ol>
        <Dock className="md:mt-auto">
          {step > 1 ? (
            <TextButton
              disabled={busy}
              onClick={() => setStep((s) => s - 1)}
              className="max-md:self-center md:mr-auto"
            >
              {w.back}
            </TextButton>
          ) : null}
          <PrimaryButton type="button" disabled={busy} onClick={onPrimary}>
            {busy ? nl.common.loading : step === 4 ? w.finish : w.next}
          </PrimaryButton>
        </Dock>
      </SidePanel>
    </Screen>
  );
}

const FEEDBACK_KEYS = [
  "feedbackBefore",
  "feedbackPerformance",
  "feedbackImprovement",
  "feedbackLesson",
  "coachNotes",
] as const;
