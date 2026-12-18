"use client";

import {
  type FormEvent,
  type ReactNode,
  startTransition,
  useActionState,
  useEffect,
  useId,
  useState,
} from "react";
import {
  type FieldErrors,
  FormProvider,
  type UseFormRegister,
  useController,
  useForm,
  useFormContext,
} from "react-hook-form";
import {
  RecorderCard,
  RecorderGroup,
  RecorderProvider,
} from "@/components/forms/gesprek-recorder";
import { PrimaryButton, TextButton, TextLink } from "@/components/ui/actions";
import { FOCUS } from "@/components/ui/focus";
import {
  ErrorLine,
  FieldInput,
  FieldRow,
  Fields,
  FieldSelect,
  FieldTextarea,
  LongTextRow,
} from "@/components/ui/form-rows";
import { Group, Surface } from "@/components/ui/grouped-list";
import { Mark, type MarkKind } from "@/components/ui/marks";
import { SidePanel } from "@/components/ui/panel";
import { RatingPills } from "@/components/ui/rating";
import { Screen, ScreenMain } from "@/components/ui/screen";
import { SegmentedChoice } from "@/components/ui/segmented";
import { Dock } from "@/components/ui/side-sheet";
import { Stepper } from "@/components/ui/stepper";
import type { FeedbackFormState } from "@/features/feedback/actions";
import { type FormType, maxMeetingNumber } from "@/features/feedback/form-type";
import {
  ACTION_COUNT_FIELD,
  actionKataField,
  actionTextField,
  type Disposition,
  kataNotesField,
  kataScoreField,
  prepActionDispField,
  prepActionReasonField,
  prepGoalDispField,
  prepGoalReasonField,
  reviewActionCarryField,
  reviewActionDispField,
  reviewActionNoteField,
  reviewGoalCarryTextField,
  reviewGoalDispField,
  reviewGoalMomentumField,
  reviewGoalReasonField,
} from "@/features/feedback/schema";
import type { InitialTranscript } from "@/features/transcripts/recorder-state";
import { useMessages } from "@/i18n/client";
import { cn } from "@/lib/utils";
import type { Messages } from "@/messages";

// Shared primitives for the feedback forms (all templates) and the athlete's prepare
// form. All field values are strings (native FormData); the server coerces. RHF
// register is typed over a string record. Score controls (pills, steppers) are
// controlled through the form context and submit through a hidden input of the same name.
export type FBValues = Record<string, string>;
export type FBRegister = UseFormRegister<FBValues>;
export type FBErrors = FieldErrors<FBValues>;

/** Fills `{key}` placeholders in a message. */
export function fillText(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ""));
}

function toScore(value: string | undefined): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

const fromScore = (n: number | null) => (n == null ? "" : String(n));

export function Field({
  label,
  error,
  htmlFor,
  children,
}: {
  label: string;
  error?: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <LongTextRow label={label} htmlFor={htmlFor} error={error}>
      {children}
    </LongTextRow>
  );
}

/**
 * A section of a gesprek form: 22px and flush on the phone, 17px and indented over
 * the white groups from `md` (as the K10, M10 and P boards draw it).
 */
export function FormSectionTitle({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="flex flex-col md:px-4">
      <h2 className="text-[22px] leading-7 font-bold tracking-[-0.01em] md:text-[17px] md:leading-[22px] md:font-semibold md:tracking-normal">
        {title}
      </h2>
      {description ? <p className="text-muted-foreground">{description}</p> : null}
    </div>
  );
}

export function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <Group heading={title} as="h3">
      <div className="flex flex-col gap-3.5 md:gap-6">{children}</div>
    </Group>
  );
}

// `readOnly` (NOT `disabled`) when soft-locked: a disabled input is omitted from
// FormData, which would null the athlete's answer on the coach's save. readOnly still
// submits. The muted text makes the lock visible.
const readOnlyCls = (readOnly?: boolean) => (readOnly ? "text-muted-foreground" : "");

export function TextField({
  label,
  name,
  register,
  rows = 2,
  readOnly,
}: {
  label: string;
  name: string;
  register: FBRegister;
  rows?: number;
  readOnly?: boolean;
}) {
  const id = useId();
  return (
    <LongTextRow label={label} htmlFor={id}>
      <FieldTextarea
        id={id}
        rows={rows}
        readOnly={readOnly}
        className={readOnlyCls(readOnly)}
        {...register(name)}
      />
    </LongTextRow>
  );
}

/**
 * A 1 to 5 score: the label above five round buttons. Needs the form context
 * (`FeedbackFormShell` and the prepare form provide it); `register` stays in the
 * props for callers. Locked: the buttons are disabled, the hidden input still submits.
 */
export function RatingField({
  label,
  name,
  error,
  readOnly,
}: {
  label: string;
  name: string;
  register: FBRegister;
  error?: string;
  readOnly?: boolean;
}) {
  const t = useMessages().feedback.form;
  const id = useId();
  const { control } = useFormContext<FBValues>();
  const { field } = useController({ name, control });
  return (
    <LongTextRow label={label} labelId={id} error={error} errorId={`${id}-error`}>
      <RatingPills
        labelledBy={id}
        value={toScore(field.value)}
        onChange={(n) => field.onChange(fromScore(n))}
        clearable
        name={name}
        disabled={readOnly}
        optionLabel={(n) => fillText(t.ratingOption, { n, max: 5 })}
      />
    </LongTextRow>
  );
}

