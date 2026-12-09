import Link from "next/link";
import { ClipUploadDialog } from "@/components/clips/clip-upload-dialog";
import { textLinkClass } from "@/components/ui/actions";
import { FOCUS } from "@/components/ui/focus";
import { Group, List, ListNote, Row } from "@/components/ui/grouped-list";
import { syncClipStatus } from "@/features/clips/actions";
import type { AthleteClipRow } from "@/lib/queries/clips";
import { formatDate } from "@/i18n/format";
import { getLocale, getMessages } from "@/i18n/server";
import { cn } from "@/lib/utils";
import { PlayTile } from "./clip-marks";

const SHORT_DATE: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" };

/**
 * One group of the athlete's videos under Kata: a row per clip and, with `upload`,
 * "Video uploaden" as the last row (the kata of the group pre-filled).
 */
export async function ClipsGroup({
  athleteId,
  clips,
  kataOptions,
  heading,
  empty,
  upload,
  defaultKataId,
}: {
  athleteId: string;
  clips: AthleteClipRow[];
  kataOptions: { id: string; name: string }[];
  heading: string;
  /** Shown as the muted row when there are no clips. */
  empty?: string;
  upload?: boolean;
  defaultKataId?: string;
}) {
  const nl = await getMessages();
  const locale = await getLocale();
  const c = nl.clips;

  return (
    <Group heading={heading}>
      <List>
        {clips.map((clip) => {
          const href = `/athletes/${athleteId}/clips/${clip.id}`;
          const title = clip.label ?? c.kind[clip.kind];
          const facts = [
            clip.kind !== "raw" && clip.label ? c.kind[clip.kind] : null,
            defaultKataId && clip.kataId === defaultKataId ? null : clip.kataName,
            formatDate(clip.recordedAt ?? clip.createdAt, locale, SHORT_DATE),
          ]
            .filter(Boolean)
            .join(", ");

          if (clip.status === "ready") {
            return (
              <Row
                key={clip.id}
                href={href}
                leading={<PlayTile />}
                label={title}
                secondary={facts}
              />
            );
          }

          // Not playable yet: the row still opens the clip, and the status refresh
          // sits beside it (a form cannot live inside the link).
          return (
            <li key={clip.id} className="flex items-center gap-2 pr-2 md:pr-4">
              <Link
                href={href}
                className={cn(
                  "flex min-h-[60px] min-w-0 flex-1 items-center gap-3 py-2 pl-4 md:py-2.5",
                  FOCUS,
                  "focus-visible:-outline-offset-2",
                )}
              >
                <PlayTile />
                <span className="flex min-w-0 flex-col">
                  <span className="text-[17px] leading-[22px] break-words md:text-[15px] md:leading-5">
                    {title}
                  </span>
                  <span className="text-[13px] leading-[18px] text-muted-foreground">
                    <span className={clip.status === "error" ? "text-destructive" : undefined}>
                      {c.status[clip.status]}
                    </span>
                    {facts ? `, ${facts}` : null}
                  </span>
                </span>
              </Link>
              <form action={syncClipStatus.bind(null, clip.id)} className="flex-none">
                <button type="submit" className={textLinkClass("px-2 md:px-0")}>
                  {c.syncStatus}
                </button>
              </form>
            </li>
          );
        })}
        {clips.length === 0 && empty ? <ListNote>{empty}</ListNote> : null}
        {upload ? (
          <ClipUploadDialog
            athleteId={athleteId}
            kataOptions={kataOptions}
            defaultKataId={defaultKataId}
            variant="row"
          />
        ) : null}
      </List>
    </Group>
  );
}
