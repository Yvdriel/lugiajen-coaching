"use client";

import type { Route } from "next";
import { useActionState, useRef } from "react";
import { ErrorLine } from "@/components/ui/form-rows";
import { Group, List, Row } from "@/components/ui/grouped-list";
import {
  createFeedbackDraft,
  type FeedbackFormState,
} from "@/features/feedback/actions";
import type { FormType } from "@/features/feedback/form-type";
import { useMessages } from "@/i18n/client";

/**
 * The "Laat de atleet zich voorbereiden?" step as two rows. "Ja" creates an
 * athlete-prepare draft (server action redirects to the detail page where the
 * copy-link lives); "Nee" goes to the in-person form.
 */
export function PrepareChoice({
  athleteId,
  formType,
  inPersonHref,
}: {
  athleteId: string;
  formType: FormType;
  inPersonHref: Route;
}) {
  const nl = useMessages();
  const f = nl.feedback;
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState<
    FeedbackFormState,
    FormData
  >(createFeedbackDraft, { ok: false });

  return (
    <Group heading={f.letPrepare}>
      <List>
        <Row
          label={f.prepareYes}
          secondary={f.letPrepareHint}
          value={pending ? nl.common.loading : undefined}
          valueTone="muted"
          onClick={() => {
            if (!pending) formRef.current?.requestSubmit();
          }}
        />
        <Row label={f.prepareNo} href={inPersonHref} />
      </List>
      <form ref={formRef} action={formAction} hidden>
        <input type="hidden" name="athleteId" value={athleteId} />
        <input type="hidden" name="formType" value={formType} />
      </form>
      <ErrorLine alert className="px-4 pt-2">
        {state.message}
      </ErrorLine>
    </Group>
  );
}