export function HeaderFields({
  register,
  errors,
  maxMeeting = 3,
  templateChoice,
  confirmTemplateSwitch = false,
}: {
  register: FBRegister;
  errors: FBErrors;
  maxMeeting?: number;
  /** The template switch (links), shown as the first row. */
  templateChoice?: ReactNode;
  /** Something is typed: switching reloads the page, so ask first. */
  confirmTemplateSwitch?: boolean;
}) {
  const nl = useMessages();
  const f = nl.feedback;
  const id = useId();
  const { control } = useFormContext<FBValues>();
  const { field } = useController({ name: "meetingNumber", control });
  return (
    <Group heading={f.form.thisMeeting}>
      <Fields>
        {templateChoice ? (
          <FieldRow label={f.template} labelId={`${id}-template`} control="auto">
            <div
              className="contents"
              onClickCapture={(e) => {
                if (!confirmTemplateSwitch) return;
                const link = (e.target as HTMLElement).closest("a");
                if (link && !link.hasAttribute("aria-current") && !window.confirm(f.form.switchTemplate)) {
                  e.preventDefault();
                  e.stopPropagation();
                }
              }}
            >
              {templateChoice}
            </div>
          </FieldRow>
        ) : null}
        <FieldRow
          label={f.meeting}
          labelId={`${id}-number`}
          control="auto"
          error={errors.meetingNumber?.message}
          errorId={`${id}-number-error`}
        >
          <Stepper
            labelledBy={`${id}-number`}
            value={toScore(field.value)}
            onChange={(n) => field.onChange(fromScore(n))}
            min={1}
            max={maxMeeting}
            name="meetingNumber"
            decrementLabel={f.form.lower}
            incrementLabel={f.form.higher}
            emphasis
          />
        </FieldRow>
        <FieldRow
          label={f.date}
          htmlFor={`${id}-date`}
          error={errors.meetingDate?.message}
          errorId={`${id}-date-error`}
        >
          <FieldInput
            id={`${id}-date`}
            type="date"
            aria-invalid={!!errors.meetingDate}
            aria-describedby={errors.meetingDate ? `${id}-date-error` : undefined}
            {...register("meetingDate")}
          />
        </FieldRow>
        <FieldRow
          label={f.season}
          htmlFor={`${id}-season`}
          error={errors.season?.message}
          errorId={`${id}-season-error`}
        >
          <FieldInput
            id={`${id}-season`}
            className="tabular-nums"
            aria-invalid={!!errors.season}
            aria-describedby={errors.season ? `${id}-season-error` : undefined}
            {...register("season")}
          />
        </FieldRow>
      </Fields>
    </Group>
  );
}

/** The coach's side: strengths and development area, plus any template extras as `children`. */
export function CoachSection({
  register,
  children,
}: {
  register: FBRegister;
  children?: ReactNode;
}) {
  const f = useMessages().feedback;
  return (
    <Group heading={f.sideB}>
      <Fields>
        <TextField label={f.fields.coachStrength} name="coachStrength" register={register} rows={3} />
        <TextField
          label={f.fields.coachDevelopmentArea}
          name="coachDevelopmentArea"
          register={register}
          rows={3}
        />
        {children}
      </Fields>
    </Group>
  );
}

/** A goal in the side sheet: bold label over a full-width single-line field. */
export function GoalField({
  label,
  name,
  register,
}: {
  label: string;
  name: string;
  register: FBRegister;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={id}
        className="text-[17px] leading-[22px] font-semibold md:text-[15px] md:leading-5"
      >
        {label}
      </label>
      <FieldInput id={id} {...register(name)} />
    </div>
  );
}

/** The goals of the side sheet ("Doelen"), one `GoalField` per child. */
export function GoalsGroup({ children }: { children: ReactNode }) {
  const f = useMessages().feedback;
  return (
    <Group heading={f.goals} as="h3" flush>
      <div className="flex flex-col gap-3">{children}</div>
    </Group>
  );
}

/**
 * The athlete side, then the coach side, each at the full column width, in the order
 * the gesprek is held. The templates pair no athlete answer with a coach field, so the
 * two blocks stack rather than sit side by side.
 */
