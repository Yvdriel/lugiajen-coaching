"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useId, useRef, useState } from "react";
import * as tus from "tus-js-client";
import { PillButton, PlusIcon, PrimaryButton, TextButton } from "@/components/ui/actions";
import { FOCUS } from "@/components/ui/focus";
import {
  ErrorLine,
  FieldInput,
  FieldRow,
  Fields,
  FieldSelect,
  LongTextRow,
  StatusLine,
} from "@/components/ui/form-rows";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { SheetBar } from "@/components/ui/side-sheet";
import { useIsDesktop } from "@/components/ui/use-desktop";
import { createClipUpload, markClipUploaded } from "@/features/clips/actions";
import { useMessages } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { addRowClass } from "./clip-marks";

type KataOption = { id: string; name: string };

// Cloudflare tus requires a chunk size that's a multiple of 256 KiB; 50 MB keeps
// uploads resumable on flaky dojo wifi.
const CHUNK_SIZE = 50 * 1024 * 1024;

const PHONE_SHEET = "h-[92dvh] max-h-[92dvh] overflow-hidden px-4 text-[15px] leading-5";
const DESKTOP_SHEET = cn(
  "inset-x-auto top-4 right-4 bottom-4 mx-0 max-h-none w-[360px] max-w-[calc(100vw-2rem)] gap-5 rounded-3xl px-5 pt-6 pb-6 text-[15px] leading-5",
  "data-starting-style:translate-x-[calc(100%+1rem)] data-starting-style:translate-y-0",
  "data-ending-style:translate-x-[calc(100%+1rem)] data-ending-style:translate-y-0",
  "[&>span:first-child]:hidden",
);

