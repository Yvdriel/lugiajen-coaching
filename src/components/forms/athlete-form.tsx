"use client";

import { type ReactNode, useActionState, useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { PrimaryButton, TextLink } from "@/components/ui/actions";
import {
  ErrorLine,
  FieldInput,
  FieldRow,
  Fields,
  FieldTextarea,
  LongTextRow,
} from "@/components/ui/form-rows";
import { Group, groupClass } from "@/components/ui/grouped-list";
import { SegmentedChoice } from "@/components/ui/segmented";
import { CreateSheet, Dock } from "@/components/ui/side-sheet";
import { Stepper } from "@/components/ui/stepper";
import type { AthleteFormState } from "@/features/athletes/actions";
import { useMessages } from "@/i18n/client";
import { cn } from "@/lib/utils";

type Values = {
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: "" | "male" | "female";
  beltRank: string;
  yearsTraining: string;
  yearsCompeting: string;
  heightCm: string;
  weightKg: string;
  notes: string;
  physicalNotes: string;
  contactEmail: string;
  isActive: boolean;
};

const EMPTY: Values = {
  firstName: "",
  lastName: "",
  dateOfBirth: "",
  gender: "",
  beltRank: "",
  yearsTraining: "0",
  yearsCompeting: "",
  heightCm: "",
  weightKg: "",
  notes: "",
  physicalNotes: "",
  contactEmail: "",
  isActive: true,
};

const toNumber = (v: string) => (v === "" ? null : Number(v));
const toText = (n: number | null) => (n == null ? "" : String(n));
const fill = (tpl: string, label: string) => tpl.replace("{label}", label);

/** Text input that sits right-aligned and unfilled in its row, as the boards draw it. */
const inlineInput = "bg-transparent px-0 text-right";

export type AthleteFormProps = {
  action: (
    prev: AthleteFormState,
    formData: FormData,
  ) => Promise<AthleteFormState>;
  defaultValues?: Partial<Values>;
  athleteId?: string;
  submitLabel: string;
  /** Pre-formatted, read-only consent record line (parent-set; coach can't edit). */
  consentLine?: string;
  /** Where cancel goes on the page layout. */
  cancelHref?: string;
  /**
   * Render as the create sheet beside the athlete list (side panel from `md`,
   * bottom sheet on the phone). Without it the form is a page form with a dock.
   */
  sheet?: { open: boolean; onOpenChange: (open: boolean) => void };
};

export function AthleteForm({
  action,
  defaultValues,
  athleteId,
  submitLabel,
  consentLine,
  cancelHref,
  sheet,
}: AthleteFormProps) {
  const nl = useMessages();
  const [state, formAction, pending] = useActionState<
    AthleteFormState,
    FormData
  >(action, { ok: false });
  const {
    register,
    control,
    setError,
    formState: { errors },
  } = useForm<Values>({
    mode: "onBlur",
    defaultValues: { ...EMPTY, ...defaultValues },
  });

  useEffect(() => {
    if (!state.fieldErrors) return;
    for (const [key, message] of Object.entries(state.fieldErrors)) {
      setError(key as keyof Values, { message });
    }
  }, [state, setError]);

  const f = nl.athlete.fields;
  const p = nl.athlete.privacy;
  const t = nl.athlete.form;
  const inSheet = sheet != null;
  const formId = athleteId ? "edit-athlete" : "new-athlete";
  // Ground boxes inside the white sheet, white groups on the ground of a page.
  const box = inSheet ? "ground" : "surface";
  const onBox = inSheet ? "surface" : "ground";
  const headingAs = inSheet ? "h3" : "h2";
  // The sheet's ground boxes use the compact 44px rows of the board from `md`.
  const textRowClass = inSheet ? "md:min-h-11 md:px-3 md:py-0" : undefined;
  const controlRowClass = inSheet ? "md:min-h-11 md:py-1 md:pr-1 md:pl-3" : undefined;

  const invalid = (key: keyof Values) =>
    errors[key]
      ? { "aria-invalid": true as const, "aria-describedby": `athlete-${key}-error` }
      : {};

  const textRow = (
    key: "firstName" | "lastName" | "beltRank",
    label: string,
    placeholder: string,
  ) => (
    <FieldRow
      label={label}
      htmlFor={`athlete-${key}`}
      className={textRowClass}
      error={errors[key]?.message}
      errorId={`athlete-${key}-error`}
    >
      <FieldInput
        id={`athlete-${key}`}
        autoComplete="off"
        placeholder={placeholder}
        className={inlineInput}
        {...invalid(key)}
        {...register(key)}
      />
    </FieldRow>
  );

  const stepperRow = (
    key: "yearsTraining" | "yearsCompeting" | "heightCm" | "weightKg",
    label: string,
    opts: {
      min: number;
      max: number;
      start?: number;
      clearable?: boolean;
      emptyLabel?: string;
      unit?: string;
    },
  ) => {
    const unit = opts.unit;
    return (
    <FieldRow
      label={label}
      labelId={`athlete-${key}-label`}
      control="auto"
      className={controlRowClass}
      error={errors[key]?.message}
      errorId={`athlete-${key}-error`}
    >
      <Controller
        name={key}
        control={control}
        render={({ field }) => (
          <Stepper
            name={key}
            labelledBy={`athlete-${key}-label`}
            value={toNumber(field.value)}
            onChange={(n) => field.onChange(toText(n))}
            min={opts.min}
            max={opts.max}
            start={opts.start}
            clearable={opts.clearable}
            emptyLabel={opts.emptyLabel}
            emphasis={field.value !== ""}
            format={unit ? (n) => unit.replace("{n}", String(n)) : undefined}
            decrementLabel={fill(t.less, label)}
            incrementLabel={fill(t.more, label)}
            tone={onBox}
          />
        )}
      />
    </FieldRow>
    );
  };

  const longText = (key: "notes" | "physicalNotes", label: string, placeholder: string) => {
    const row = (
      <LongTextRow
        label={label}
        htmlFor={`athlete-${key}`}
        className={inSheet ? "px-0 py-0" : undefined}
      >
        <FieldTextarea
          id={`athlete-${key}`}
          rows={3}
          placeholder={placeholder}
          tone="ground"
          {...register(key)}
        />
      </LongTextRow>
    );
    return inSheet ? row : <Fields>{row}</Fields>;
  };

  const body = (
    <form
      id={formId}
      action={formAction}
      noValidate
      className={cn("flex flex-col", inSheet ? "gap-5" : "gap-3.5 md:gap-6")}
    >
      {athleteId ? <input type="hidden" name="id" value={athleteId} /> : null}

      {inSheet ? <p className="text-muted-foreground">{t.categoryHint}</p> : null}

      <Group heading={t.person} as={headingAs} flush={inSheet}>
        <Fields tone={box}>
          {textRow("firstName", f.firstName, t.required)}
          {textRow("lastName", f.lastName, t.required)}
          <FieldRow
            label={f.dateOfBirth}
            htmlFor="athlete-dateOfBirth"
            control="auto"
            className={controlRowClass}
            error={errors.dateOfBirth?.message}
            errorId="athlete-dateOfBirth-error"
          >
            <FieldInput
              id="athlete-dateOfBirth"
              type="date"
              tone={onBox}
              className="w-auto tabular-nums md:h-9"
              {...invalid("dateOfBirth")}
              {...register("dateOfBirth")}
            />
          </FieldRow>
          <FieldRow
            label={f.gender}
            labelId="athlete-gender-label"
            control="auto"
            className={controlRowClass}
            error={errors.gender?.message}
            errorId="athlete-gender-error"
          >
            <Controller
              name="gender"
              control={control}
              render={({ field }) => (
                <SegmentedChoice<"male" | "female">
                  name="gender"
                  labelledBy="athlete-gender-label"
                  fill={false}
                  value={field.value === "" ? null : field.value}
                  onChange={field.onChange}
                  options={[
                    { value: "male", label: nl.athlete.gender.male },
                    { value: "female", label: nl.athlete.gender.female },
                  ]}
                />
              )}
            />
          </FieldRow>
        </Fields>
      </Group>

      <Group heading={t.karate} as={headingAs} flush={inSheet}>
        <Fields tone={box}>
          {textRow("beltRank", f.beltRank, t.beltPlaceholder)}
          {stepperRow("yearsTraining", f.yearsTraining, { min: 0, max: 99 })}
          {stepperRow("yearsCompeting", f.yearsCompeting, {
            min: 0,
            max: 99,
            start: 1,
            clearable: true,
            emptyLabel: t.none,
          })}
        </Fields>
      </Group>

      <Group heading={t.physical} as={headingAs} flush={inSheet}>
        <Fields tone={box}>
          {stepperRow("heightCm", nl.athlete.overview.height, {
            min: 1,
            max: 300,
            start: 150,
            clearable: true,
            emptyLabel: t.unknown,
            unit: t.cm,
          })}
          {stepperRow("weightKg", nl.athlete.overview.weight, {
            min: 1,
            max: 300,
            start: 40,
            clearable: true,
            emptyLabel: t.unknown,
            unit: t.kg,
          })}
        </Fields>
      </Group>

      {longText("notes", f.notes, t.optional)}
      {longText("physicalNotes", f.physicalNotes, t.physicalPlaceholder)}

      <Group heading={p.section} as={headingAs} flush={inSheet}>
        <Fields tone={box}>
          <FieldRow
            label={p.contactEmail}
            htmlFor="athlete-contactEmail"
            className={textRowClass}
            error={errors.contactEmail?.message}
            errorId="athlete-contactEmail-error"
          >
            <FieldInput
              id="athlete-contactEmail"
              type="email"
              autoComplete="off"
              placeholder={t.optional}
              className={inlineInput}
              {...invalid("contactEmail")}
              {...register("contactEmail")}
            />
          </FieldRow>
        </Fields>
        {/* Consent is parent-set (AVG): shown read-only, never editable here. */}
        <p className={cn("pt-1.5 text-[13px] leading-[18px] text-muted-foreground", !inSheet && "px-4")}>
          {p.contactEmailHint} {consentLine ?? p.consentNotGiven}
        </p>
      </Group>

      <ActiveToggle tone={box} label={f.isActive}>
        <input type="checkbox" className="peer sr-only" {...register("isActive")} />
      </ActiveToggle>

      <ErrorLine alert>{state.message}</ErrorLine>
    </form>
  );

  if (sheet) {
    return (
      <CreateSheet
        label={nl.athlete.new}
        title={nl.athlete.new}
        formId={formId}
        submitLabel={pending ? nl.common.loading : submitLabel}
        cancelLabel={nl.common.cancel}
        pending={pending}
        open={sheet.open}
        onOpenChange={sheet.onOpenChange}
      >
        {body}
      </CreateSheet>
    );
  }

  return (
    <div className="flex flex-col gap-3.5 md:gap-6">
      {body}
      <Dock>
        <TextLink
          href={cancelHref ?? (athleteId ? `/athletes/${athleteId}` : "/athletes")}
          className="max-md:self-center md:mr-auto"
        >
          {nl.common.cancel}
        </TextLink>
        <PrimaryButton form={formId} disabled={pending}>
          {pending ? nl.common.loading : submitLabel}
        </PrimaryButton>
      </Dock>
    </div>
  );
}

/** "Actief" as a round check in its own box; the checkbox inside keeps the form field. */
function ActiveToggle({
  tone,
  label,
  children,
}: {
  tone: "surface" | "ground";
  label: string;
  children: ReactNode;
}) {
  return (
    <label
      className={groupClass(
        tone,
        cn(
          "min-h-[52px] cursor-pointer flex-row items-center gap-2.5 overflow-visible px-4 text-[17px] leading-[22px] md:min-h-11 md:text-[15px] md:leading-5",
          "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-foreground",
        ),
      )}
    >
      {children}
      <span
        aria-hidden
        className="flex size-[22px] flex-none items-center justify-center rounded-full text-primary-foreground ring-2 ring-chevron ring-inset peer-checked:bg-primary peer-checked:ring-primary [&>svg]:invisible peer-checked:[&>svg]:visible"
      >
        <svg width="12" height="12" viewBox="0 0 20 20">
          <path
            d="M4 10.5l4 4 8-9"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      {label}
    </label>
  );
}