export function FeedbackColumns({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-3.5 md:gap-6 [&>*]:min-w-0">{children}</div>;
}

// ── Dynamic, kata-taggable action items ───────────────────────────────────────
export type ActionItemDefault = { text: string; kataId: string | null };

type ActionRow = { key: string; text: string; kataId: string };
// Initial rows are keyed by position so the server and client render the same ids;
// rows added later take a client-side counter.
let actionRowSeq = 0;
const blankRow = (text = "", kataId = "", key = `air-new-${actionRowSeq++}`): ActionRow => ({
  key,
  text,
  kataId,
});

export function ActionItemsList({
  repertoire,
  defaultItems,
}: {
  repertoire: KataRepertoireItem[];
  defaultItems: ActionItemDefault[];
}) {
  const f = useMessages().feedback;
  const id = useId();
  const [rows, setRows] = useState<ActionRow[]>(() =>
    defaultItems.length > 0
      ? defaultItems.map((d, i) => blankRow(d.text, d.kataId ?? "", `air-${i}`))
      : [blankRow("", "", "air-0")],
  );

  return (
    <Group heading={f.actionItems} as="h3" flush>
      {/* Row count bounds the server-side parse loop (names re-index by position). */}
      <input type="hidden" name={ACTION_COUNT_FIELD} value={rows.length} readOnly />
      <div className="flex flex-col gap-2">
        {rows.map((row, i) => {
          const title = fillText(f.form.actionItem, { n: i + 1 });
          const textId = `${id}-${row.key}-text`;
          const kataId = `${id}-${row.key}-kata`;
          return (
            <div key={row.key} className="flex flex-col gap-2 rounded-xl bg-ground p-3">
              <div className="flex items-center justify-between gap-3">
                <label
                  htmlFor={textId}
                  className="text-[17px] leading-[22px] font-semibold md:text-[15px] md:leading-5"
                >
                  {title}
                </label>
                <button
                  type="button"
                  onClick={() => setRows((rs) => rs.filter((r) => r.key !== row.key))}
                  aria-label={fillText(f.form.removeItem, { n: i + 1 })}
                  className={cn(
                    "-mr-2 flex min-h-11 items-center px-2 text-[15px] leading-5 text-muted-foreground underline underline-offset-2 md:-mr-0 md:min-h-8 md:px-0 md:text-[13px] md:leading-[18px]",
                    FOCUS,
                  )}
                >
                  {f.actions.remove}
                </button>
              </div>
              <FieldInput
                id={textId}
                tone="surface"
                name={actionTextField(i)}
                defaultValue={row.text}
                placeholder={f.actions.placeholder}
              />
              <div className="flex items-center gap-3">
                <label
                  htmlFor={kataId}
                  className="flex-none text-[17px] leading-[22px] md:text-[15px] md:leading-5"
                >
                  {f.actions.kata}
                </label>
                <FieldSelect
                  id={kataId}
                  tone="surface"
                  name={actionKataField(i)}
                  defaultValue={row.kataId}
                  className="flex-1"
                >
                  <option value="">{f.actions.general}</option>
                  {repertoire.map((k) => (
                    <option key={k.kataId} value={k.kataId}>
                      {k.kataName}
                    </option>
                  ))}
                </FieldSelect>
              </div>
            </div>
          );
        })}
        {rows.length === 0 ? <p className="text-muted-foreground">{f.actions.empty}</p> : null}
        <TextButton
          onClick={() => setRows((rs) => [...rs, blankRow()])}
          className="self-start md:min-h-11"
        >
          {f.actions.add}
        </TextButton>
      </div>
    </Group>
  );
}

// ── Review panel ("Sinds vorige afspraak") ────────────────────────────────────
export type ReviewGoalItem = {
  id: string;
  category: "main" | "performance" | "outcome" | "kata_focus";
  text: string;
  athleteDisposition: Disposition | null;
  athleteReason: string | null;
};
export type ReviewActionItem = {
  id: string;
  text: string;
  kataName: string | null;
  athleteDisposition: Disposition | null;
  athleteReason: string | null;
};
export type FeedbackReview = {
  goals: ReviewGoalItem[];
  actions: ReviewActionItem[];
};

type GoalVerdict = "achieved" | "carried" | "dropped";
type Momentum = "progressing" | "stalled";

// Coach's goal verdict mapped to the athlete's claim vocabulary, for mismatch.
function goalVerdictToClaim(v: string): Disposition | null {
  if (v === "achieved") return "done";
  if (v === "carried") return "partly";
  if (v === "dropped") return "not_done";
  return null;
}

const DISPOSITION_MARK: Record<Disposition, MarkKind> = {
  done: "tick",
  partly: "dot",
  not_done: "dash",
};

// Three verdicts share the phone width: tighter padding keeps "Niet gehaald" on one line.
const TIGHT_CHOICE = "max-md:[&_span]:px-1";

function dispositionOptions(f: Messages["feedback"]) {
  return (["done", "partly", "not_done"] as const).map((value) => ({
    value,
    label: f.disposition[value],
  }));
}

/** A labelled line inside the ground box of a review row: label left from `md`, above on the phone. */
function BoxLine({
  label,
  htmlFor,
  labelId,
  children,
}: {
  label: string;
  htmlFor?: string;
  labelId?: string;
  children: ReactNode;
}) {
  const cls = "text-[15px] leading-5 md:w-[200px] md:flex-none";
  return (
    <div className="flex flex-col gap-1.5 md:flex-row md:flex-wrap md:items-center md:gap-x-3">
      {htmlFor ? (
        <label htmlFor={htmlFor} id={labelId} className={cls}>
          {label}
        </label>
      ) : (
        <span id={labelId} className={cls}>
          {label}
        </span>
      )}
      <div className="flex min-w-0 flex-col gap-1.5 md:flex-1">{children}</div>
    </div>
  );
}

function AthleteClaim({
  disposition,
  reason,
}: {
  disposition: Disposition;
  reason: string | null;
}) {
  const f = useMessages().feedback;
  return (
    <span className="mt-1 flex flex-wrap items-center gap-1.5 text-[13px] leading-[18px] text-muted-foreground">
      <Mark kind={DISPOSITION_MARK[disposition]} />
      <span>
        {f.review.athleteClaim}:{" "}
        <strong className="font-semibold text-foreground">{f.disposition[disposition]}</strong>
      </span>
      {reason ? <span>“{reason}”</span> : null}
    </span>
  );
}

function Mismatch() {
  const f = useMessages().feedback;
  return <span className="text-[13px] leading-[18px] font-semibold">{f.review.mismatch}</span>;
}

function ReviewGoalRow({
  goal,
  fieldErrors,
}: {
  goal: ReviewGoalItem;
  fieldErrors?: Record<string, string>;
}) {
  const f = useMessages().feedback;
  const id = useId();
  const [verdict, setVerdict] = useState<GoalVerdict | "">("");
  const [momentum, setMomentum] = useState<Momentum | "">("");
  const coachClaim = goalVerdictToClaim(verdict);
  const mismatch =
    !!goal.athleteDisposition && !!coachClaim && goal.athleteDisposition !== coachClaim;
  const needsReason = verdict === "dropped" || verdict === "carried";
  const momentumError =
    verdict === "carried" ? fieldErrors?.[reviewGoalMomentumField(goal.id)] : undefined;
  const reasonError = fieldErrors?.[reviewGoalReasonField(goal.id)];

  return (
    <div className="flex flex-col gap-3 px-4 py-3">
      <div className="flex flex-col gap-2.5 md:flex-row md:flex-wrap md:items-start md:justify-between md:gap-3">
        <div className="flex min-w-0 flex-col md:flex-[1_1_260px]">
          <span className="text-[17px] leading-[22px] md:text-[15px] md:leading-5">{goal.text}</span>
          {goal.athleteDisposition ? (
            <AthleteClaim disposition={goal.athleteDisposition} reason={goal.athleteReason} />
          ) : null}
        </div>
        <div className="flex max-w-full flex-col gap-1 md:flex-none md:items-end">
          <SegmentedChoice
            label={goal.text}
            name={reviewGoalDispField(goal.id)}
            value={verdict || null}
            onChange={(v) => {
              setVerdict((cur) => (cur === v ? "" : v));
              setMomentum("");
            }}
            options={[
              { value: "achieved", label: f.review.goalAchieved },
              { value: "carried", label: f.review.goalCarried },
              { value: "dropped", label: f.review.goalDropped },
            ]}
            className={TIGHT_CHOICE}
          />
          {mismatch ? <Mismatch /> : null}
        </div>
      </div>
      {needsReason ? (
        <div className="flex flex-col gap-3 rounded-xl bg-ground p-3 md:gap-2.5">
          {verdict === "carried" ? (
            <BoxLine label={f.review.momentum} labelId={`${id}-momentum`}>
              <SegmentedChoice
                labelledBy={`${id}-momentum`}
                name={reviewGoalMomentumField(goal.id)}
                value={momentum || null}
                onChange={(v) => setMomentum((cur) => (cur === v ? "" : v))}
                options={[
                  { value: "progressing", label: f.review.momentumProgressing },
                  { value: "stalled", label: f.review.momentumStalled },
                ]}
                className="md:self-start"
              />
              <ErrorLine>{momentumError}</ErrorLine>
            </BoxLine>
          ) : null}
          <BoxLine label={f.review.reason} htmlFor={`${id}-reason`}>
            <FieldInput
              id={`${id}-reason`}
              tone="surface"
              name={reviewGoalReasonField(goal.id)}
              placeholder={f.review.reasonPlaceholder}
              aria-invalid={!!reasonError}
              aria-describedby={reasonError ? `${id}-reason-error` : undefined}
            />
            <ErrorLine id={`${id}-reason-error`}>{reasonError}</ErrorLine>
          </BoxLine>
          {verdict === "carried" ? (
            <BoxLine label={f.review.carry} htmlFor={`${id}-carry`}>
              <FieldInput
                id={`${id}-carry`}
                tone="surface"
                name={reviewGoalCarryTextField(goal.id)}
                defaultValue={goal.text}
              />
            </BoxLine>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function ReviewActionRow({ action }: { action: ReviewActionItem }) {
  const f = useMessages().feedback;
  const id = useId();
  const [verdict, setVerdict] = useState<Disposition | "">("");
  const [carry, setCarry] = useState(false);
  const mismatch =
    !!action.athleteDisposition && verdict !== "" && action.athleteDisposition !== verdict;
  const canCarry = verdict !== "" && verdict !== "done";

  return (
    <div className="flex flex-col gap-3 px-4 py-3">
      <div className="flex flex-col gap-2.5 md:flex-row md:flex-wrap md:items-start md:justify-between md:gap-3">
        <div className="flex min-w-0 flex-col md:flex-[1_1_260px]">
          <span className="text-[17px] leading-[22px] md:text-[15px] md:leading-5">
            {action.text}
          </span>
          <span className="text-[13px] leading-[18px] text-muted-foreground">
            {action.kataName ?? f.actions.general}
          </span>
          {action.athleteDisposition ? (
            <AthleteClaim disposition={action.athleteDisposition} reason={action.athleteReason} />
          ) : null}
        </div>
        <div className="flex max-w-full flex-col gap-1 md:flex-none md:items-end">
          <SegmentedChoice
            label={action.text}
            name={reviewActionDispField(action.id)}
            value={verdict || null}
            onChange={(v) => {
              const next = verdict === v ? "" : v;
              setVerdict(next);
              if (next === "" || next === "done") setCarry(false);
            }}
            options={dispositionOptions(f)}
            className={TIGHT_CHOICE}
          />
          {mismatch ? <Mismatch /> : null}
        </div>
      </div>
      {/* The note always submits (empty until judged), so it stays in the DOM. */}
      <div
        className={cn(
          "flex flex-col gap-3 rounded-xl bg-ground p-3 md:gap-2.5",
          verdict === "" && "hidden",
        )}
      >
        <BoxLine label={f.review.note} htmlFor={`${id}-note`}>
          <FieldInput
            id={`${id}-note`}
            tone="surface"
            name={reviewActionNoteField(action.id)}
            placeholder={f.review.reasonPlaceholder}
          />
        </BoxLine>
        {canCarry ? (
          <>
            <button
              type="button"
              aria-pressed={carry}
              onClick={() => setCarry((c) => !c)}
              className={cn("flex h-11 items-center self-start rounded-full md:h-auto", FOCUS)}
            >
              <span
                className={cn(
                  "flex h-9 items-center rounded-full px-3.5 text-[15px] font-semibold",
                  carry ? "bg-primary text-primary-foreground" : "bg-card",
                )}
              >
                {f.review.carry}
              </span>
            </button>
            {carry ? (
              <input type="hidden" name={reviewActionCarryField(action.id)} value="on" />
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}

function ReviewGroups({
  review,
  goal,
  action,
}: {
  review: FeedbackReview;
  goal: (g: ReviewGoalItem) => ReactNode;
  action: (a: ReviewActionItem) => ReactNode;
}) {
  const f = useMessages().feedback;
  return (
    <section className="flex flex-col gap-2 md:gap-4">
      <FormSectionTitle title={f.review.title} />
      {review.goals.length > 0 ? (
        <Group heading={f.review.goalsTitle} as="h3">
          <Fields>{review.goals.map(goal)}</Fields>
        </Group>
      ) : null}
      {review.actions.length > 0 ? (
        <Group heading={f.review.actionsTitle} as="h3">
          <Fields>{review.actions.map(action)}</Fields>
        </Group>
      ) : null}
    </section>
  );
}

export function ReviewPanel({
  review,
  fieldErrors,
}: {
  review: FeedbackReview;
  fieldErrors?: Record<string, string>;
}) {
  if (review.goals.length === 0 && review.actions.length === 0) return null;
  return (
    <ReviewGroups
      review={review}
      goal={(g) => <ReviewGoalRow key={g.id} goal={g} fieldErrors={fieldErrors} />}
      action={(a) => <ReviewActionRow key={a.id} action={a} />}
    />
  );
}

// ── Athlete self-disposition (prepare flow, Side A) ───────────────────────────
function AthleteReviewRow({
  text,
  kataName,
  dispField,
  reasonField,
  fieldErrors,
}: {
  text: string;
  kataName: string | null;
  dispField: string;
  reasonField: string;
  fieldErrors?: Record<string, string>;
}) {
  const f = useMessages().feedback;
  const id = useId();
  const [disp, setDisp] = useState<Disposition | "">("");
  const needsReason = disp === "partly" || disp === "not_done";
  const error = fieldErrors?.[reasonField];
  return (
    <div className="flex flex-col gap-3 px-4 py-3">
      <div className="flex flex-col gap-2.5 md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-3">
        <div className="flex min-w-0 flex-col md:flex-[1_1_260px]">
          <span className="text-[17px] leading-[22px] md:text-[15px] md:leading-5">{text}</span>
          {kataName ? (
            <span className="text-[13px] leading-[18px] text-muted-foreground">{kataName}</span>
          ) : null}
        </div>
        <SegmentedChoice
          label={text}
          name={dispField}
          value={disp || null}
          onChange={(v) => setDisp((cur) => (cur === v ? "" : v))}
          options={dispositionOptions(f)}
          className={cn("md:flex-none", TIGHT_CHOICE)}
        />
      </div>
      {needsReason ? (
        <div className="flex flex-col gap-2">
          <label
            htmlFor={`${id}-reason`}
            className="text-[17px] leading-[22px] font-semibold md:text-[15px] md:leading-5"
          >
            {f.review.reason}
          </label>
          <FieldTextarea
            id={`${id}-reason`}
            name={reasonField}
            rows={2}
            placeholder={f.review.reasonPlaceholder}
            aria-invalid={!!error}
            aria-describedby={error ? `${id}-reason-error` : undefined}
          />
          <ErrorLine id={`${id}-reason-error`}>{error}</ErrorLine>
        </div>
      ) : null}
    </div>
  );
}

export function AthleteReviewPanel({
  review,
  fieldErrors,
}: {
  review: FeedbackReview;
  fieldErrors?: Record<string, string>;
}) {
  const f = useMessages().feedback;
  if (review.goals.length === 0 && review.actions.length === 0) return null;
  return (
    <ReviewGroups
      review={review}
      goal={(g) => (
        <AthleteReviewRow
          key={g.id}
          text={g.text}
          kataName={null}
          dispField={prepGoalDispField(g.id)}
          reasonField={prepGoalReasonField(g.id)}
          fieldErrors={fieldErrors}
        />
      )}
      action={(a) => (
        <AthleteReviewRow
          key={a.id}
          text={a.text}
          kataName={a.kataName ?? f.actions.general}
          dispField={prepActionDispField(a.id)}
          reasonField={prepActionReasonField(a.id)}
          fieldErrors={fieldErrors}
        />
      )}
    />
  );
}

// ── Kata self-rating (CADET / JUNIOR / SENIOR) ────────────────────────────────
export type KataRepertoireItem = { kataId: string; kataName: string };

/** `group`: a muted group heading (coach form); `section`: a 17px section title (prepare form). */
export type FeedbackHeadingStyle = "group" | "section";

function KataScoreRow({
  item,
  register,
  readOnly,
}: {
  item: KataRepertoireItem;
  register: FBRegister;
  readOnly?: boolean;
}) {
  const f = useMessages().feedback;
  const id = useId();
  const { control } = useFormContext<FBValues>();
  const { field } = useController({ name: kataScoreField(item.kataId), control });
  const score = toScore(field.value);
  return (
    <div className="flex flex-col gap-2.5 py-3 pr-3 pl-4">
      <div className="flex items-center justify-between gap-3">
        <span className="min-w-0 text-[17px] leading-[22px] font-semibold md:text-[15px] md:leading-5">
          {item.kataName}
        </span>
        <Stepper
          label={`${item.kataName}, ${f.kataSelfScore}`}
          value={score}
          onChange={(n) => field.onChange(fromScore(n))}
          min={1}
          max={10}
          clearable
          name={kataScoreField(item.kataId)}
          emptyLabel={f.form.none}
          decrementLabel={fillText(f.form.kataLower, { kata: item.kataName })}
          incrementLabel={fillText(f.form.kataHigher, { kata: item.kataName })}
          emphasis={score != null}
          disabled={readOnly}
        />
      </div>
      <div className="flex flex-wrap items-start gap-x-3 gap-y-1.5 pr-1">
        <label
          htmlFor={`${id}-notes`}
          className="text-[13px] leading-[18px] text-muted-foreground max-md:basis-full md:flex-[0_0_64px] md:pt-3 md:text-[15px] md:leading-5"
        >
          {f.kataSelfNotes}
        </label>
        <FieldTextarea
          id={`${id}-notes`}
          aria-label={`${item.kataName}, ${f.kataSelfNotes}`}
          rows={2}
          readOnly={readOnly}
          className={cn("flex-[1_1_240px]", readOnlyCls(readOnly))}
          {...register(kataNotesField(item.kataId))}
        />
      </div>
    </div>
  );
}

export function KataSelfRating({
  repertoire,
  register,
  readOnly,
  headingStyle = "group",
}: {
  repertoire: KataRepertoireItem[];
  register: FBRegister;
  readOnly?: boolean;
  headingStyle?: FeedbackHeadingStyle;
}) {
  const f = useMessages().feedback;
  if (repertoire.length === 0) return null;
  const rows = (
    <Fields>
      {repertoire.map((k) => (
        <KataScoreRow key={k.kataId} item={k} register={register} readOnly={readOnly} />
      ))}
    </Fields>
  );
  if (headingStyle === "section") {
    return (
      <section className="flex flex-col gap-2 md:gap-4">
        <FormSectionTitle title={f.kataSelfRating} description={f.kataSelfRatingHint} />
        {rows}
      </section>
    );
  }
  return (
    <Group heading={f.kataSelfRating} as="h3">
      {rows}
      <p className="px-4 pt-2 text-[13px] leading-[18px] text-muted-foreground">
        {f.kataSelfRatingHint}
      </p>
    </Group>
  );
}

// ── Side A (athlete self-assessment) — single source of truth ─────────────────
type FieldKey = keyof Messages["feedback"]["fields"];
export type SideAItem = { name: FieldKey; kind: "text" | "rating"; rows?: number };

// The pills show the 1 to 5 scale, so rating rows use the label without "(1-5)".
function ratingLabel(f: Messages["feedback"], name: FieldKey): string {
  const short = f.detail.scoreLabels as Partial<Record<FieldKey, string>>;
  return short[name] ?? f.fields[name];
}

const text = (name: FieldKey, rows?: number): SideAItem => ({ name, kind: "text", rows });
const rating = (name: FieldKey): SideAItem => ({ name, kind: "rating" });

/** The athlete-fillable fields per template, in order. The field name is also its label key. */
export const SIDE_A_ITEMS: Record<FormType, readonly SideAItem[]> = {
  U12: [
    text("athleteProudOf"),
    text("athleteHardestThing"),
    text("athleteShowParents"),
    rating("athleteFunScore"),
    text("athleteMakeMoreFun"),
    text("athleteQuestion"),
  ],
  CADET: [
    text("athleteProudOf"),
    text("athleteHardestThing"),
    rating("selfRatingTraining"),
    rating("selfRatingMotivation"),
    rating("selfRatingBody"),
    rating("selfRatingCompetition"),
    text("athleteNeedsWork"),
    text("athleteQuestion"),
  ],
  JUNIOR: [
    rating("selfRatingTraining"),
    rating("selfRatingMotivation"),
    rating("selfRatingBody"),
    rating("selfRatingCompetition"),
    text("trainingQualityReflection", 3),
    text("competitionReflection", 3),
    text("mentalPreparation", 3),
    text("athleteQuestion"),
  ],
  SENIOR: [
    rating("selfRatingTraining"),
    rating("selfRatingTrainingQuality"),
    rating("selfRatingMotivation"),
    rating("selfRatingBody"),
    rating("selfRatingRecovery"),
    rating("selfRatingMental"),
    text("trainingPeriodReflection", 4),
    text("physicalStateNotes", 3),
    text("competitionReflection", 3),
    text("mentalPreparationReview", 3),
    text("athleteDiscussionPoints", 3),
  ],
};

// Renders the athlete-fillable fields for a template, then the kata self-rating
// block. Reused by the public prepare form (editable) AND the coach meeting form
// (readOnly soft-lock). Without `title` the caller places a heading; with `title`
// the fields get it as a group heading (`titleAction` on its right) or a section title.
export function SideAFields({
  formType,
  register,
  errors,
  repertoire = [],
  readOnly = false,
  title,
  titleAction,
  headingStyle = "group",
}: {
  formType: FormType;
  register: FBRegister;
  errors: FBErrors;
  repertoire?: KataRepertoireItem[];
  readOnly?: boolean;
  title?: string;
  titleAction?: ReactNode;
  headingStyle?: FeedbackHeadingStyle;
}) {
  const f = useMessages().feedback;
  const fields = (
    <Fields>
      {SIDE_A_ITEMS[formType].map((it) =>
        it.kind === "rating" ? (
          <RatingField
            key={it.name}
            label={ratingLabel(f, it.name)}
            name={it.name}
            register={register}
            error={errors[it.name]?.message}
            readOnly={readOnly}
          />
        ) : (
          <TextField
            key={it.name}
            label={f.fields[it.name]}
            name={it.name}
            register={register}
            rows={it.rows}
            readOnly={readOnly}
          />
        ),
      )}
    </Fields>
  );
  const kata = (
    <KataSelfRating
      repertoire={repertoire}
      register={register}
      readOnly={readOnly}
      headingStyle={headingStyle}
    />
  );
  if (!title) {
    return (
      <>
        {fields}
        {kata}
      </>
    );
  }
  return (
    <>
      {headingStyle === "section" ? (
        <section className="flex flex-col gap-2 md:gap-4">
          <FormSectionTitle title={title} />
          {fields}
        </section>
      ) : (
        <Group heading={title} action={titleAction} as="h3">
          {fields}
        </Group>
      )}
      {kata}
    </>
  );
}

function LockToggle({ locked, onToggle }: { locked: boolean; onToggle: () => void }) {
  const f = useMessages().feedback;
  return (
    <TextButton onClick={onToggle} className="-my-3 text-[13px] leading-[18px] md:my-0">
      {locked ? f.unlock : f.lock}
    </TextButton>
  );
}

// Soft-lock wrapper: a titled group with an edit/lock toggle in its heading. Passes the
// current `locked` state to its render-prop child (which feeds SideAFields.readOnly).
export function LockableSection({
  title,
  defaultLocked,
  children,
}: {
  title: string;
  defaultLocked: boolean;
  children: (locked: boolean) => ReactNode;
}) {
  const [locked, setLocked] = useState(defaultLocked);
  return (
    <Group
      heading={title}
      as="h3"
      action={<LockToggle locked={locked} onToggle={() => setLocked((l) => !l)} />}
    >
      <div className="flex flex-col gap-3.5 md:gap-6">{children(locked)}</div>
    </Group>
  );
}

/**
 * Side A for a template, in one column: the athlete's fields, then the kata
 * self-rating. With `lock` (the in-person meeting after the athlete prepared) the
 * fields start read-only and the group heading carries the edit/lock toggle.
 */
export function SideASection({
  formType,
  register,
  errors,
  repertoire = [],
  lock = false,
}: {
  formType: FormType;
  register: FBRegister;
  errors: FBErrors;
  repertoire?: KataRepertoireItem[];
  lock?: boolean;
}) {
  const f = useMessages().feedback;
  const [locked, setLocked] = useState(lock);
  return (
    <div className="flex flex-col gap-3.5 md:gap-6">
      <SideAFields
        formType={formType}
        register={register}
        errors={errors}
        repertoire={repertoire}
        readOnly={lock && locked}
        title={f.sideA}
        titleAction={
          lock ? <LockToggle locked={locked} onToggle={() => setLocked((l) => !l)} /> : undefined
        }
      />
    </div>
  );
}

/**
 * Shared RHF wiring for every template: header (gesprek/datum/seizoen) + the
 * template-specific body (Side A, coach side via `children`) + the side sheet
 * (goals via `agreements`, then the action items and the save button). Native
 * FormData + server-authoritative zod (no client resolver), `setError`
 * re-hydration. Used for create + edit.
 *
 * With `header` the form is the whole screen: main column (header first) and the
 * side sheet on the right from `lg`, the dock on the phone. Without it the form
 * renders as one column for a page that places it inside its own screen.
 */
export type FeedbackFormShellProps = {
  formType: FormType;
  athleteId: string;
  feedbackId?: string;
  defaultValues: FBValues;
  // Repertoire feeds the action-item kata picker (empty for U12 → general only).
  repertoire?: KataRepertoireItem[];
  // Existing (non-carried) action rows to pre-fill the dynamic list on edit.
  actionDefaults?: ActionItemDefault[];
  // Previous meeting's open goals + pending actions for the review panel.
  review?: FeedbackReview;
  action: (
    prev: FeedbackFormState,
    formData: FormData,
  ) => Promise<FeedbackFormState>;
  submitLabel: string;
  children: (register: FBRegister, errors: FBErrors) => ReactNode;
  /** The goals, shown at the top of the side sheet ("Nieuwe afspraken"). */
  agreements?: (register: FBRegister, errors: FBErrors) => ReactNode;
  /** Top of the main column (athlete header, back link, title); makes the form the whole screen. */
  header?: ReactNode;
  /** The template switch, shown as the first row of "Dit gesprek". */
  templateChoice?: ReactNode;
  /**
   * Read-only content after the fields in the main column (competitions, reel), so it
   * keeps the column's width. It sits inside the `<form>`: no inputs or submit buttons.
   */
  after?: ReactNode;
  /**
   * Record the gesprek for a transcript: pass it when recording is set up, with the
   * gesprek's existing transcript or null. Left out: no recorder.
   */
  recorder?: { initial: InitialTranscript | null };
};

export type FeedbackTemplateProps = Omit<
  FeedbackFormShellProps,
  "formType" | "children" | "agreements"
> & {
  // Soft-lock Side A (the in-person meeting after the athlete prepared).
  lockSideA?: boolean;
};

// Templates that include the kata self-rating block (CADET / JUNIOR / SENIOR).
export type KataTemplateProps = FeedbackTemplateProps & {
  repertoire: KataRepertoireItem[];
};

/**
 * Submits the form's data to the action without React's automatic form reset: a
 * server-side validation error would otherwise wipe every typed answer (the text
 * fields are uncontrolled). The posted FormData is the same as with `action=`.
 */
export function submitWithoutReset(
  e: FormEvent<HTMLFormElement>,
  dispatch: (formData: FormData) => void,
) {
  e.preventDefault();
  const formData = new FormData(e.currentTarget);
  startTransition(() => dispatch(formData));
}

export function FeedbackFormShell({
  formType,
  athleteId,
  feedbackId,
  defaultValues,
  repertoire,
  actionDefaults,
  review,
  action,
  submitLabel,
  children,
  agreements,
  header,
  templateChoice,
  after,
  recorder,
}: FeedbackFormShellProps) {
  const nl = useMessages();
  const t = nl.feedback.form;
  const [state, formAction, pending] = useActionState<
    FeedbackFormState,
    FormData
  >(action, { ok: false });
  const methods = useForm<FBValues>({ mode: "onBlur", defaultValues });
  const {
    register,
    setError,
    formState: { errors },
  } = methods;
  // Typed or pressed anything: the template switch then asks before it reloads.
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (!state.fieldErrors) return;
    for (const [key, message] of Object.entries(state.fieldErrors)) {
      setError(key, { message });
    }
  }, [state, setError]);

  const screen = header !== undefined;

  const main = (
    <>
      <HeaderFields
        register={register}
        errors={errors}
        maxMeeting={maxMeetingNumber(formType)}
        templateChoice={templateChoice}
        confirmTemplateSwitch={touched}
      />
      {recorder ? <RecorderGroup className={screen ? "lg:hidden" : undefined} /> : null}
      {review ? <ReviewPanel review={review} fieldErrors={state.fieldErrors} /> : null}
      {children(register, errors)}
    </>
  );

  const sheet = (
    <>
      {agreements?.(register, errors)}
      <ActionItemsList repertoire={repertoire ?? []} defaultItems={actionDefaults ?? []} />
    </>
  );

  const dock = (
    <Dock className="md:mt-auto">
      <ErrorLine alert className="md:basis-full">
        {state.message}
      </ErrorLine>
      <TextLink
        href={
          feedbackId
            ? `/athletes/${athleteId}/feedback/${feedbackId}`
            : `/athletes/${athleteId}?tab=feedback`
        }
        className="max-md:self-center md:mr-auto"
      >
        {nl.common.cancel}
      </TextLink>
      <PrimaryButton disabled={pending}>
        {pending ? nl.common.loading : submitLabel}
      </PrimaryButton>
    </Dock>
  );

  const panel = (
    <SidePanel
      label={t.agreements}
      title={t.agreements}
      meta={t.agreementsHint}
      // With the recorder card above it, the sheet is the rest of the sticky column.
      className={recorder ? "lg:static lg:m-0 lg:h-auto lg:min-h-0 lg:w-auto lg:flex-1 xl:w-auto" : undefined}
    >
      {sheet}
      {dock}
    </SidePanel>
  );

  const body = screen ? (
    <Screen>
      <ScreenMain>
        {header}
        {main}
        {after}
      </ScreenMain>
      {recorder ? (
        <div className="contents lg:sticky lg:top-4 lg:my-4 lg:mr-4 lg:flex lg:h-[calc(100dvh-2rem)] lg:w-[340px] lg:flex-none lg:flex-col lg:gap-4 xl:w-[360px]">
          <RecorderCard className="max-lg:hidden" />
          {panel}
        </div>
      ) : (
        panel
      )}
    </Screen>
  ) : (
    <>
      {main}
      <Group heading={t.agreements}>
        <Surface className="flex flex-col gap-5">{sheet}</Surface>
      </Group>
      {dock}
      {after}
    </>
  );

  return (
    <FormProvider {...methods}>
      <form
        onSubmit={(e) => submitWithoutReset(e, formAction)}
        onInput={() => setTouched(true)}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest('button[type="button"]')) setTouched(true);
        }}
        noValidate
        className={screen ? "contents" : "flex flex-col gap-3.5 md:gap-6"}
      >
        <input type="hidden" name="formType" value={formType} />
        <input type="hidden" name="athleteId" value={athleteId} />
        {feedbackId ? <input type="hidden" name="id" value={feedbackId} /> : null}

        {recorder ? (
          <RecorderProvider athleteId={athleteId} feedbackId={feedbackId} initial={recorder.initial}>
            {body}
          </RecorderProvider>
        ) : (
          body
        )}
      </form>
    </FormProvider>
  );
}
