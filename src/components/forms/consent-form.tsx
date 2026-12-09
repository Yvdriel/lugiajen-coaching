"use client";

import { useActionState, useEffect, useState } from "react";
import { PortalStatus } from "@/components/display/portal-parts";
import { PrimaryButton } from "@/components/ui/actions";
import { FOCUS } from "@/components/ui/focus";
import {
  ErrorLine,
  FieldInput,
  Fields,
  LongTextRow,
} from "@/components/ui/form-rows";
import { Dock } from "@/components/ui/side-sheet";
import type { ConsentFormState } from "@/features/athletes/consent-actions";
import { useMessages } from "@/i18n/client";
import { cn } from "@/lib/utils";

const COUNTDOWN_SECONDS = 10;

/**
 * Parent consent form: full name + an explicit "I consent" checkbox. Ticking the
 * box reveals the submit button behind a 10-second countdown (a deliberate pause so
 * the parent reads the explanation) with a visual progress bar. Consent is only
 * recorded server-side on submit.
 */
export function ConsentForm({
  action,
}: {
  action: (
    prev: ConsentFormState,
    formData: FormData,
  ) => Promise<ConsentFormState>;
}) {
  const c = useMessages().consent.page;
  const [state, formAction, pending] = useActionState<
    ConsentFormState,
    FormData
  >(action, { ok: false });
  const [agreed, setAgreed] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(COUNTDOWN_SECONDS);

  // Reset the clock in the change handler (not the effect) so we never setState
  // synchronously inside the effect body.
  function toggleAgree(checked: boolean) {
    setAgreed(checked);
    setSecondsLeft(COUNTDOWN_SECONDS);
  }

  // While agreed, tick down once per second; state is only set in the callback.
  useEffect(() => {
    if (!agreed) return;
    const id = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(id);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [agreed]);

  if (state.ok) {
    return <PortalStatus title={c.submitted}>{c.submittedHint}</PortalStatus>;
  }

  const progress = ((COUNTDOWN_SECONDS - secondsLeft) / COUNTDOWN_SECONDS) * 100;
  const locked = secondsLeft > 0;
  const nameError = state.fieldErrors?.fullName;

  return (
    <form action={formAction} className="flex flex-col gap-3.5 md:gap-6" noValidate>
      <Fields>
        <LongTextRow
          label={c.fullNameLabel}
          htmlFor="fullName"
          error={nameError}
          errorId="fullName-error"
        >
          <FieldInput
            id="fullName"
            name="fullName"
            placeholder={c.fullNamePlaceholder}
            autoComplete="name"
            aria-invalid={nameError ? true : undefined}
            aria-describedby={nameError ? "fullName-error" : undefined}
          />
        </LongTextRow>
        <label className="flex min-h-[52px] cursor-pointer items-start gap-3 px-4 py-3.5">
          <input
            type="checkbox"
            className={cn("mt-px size-[22px] flex-none accent-primary md:mt-0 md:size-5", FOCUS)}
            checked={agreed}
            onChange={(e) => toggleAgree(e.target.checked)}
          />
          <span className="text-[17px] leading-[22px] md:text-[15px] md:leading-5">{c.agree}</span>
        </label>
      </Fields>

      <ErrorLine alert className="px-4">
        {state.message}
      </ErrorLine>

      {agreed ? (
        <Dock>
          {locked ? (
            <div className="flex flex-col gap-1.5 md:mr-auto md:w-56">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-track" aria-hidden>
                <div
                  className="h-full bg-primary transition-[width] duration-1000 ease-linear"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-center text-[13px] leading-[18px] text-muted-foreground tabular-nums md:text-left">
                {c.countdown} {secondsLeft}
                {c.countdownUnit}
              </p>
            </div>
          ) : null}
          <PrimaryButton disabled={pending || locked}>{c.submit}</PrimaryButton>
        </Dock>
      ) : null}
    </form>
  );
}
