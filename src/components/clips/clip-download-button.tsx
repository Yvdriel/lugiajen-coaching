"use client";

import { useState, useTransition } from "react";
import { TextButton, textLinkClass } from "@/components/ui/actions";
import {
  type ClipDownloadState,
  requestClipDownload,
} from "@/features/clips/actions";
import { useMessages } from "@/i18n/client";

/**
 * "Download origineel" for the Kinovea loop, as one row: the original on the left
 * with a status line, the action on the right. Asks Cloudflare to generate the MP4,
 * then polls (via the same idempotent action) until it's ready and offers the
 * download link. The bytes come straight from Cloudflare, never through us.
 */
export function ClipDownloadButton({ clipId }: { clipId: string }) {
  const c = useMessages().clips;
  const [pending, startTransition] = useTransition();
  const [state, setState] = useState<ClipDownloadState | null>(null);

  function request() {
    startTransition(async () => {
      setState(await requestClipDownload(clipId));
    });
  }

  const ready = state?.ok && state.status === "ready" && state.url;
  const preparing = state?.ok && state.status !== "ready";
  const failed = state && !state.ok;

  return (
    <div className="flex min-h-[60px] items-center justify-between gap-3 py-2 pr-2 pl-4 md:pr-4">
      <span className="flex min-w-0 flex-col">
        <span className="text-[17px] leading-[22px] md:text-[15px] md:leading-5">
          {c.kind.raw}
        </span>
        <span
          role="status"
          className={
            failed
              ? "text-[13px] leading-[18px] text-destructive"
              : "text-[13px] leading-[18px] text-muted-foreground"
          }
        >
          {failed
            ? state.message
            : ready
              ? c.downloadReady
              : preparing
                ? c.downloadPreparing
                : c.downloadIdle}
        </span>
      </span>

      {ready ? (
        <a href={state.url} download className={textLinkClass("flex-none px-2 md:px-0")}>
          {c.download}
        </a>
      ) : (
        <TextButton className="flex-none px-2 md:px-0" disabled={pending} onClick={request}>
          {preparing ? c.downloadRefresh : c.download}
        </TextButton>
      )}
    </div>
  );
}