export function ClipUploadDialog({
  athleteId,
  kataOptions,
  derivedFromClipId,
  defaultKataId,
  variant = "pill",
}: {
  athleteId: string;
  kataOptions: KataOption[];
  // When set, this is a Kinovea round-trip upload: the new clip is an
  // analysis/comparison derived from `derivedFromClipId`, kata pre-filled.
  derivedFromClipId?: string;
  defaultKataId?: string;
  /** The opener: a white header pill, the muted last row of a list (renders an `li`), or a text button. */
  variant?: "pill" | "row" | "text";
}) {
  const nl = useMessages();
  const c = nl.clips;
  const isDerived = Boolean(derivedFromClipId);
  const router = useRouter();
  const desktop = useIsDesktop();
  const id = useId();
  const formId = `${id}-form`;
  const formRef = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const uploading = progress !== null;
  const title = isDerived ? c.analysisUploadTitle : c.uploadTitle;
  const submitLabel = isDerived ? c.uploadAnalysis : c.upload;

  function onOpenChange(next: boolean) {
    // A running upload keeps the sheet open, as the disabled cancel did before.
    if (!next && uploading) return;
    setOpen(next);
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const file = fd.get("video");
    if (!(file instanceof File) || file.size === 0) {
      setError(c.uploadFailed);
      return;
    }

    setProgress(0);
    const created = await createClipUpload({
      athleteId,
      kataId: (fd.get("kataId") as string) || undefined,
      recordedAt: (fd.get("recordedAt") as string) || undefined,
      label: (fd.get("label") as string) || undefined,
      kind: isDerived
        ? (((fd.get("kind") as string) || "analysis") as
            | "analysis"
            | "comparison")
        : undefined,
      derivedFromClipId,
    });
    if (!created.ok || !created.clipId) {
      setProgress(null);
      setError(created.message ?? c.uploadFailed);
      return;
    }
    const clipId = created.clipId;

    const upload = new tus.Upload(file, {
      endpoint: "/api/clips/tus",
      chunkSize: CHUNK_SIZE,
      removeFingerprintOnSuccess: true,
      metadata: {
        name: file.name,
        clipid: clipId,
        requiresignedurls: "",
        maxDurationSeconds: "300",
      },
      onError: () => {
        setProgress(null);
        setError(c.uploadFailed);
      },
      onProgress: (sent, total) => {
        setProgress(total ? Math.round((sent / total) * 100) : 0);
      },
      onSuccess: async () => {
        await markClipUploaded(clipId);
        setProgress(null);
        formRef.current?.reset();
        setOpen(false);
        router.refresh();
      },
    });
    upload.start();
  }

  const opener =
    variant === "row" ? (
      <button type="button" onClick={() => setOpen(true)} className={cn(addRowClass, FOCUS, "focus-visible:-outline-offset-2")}>
        <PlusIcon />
        {submitLabel}
      </button>
    ) : variant === "text" ? (
      <TextButton onClick={() => setOpen(true)}>{submitLabel}</TextButton>
    ) : (
      <PillButton onClick={() => setOpen(true)}>
        <PlusIcon />
        {submitLabel}
      </PillButton>
    );

  const sheet = (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className={desktop ? DESKTOP_SHEET : PHONE_SHEET}>
        {desktop ? (
          <div className="flex flex-none flex-col">
            <p className="text-muted-foreground">{c.title}</p>
            <SheetTitle className="text-[22px] leading-7 font-bold tracking-[-0.01em]">
              {title}
            </SheetTitle>
          </div>
        ) : (
          <SheetBar
            cancelLabel={nl.common.cancel}
            title={title}
            submit={{ label: submitLabel, form: formId, disabled: uploading }}
          />
        )}

        <div
          className={cn(
            "flex min-h-0 flex-1 flex-col gap-4",
            !desktop && "-mx-4 overflow-y-auto px-4 pt-1 pb-1",
          )}
        >
          <form
            id={formId}
            ref={formRef}
            onSubmit={onSubmit}
            aria-label={title}
            className="flex flex-col gap-4"
          >
            <Fields tone="ground">
              <LongTextRow label={c.file} htmlFor={`${id}-file`}>
                <FieldInput
                  id={`${id}-file`}
                  name="video"
                  type="file"
                  accept="video/*"
                  required
                  disabled={uploading}
                  tone="surface"
                  className="h-auto py-2.5 file:mr-3 file:border-0 file:bg-transparent file:p-0 file:font-semibold file:text-foreground file:underline"
                />
              </LongTextRow>

              {isDerived ? (
                <FieldRow label={c.kindField} htmlFor={`${id}-kind`}>
                  <FieldSelect
                    id={`${id}-kind`}
                    name="kind"
                    defaultValue="analysis"
                    disabled={uploading}
                    tone="surface"
                  >
                    <option value="analysis">{c.kind.analysis}</option>
                    <option value="comparison">{c.kind.comparison}</option>
                  </FieldSelect>
                </FieldRow>
              ) : null}

              <FieldRow label={c.kata} htmlFor={`${id}-kata`}>
                <FieldSelect
                  id={`${id}-kata`}
                  name="kataId"
                  defaultValue={defaultKataId ?? ""}
                  disabled={uploading}
                  tone="surface"
                >
                  <option value="">{c.kataNone}</option>
                  {kataOptions.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.name}
                    </option>
                  ))}
                </FieldSelect>
              </FieldRow>

              <FieldRow label={c.label} htmlFor={`${id}-label`}>
                <FieldInput
                  id={`${id}-label`}
                  name="label"
                  type="text"
                  placeholder={c.labelPlaceholder}
                  disabled={uploading}
                  tone="surface"
                />
              </FieldRow>

              <FieldRow label={c.recordedAt} htmlFor={`${id}-recorded`}>
                <FieldInput
                  id={`${id}-recorded`}
                  name="recordedAt"
                  type="date"
                  disabled={uploading}
                  tone="surface"
                />
              </FieldRow>
            </Fields>

            {uploading ? (
              <div className="flex flex-col gap-1.5">
                <div
                  role="progressbar"
                  aria-label={c.progressLabel}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={progress}
                  className="h-1.5 w-full overflow-hidden rounded-full bg-track"
                >
                  <div
                    className="h-full rounded-full bg-primary transition-[width] motion-reduce:transition-none"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <StatusLine>
                  {c.uploading} {progress}%
                </StatusLine>
              </div>
            ) : null}

            <ErrorLine alert>{error}</ErrorLine>
          </form>
        </div>

        {desktop ? (
          <div className="mt-auto flex flex-none items-center justify-end gap-4">
            <TextButton className="mr-auto" disabled={uploading} onClick={() => setOpen(false)}>
              {nl.common.cancel}
            </TextButton>
            <PrimaryButton form={formId} size="pill" disabled={uploading}>
              {submitLabel}
            </PrimaryButton>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );

  if (variant === "row") {
    return (
      <li>
        {opener}
        {sheet}
      </li>
    );
  }
  return (
    <>
      {opener}
      {sheet}
    </>
  );
}
