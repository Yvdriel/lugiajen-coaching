"use client";

import { useActionState, useState } from "react";
import {
  DestructiveButton,
  PillButton,
  PrimaryButton,
  TextButton,
} from "@/components/ui/actions";
import {
  deleteFeedbackDraft,
  type FeedbackFormState,
  sendPrepareEmail,
} from "@/features/feedback/actions";
import { useMessages } from "@/i18n/client";
import { cn } from "@/lib/utils";

type Variant = "primary" | "pill" | "text";

/**
 * Copy the public prepare link (athlete fills their part). `variant`: the white pill
 * (default), an underlined text button, or the screen's black button.
 */
export function PrepareLinkButton({
  token,
  variant = "pill",
  className,
}: {
  token: string;
  variant?: Variant;
  className?: string;
}) {
  const f = useMessages().feedback;
  const [copied, setCopied] = useState(false);

  async function copy() {
    const url = `${window.location.origin}/feedback/prepare/${token}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt(f.sharePrepareLink, url);
    }
  }

  const label = copied ? f.prepareLinkCopied : f.sharePrepareLink;
  const live = <span aria-live="polite">{label}</span>;
  if (variant === "primary") {
    return (
      <PrimaryButton type="button" onClick={copy} className={className}>
        {live}
      </PrimaryButton>
    );
  }
  if (variant === "text") {
    return (
      <TextButton onClick={copy} className={className}>
        {live}
      </TextButton>
    );
  }
  return (
    <PillButton onClick={copy} className={className}>
      {live}
    </PillButton>
  );
}

/**
 * Email the prepare link to the athlete's contact (send + resend). When `disabledReason`
 * is set (no contact email / consent missing), shows that note instead of the button.
 * The form lays out as its children (`display: contents`), so inside a `Dock` the
 * result line and the button take their places in the dock's row.
 */
export function SendPrepareLinkButton({
  athleteId,
  feedbackId,
  alreadySent,
  disabledReason,
  variant = "pill",
  className,
}: {
  athleteId: string;
  feedbackId: string;
  alreadySent: boolean;
  disabledReason?: string;
  variant?: Variant;
  className?: string;
}) {
  const nl = useMessages();
  const [state, formAction, pending] = useActionState<
    FeedbackFormState,
    FormData
  >(sendPrepareEmail, { ok: false });

  if (disabledReason) {
    return (
      <p className={cn("text-muted-foreground max-md:text-center", className)}>
        {disabledReason}
      </p>
    );
  }

  const label = pending
    ? nl.common.loading
    : alreadySent
      ? nl.feedback.resendLink
      : nl.feedback.sendLink;

  return (
    <form action={formAction} className="contents">
      <input type="hidden" name="athleteId" value={athleteId} />
      <input type="hidden" name="id" value={feedbackId} />
      {state.message ? (
        <p
          role="status"
          className={cn(
            "text-[15px] leading-5 max-md:text-center",
            state.ok ? "text-muted-foreground" : "text-destructive",
          )}
        >
          {state.message}
        </p>
      ) : null}
      {variant === "primary" ? (
        <PrimaryButton disabled={pending} className={className}>
          {label}
        </PrimaryButton>
      ) : variant === "text" ? (
        <TextButton type="submit" disabled={pending} className={className}>
          {label}
        </TextButton>
      ) : (
        <PillButton type="submit" disabled={pending} className={className}>
          {label}
        </PillButton>
      )}
    </form>
  );
}

/** Delete an abandoned draft (confirm first; the action refuses completed forms). */
export function DeleteDraftButton({
  athleteId,
  feedbackId,
  className,
}: {
  athleteId: string;
  feedbackId: string;
  className?: string;
}) {
  const f = useMessages().feedback;
  const [, formAction, pending] = useActionState<FeedbackFormState, FormData>(
    deleteFeedbackDraft,
    { ok: false },
  );
  return (
    <form
      action={formAction}
      className={className}
      onSubmit={(e) => {
        if (!window.confirm(f.confirmDeleteDraft)) e.preventDefault();
      }}
    >
      <input type="hidden" name="athleteId" value={athleteId} />
      <input type="hidden" name="id" value={feedbackId} />
      <DestructiveButton type="submit" disabled={pending}>
        {f.deleteDraft}
      </DestructiveButton>
    </form>
  );
}
