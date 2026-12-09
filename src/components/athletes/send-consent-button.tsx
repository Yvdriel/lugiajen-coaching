"use client";

import { useActionState, useEffect, useRef } from "react";
import { PrimaryButton, TextButton } from "@/components/ui/actions";
import { ErrorLine, FieldInput, StatusLine } from "@/components/ui/form-rows";
import {
  type AthleteFormState,
  sendConsentEmail,
} from "@/features/athletes/actions";
import { useMessages } from "@/i18n/client";
import { cn } from "@/lib/utils";

/**
 * Coach affordance: request parental consent by email. With a contact email on
 * file it submits directly; without one it opens a native `<dialog>` to capture the
 * parent's email first. The coach never sets consent: this only sends the link.
 */
export function SendConsentButton({
  athleteId,
  hasEmail,
  resend = false,
  className,
}: {
  athleteId: string;
  hasEmail: boolean;
  resend?: boolean;
  className?: string;
}) {
  const nl = useMessages();
  const p = nl.athlete.privacy;
  const [state, formAction, pending] = useActionState<
    AthleteFormState,
    FormData
  >(sendConsentEmail, { ok: false });
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (state.ok) dialogRef.current?.close();
  }, [state.ok]);

  const label = resend ? p.consentResend : p.sendConsentEmail;
  const message = state.message ? (
    state.ok ? (
      <StatusLine>{state.message}</StatusLine>
    ) : (
      <ErrorLine alert>{state.message}</ErrorLine>
    )
  ) : null;

  if (hasEmail) {
    return (
      <div className={cn("flex flex-col gap-1", className)}>
        <form action={formAction}>
          <input type="hidden" name="athleteId" value={athleteId} />
          <TextButton type="submit" disabled={pending}>
            {label}
          </TextButton>
        </form>
        {message}
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <TextButton onClick={() => dialogRef.current?.showModal()} className="self-start">
        {label}
      </TextButton>
      {message}
      <dialog
        ref={dialogRef}
        aria-labelledby="consent-dialog-title"
        className="fixed inset-0 m-auto h-fit w-[22rem] max-w-[calc(100vw-2rem)] rounded-3xl border-0 bg-card p-0 text-[15px] leading-5 text-foreground backdrop:bg-foreground/40"
      >
        <form action={formAction} className="flex flex-col gap-4 px-5 py-6">
          <input type="hidden" name="athleteId" value={athleteId} />
          <div className="flex flex-col gap-1">
            <h2
              id="consent-dialog-title"
              className="text-[22px] leading-7 font-bold tracking-[-0.01em]"
            >
              {p.consentDialogTitle}
            </h2>
            <p className="text-muted-foreground">{p.consentDialogHint}</p>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="consent-email" className="font-semibold">
              {p.consentEmailLabel}
            </label>
            <FieldInput
              id="consent-email"
              name="email"
              type="email"
              required
              aria-invalid={state.fieldErrors?.email ? true : undefined}
              aria-describedby={state.fieldErrors?.email ? "consent-email-error" : undefined}
            />
            <ErrorLine id="consent-email-error">{state.fieldErrors?.email}</ErrorLine>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-3">
            <TextButton onClick={() => dialogRef.current?.close()} className="mr-auto">
              {nl.common.cancel}
            </TextButton>
            <PrimaryButton size="pill" disabled={pending}>
              {p.consentSend}
            </PrimaryButton>
          </div>
        </form>
      </dialog>
    </div>
  );
}
