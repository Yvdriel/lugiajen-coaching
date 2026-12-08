"use client";

import { useState } from "react";
import { TextButton } from "@/components/ui/actions";
import { FOCUS } from "@/components/ui/focus";
import { groupClass } from "@/components/ui/grouped-list";
import { useMessages } from "@/i18n/client";
import { cn } from "@/lib/utils";

// Pure presentational reel player (convention 3): props only, no actions, no
// getSession. The signed iframe URL is minted server-side and handed in, so the
// same component plays the reel on the coach page and the public portal.
export type ReelPlayerClip = {
  clipId: string;
  caption: string | null;
  label: string | null;
  kataName: string | null;
  // Signed Stream player URL when the clip is ready; null while it's processing.
  iframeUrl: string | null;
};

function clipTitle(c: ReelPlayerClip, fallback: string): string {
  return c.caption || c.label || c.kataName || fallback;
}

/** The reel in a white card: the current video, its title, previous and next, and the clip list. */
export function ReelPlayer({ clips }: { clips: ReelPlayerClip[] }) {
  const r = useMessages().feedback.reel;
  const [active, setActive] = useState(0);

  if (clips.length === 0) return null;
  const i = Math.min(active, clips.length - 1);
  const current = clips[i];
  const title = clipTitle(current, r.title);

  return (
    <div className="flex flex-col gap-3 rounded-[14px] bg-card p-2 md:p-3">
      <div className="aspect-video w-full overflow-hidden rounded-[10px] bg-primary md:rounded-xl">
        {current.iframeUrl ? (
          <iframe
            src={current.iframeUrl}
            title={title}
            className="h-full w-full"
            allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture;"
            allowFullScreen
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-ground p-6 text-center text-muted-foreground">
            {r.processing}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-2 md:px-1">
        <div className="flex min-w-0 flex-col">
          <span className="text-[17px] leading-[22px] font-semibold break-words md:text-[15px] md:leading-5">
            {title}
          </span>
          {current.kataName ? (
            <span className="text-[13px] leading-[18px] text-muted-foreground">
              {current.kataName}
            </span>
          ) : null}
        </div>
        {clips.length > 1 ? (
          <div className="flex flex-none items-center gap-4">
            <TextButton disabled={i === 0} onClick={() => setActive(i - 1)}>
              {r.prev}
            </TextButton>
            <span className="text-[13px] leading-[18px] text-muted-foreground tabular-nums">
              {i + 1} / {clips.length}
            </span>
            <TextButton disabled={i === clips.length - 1} onClick={() => setActive(i + 1)}>
              {r.next}
            </TextButton>
          </div>
        ) : null}
      </div>

      {clips.length > 1 ? (
        <ol className={groupClass("ground", "divide-y divide-hairline")}>
          {clips.map((c, idx) => {
            const on = idx === i;
            return (
              <li key={c.clipId}>
                <button
                  type="button"
                  aria-current={on ? "true" : undefined}
                  onClick={() => setActive(idx)}
                  className={cn(
                    "flex min-h-[52px] w-full items-center gap-3 px-3 py-2 text-left md:min-h-11",
                    FOCUS,
                    "focus-visible:-outline-offset-2",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-6 flex-none items-center justify-center rounded-full text-[13px] font-semibold tabular-nums",
                      on ? "bg-primary text-primary-foreground" : "bg-card",
                    )}
                  >
                    {idx + 1}
                  </span>
                  <span
                    className={cn(
                      "min-w-0 flex-1 truncate text-[17px] leading-[22px] md:text-[15px] md:leading-5",
                      on && "font-semibold",
                    )}
                  >
                    {clipTitle(c, `${r.clip} ${idx + 1}`)}
                  </span>
                  {c.iframeUrl ? null : (
                    <span className="flex-none text-[13px] leading-[18px] text-muted-foreground">
                      {r.processingShort}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      ) : null}
    </div>
  );
}
