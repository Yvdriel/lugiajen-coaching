"use client";

import { type ReactNode, useActionState, useEffect, useMemo, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { pairScreenClass } from "@/components/display/portal-parts";
import { PrimaryButton } from "@/components/ui/actions";
import { ErrorLine } from "@/components/ui/form-rows";
import { List, Row } from "@/components/ui/grouped-list";
import { Mark } from "@/components/ui/marks";
import { SidePanel } from "@/components/ui/panel";
import { Screen, ScreenMain } from "@/components/ui/screen";
import { Dock, DockNote } from "@/components/ui/side-sheet";
import type { FeedbackFormState } from "@/features/feedback/actions";
import type { FormType } from "@/features/feedback/form-type";
import {
  type CompetitionPrepItem,
  crRatingField,
  prepActionReasonField,
  prepGoalReasonField,
} from "@/features/feedback/schema";
import { useMessages } from "@/i18n/client";
import { CompetitionReflectionFields } from "./competition-reflection-fields";
import {
  AthleteReviewPanel,
  type FBValues,
  type FeedbackReview,
  fillText,
  FormSectionTitle,
  type KataRepertoireItem,
  SideAFields,
  submitWithoutReset,
} from "./feedback-fields";
import { type PrepProgressSection, prepProgress } from "./prep-progress";

/**
 * The athlete's public prepare form: a self-disposition review of the previous
 * meeting's open items, then Side A + kata self-ratings and the competition
 * reflections. No header/coach fields. Its own RHF + useActionState wiring. The
 * action is bound to the prepare token by the page. `header` is the top of the main
 * column; the side sheet (desktop) and the dock (phone) carry the live count and
 * the one-time Versturen.
 */
export function AthletePrepForm({
  formType,
  repertoire,
  review,
  competitions = [],
  defaultValues,
  action,
  header,
}: {
  formType: FormType;
  repertoire: KataRepertoireItem[];
  review: FeedbackReview;
  competitions?: CompetitionPrepItem[];
  defaultValues: FBValues;
  action: (
    prev: FeedbackFormState,
    formData: FormData,
  ) => Promise<FeedbackFormState>;
  header?: ReactNode;
}) {
  const nl = useMessages();
  const f = nl.feedback;
  const p = nl.prepare;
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

  useEffect(() => {
    if (!state.fieldErrors) return;
    for (const [key, message] of Object.entries(state.fieldErrors)) {
      setError(key, { message });
    }
  }, [state, setError]);

  // What the form holds now, for the live count. Starts from the defaults and is
  // re-read from the form after each input or click (score buttons commit on click).
  const [values, setValues] = useState<Record<string, string>>(() => {
    const start: Record<string, string> = { ...defaultValues };
    for (const c of competitions) {
      const r = c.reflection.overallRating;
      start[crRatingField(c.competitionId)] = r == null ? "" : String(r);
    }
    return start;
  });
  const refresh = (form: HTMLFormElement) => {
    setTimeout(() => {
      const next: Record<string, string> = {};
      new FormData(form).forEach((v, k) => {
        if (typeof v === "string") next[k] = v;
      });
      setValues(next);
    }, 0);
  };

  const sections: PrepProgressSection[] = useMemo(
    () =>
      prepProgress({ formType, review, repertoire, competitions, values }).map((s) => ({
        ...s,
        label: {
          review: f.review.title,
          sideA: f.sideA,
          kata: f.kataSelfRating,
          competitions: f.competitionSection.heading,
        }[s.key],
      })),
    [formType, review, repertoire, competitions, values, f],
  );
  const done = sections.reduce((n, s) => n + s.done, 0);
  const total = sections.reduce((n, s) => n + s.total, 0);
  const countLine = fillText(p.progress, { done, total });

  const missing = state.fieldErrors
    ? [
        ...review.goals.map((g) => [prepGoalReasonField(g.id), g.text] as const),
        ...review.actions.map((a) => [prepActionReasonField(a.id), a.text] as const),
      ].find(([key]) => state.fieldErrors?.[key])
    : undefined;
  const errorLine =
    state.message ??
    (missing
      ? fillText(p.missingReason, { item: missing[1].replace(/\.$/, "") })
      : state.fieldErrors
        ? p.checkAnswers
        : undefined);

  return (
    <FormProvider {...methods}>
      <form
        onSubmit={(e) => submitWithoutReset(e, formAction)}
        noValidate
        className="contents"
        onInput={(e) => refresh(e.currentTarget)}
        onClick={(e) => refresh(e.currentTarget)}
      >
        <input type="hidden" name="formType" value={formType} />
        <Screen className={pairScreenClass}>
          <ScreenMain className="md:pt-8">
            <div className="flex w-full max-w-[760px] flex-col gap-3.5 md:gap-8">
              {header}
              <AthleteReviewPanel review={review} fieldErrors={state.fieldErrors} />
              <SideAFields
                formType={formType}
                register={register}
                errors={errors}
                repertoire={repertoire}
                title={f.sideA}
                headingStyle="section"
              />
              {competitions.length > 0 ? (
                <section className="flex flex-col gap-2 md:gap-4">
                  <FormSectionTitle
                    title={f.competitionSection.heading}
                    description={f.competitionSection.prepareIntro}
                  />
                  <CompetitionReflectionFields competitions={competitions} register={register} />
                </section>
              ) : null}
              <p className="px-4 text-[13px] leading-[18px] text-muted-foreground md:hidden">
                {p.oneTime}
              </p>
            </div>
          </ScreenMain>

          {/* Sticky and as tall as its content: under the brand line a full-height
              panel would push Versturen below the fold before the first scroll. */}
          <SidePanel
            label={p.submit}
            phone="plain"
            className="max-md:pb-0 lg:h-auto lg:max-h-[calc(100dvh-2rem)]"
          >
            <div className="flex flex-col max-md:hidden">
              <h2 className="text-[22px] leading-7 font-bold tracking-[-0.01em]">{p.submit}</h2>
              <p role="status" className="text-muted-foreground tabular-nums">
                {countLine}
              </p>
            </div>
            {sections.length > 0 ? (
              <List tone="ground" className="max-md:hidden">
                {sections.map((s) => (
                  <Row
                    key={s.key}
                    label={s.label}
                    leading={<Mark kind={s.done === s.total ? "tick" : "dot"} />}
                    value={fillText(p.sectionCount, { done: s.done, total: s.total })}
                    valueTone="muted"
                  />
                ))}
              </List>
            ) : null}
            <p className="text-muted-foreground max-md:hidden">{p.oneTime}</p>
            <Dock className="md:mt-auto">
              <DockNote className="md:hidden">{countLine}</DockNote>
              <ErrorLine alert className="md:basis-full">
                {errorLine}
              </ErrorLine>
              <PrimaryButton disabled={pending}>
                {pending ? nl.common.loading : p.submit}
              </PrimaryButton>
            </Dock>
          </SidePanel>
        </Screen>
      </form>
    </FormProvider>
  );
}
