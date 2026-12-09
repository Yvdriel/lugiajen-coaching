"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { DestructiveButton, TextButton } from "@/components/ui/actions";
import { FOCUS } from "@/components/ui/focus";
import { ErrorLine, FieldInput, FieldRow, Fields, FieldSelect } from "@/components/ui/form-rows";
import { EmptyLine, groupClass } from "@/components/ui/grouped-list";
import { NumberBadge } from "@/components/ui/marks";
import {
  attachClipToFeedback,
  detachFeedbackClip,
  reorderFeedbackClips,
  updateFeedbackClipCaption,
} from "@/features/feedback/reel-actions";
import { type Direction, moveInOrder } from "@/features/feedback/reel-order";
import type { ReelClipRow } from "@/lib/queries/feedback";
import { useMessages } from "@/i18n/client";
import { cn } from "@/lib/utils";

export type AvailableClip = {
  id: string;
  label: string | null;
  kataName: string | null;
  kind: ReelClipRow["kind"];
};

// Coach-only reel curation: attach a ready clip, caption it, reorder up/down,
// detach. Each mutation is a server action; on success we router.refresh() so the
// server-rendered reel + player re-read.
export function FeedbackReelEditor({
  feedbackId,
  reel,
  available,
}: {
  feedbackId: string;
  reel: ReelClipRow[];
  available: AvailableClip[];
}) {
  const nl = useMessages();
  const r = nl.feedback.reel;
  const router = useRouter();
  const id = useId();
  const [pending, startTransition] = useTransition();
  const [selectedClipId, setSelectedClipId] = useState("");
  const [caption, setCaption] = useState("");
  const [error, setError] = useState<string | null>(null);

  const orderedIds = reel.map((row) => row.feedbackClipId);

  function run(fn: () => Promise<{ ok: boolean; message?: string }>) {
    setError(null);
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) setError(res.message ?? nl.error.title);
      else router.refresh();
    });
  }

  function attach() {
    if (!selectedClipId) return;
    run(async () => {
      const res = await attachClipToFeedback(feedbackId, selectedClipId, caption);
      if (res.ok) {
        setSelectedClipId("");
        setCaption("");
      }
      return res;
    });
  }

  function move(feedbackClipId: string, dir: Direction) {
    const next = moveInOrder(orderedIds, feedbackClipId, dir);
    if (next.join() === orderedIds.join()) return; // edge, nothing to do
    run(() => reorderFeedbackClips(feedbackId, next));
  }

  function clipName(label: string | null, kataName: string | null): string {
    return label || kataName || r.clip;
  }

  // Nothing attached and nothing to attach: one empty line says both.
  if (reel.length === 0 && available.length === 0) {
    return <EmptyLine>{r.emptyNoneReady}</EmptyLine>;
  }

  return (
    <div className="flex flex-col gap-3.5 md:gap-4">
      {reel.length === 0 ? (
        <EmptyLine>{r.empty}</EmptyLine>
      ) : (
        <ol className={groupClass("surface", "divide-y divide-hairline")}>
          {reel.map((row, idx) => (
            <ReelRow
              key={row.feedbackClipId}
              row={row}
              index={idx}
              last={idx === reel.length - 1}
              pending={pending}
              onMove={(dir) => move(row.feedbackClipId, dir)}
              onDetach={() => run(() => detachFeedbackClip(row.feedbackClipId))}
              onCaption={(value) =>
                run(() => updateFeedbackClipCaption(row.feedbackClipId, value))
              }
              name={clipName(row.label, row.kataName)}
            />
          ))}
        </ol>
      )}

      {available.length === 0 ? (
        <EmptyLine>{r.noAvailable}</EmptyLine>
      ) : (
        <Fields>
          <FieldRow label={r.attach} htmlFor={`${id}-clip`}>
            <FieldSelect
              id={`${id}-clip`}
              value={selectedClipId}
              onChange={(e) => setSelectedClipId(e.target.value)}
              disabled={pending}
            >
              <option value="">{r.selectClip}</option>
              {available.map((c) => (
                <option key={c.id} value={c.id}>
                  {clipName(c.label, c.kataName)}, {nl.clips.kind[c.kind]}
                </option>
              ))}
            </FieldSelect>
          </FieldRow>
          <FieldRow label={r.caption} htmlFor={`${id}-caption`}>
            <FieldInput
              id={`${id}-caption`}
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder={r.captionPlaceholder}
              disabled={pending}
            />
          </FieldRow>
          <div className="flex min-h-11 items-center justify-end px-4 py-1">
            <TextButton disabled={pending || !selectedClipId} onClick={attach}>
              {r.attach}
            </TextButton>
          </div>
        </Fields>
      )}
      <ErrorLine alert className="px-4">
        {error}
      </ErrorLine>
    </div>
  );
}

function MoveButton({
  dir,
  label,
  disabled,
  onClick,
}: {
  dir: Direction;
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex size-11 flex-none items-center justify-center rounded-full bg-ground disabled:opacity-40 md:size-9",
        FOCUS,
      )}
    >
      <svg width="14" height="8" viewBox="0 0 14 8" aria-hidden>
        <path
          d={dir === "up" ? "M1 7l6-6 6 6" : "M1 1l6 6 6-6"}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}

function ReelRow({
  row,
  index,
  last,
  pending,
  onMove,
  onDetach,
  onCaption,
  name,
}: {
  row: ReelClipRow;
  index: number;
  last: boolean;
  pending: boolean;
  onMove: (dir: Direction) => void;
  onDetach: () => void;
  onCaption: (value: string) => void;
  name: string;
}) {
  const nl = useMessages();
  const r = nl.feedback.reel;
  const [caption, setCaption] = useState(row.caption ?? "");
  // Compare trimmed: the server stores a trimmed caption, so without this the Save
  // button stays stuck after saving a value with leading/trailing whitespace.
  const dirty = caption.trim() !== (row.caption ?? "");
  const facts = [
    nl.clips.kind[row.kind],
    row.status !== "ready" ? nl.clips.status[row.status] : null,
    row.addedBy === "athlete" ? r.addedByAthlete : r.addedByCoach,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <li className="flex flex-col gap-2 px-4 py-2.5">
      <div className="flex items-center gap-3">
        <NumberBadge>{index + 1}</NumberBadge>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[17px] leading-[22px] break-words md:text-[15px] md:leading-5">
            {name}
          </span>
          <span className="text-[13px] leading-[18px] text-muted-foreground">{facts}</span>
        </span>
        <span className="flex flex-none items-center gap-1.5">
          <MoveButton
            dir="up"
            label={r.moveUp}
            disabled={pending || index === 0}
            onClick={() => onMove("up")}
          />
          <MoveButton
            dir="down"
            label={r.moveDown}
            disabled={pending || last}
            onClick={() => onMove("down")}
          />
        </span>
      </div>
      <div className="flex items-center gap-3 pl-9">
        <FieldInput
          type="text"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder={r.captionPlaceholder}
          disabled={pending}
          aria-label={r.caption}
          className="flex-1"
        />
        {dirty ? (
          <TextButton
            className="flex-none"
            disabled={pending}
            onClick={() => {
              const trimmed = caption.trim();
              setCaption(trimmed);
              onCaption(trimmed);
            }}
          >
            {nl.common.save}
          </TextButton>
        ) : null}
      </div>
      <DestructiveButton
        className="ml-9"
        disabled={pending}
        onClick={() => {
          if (window.confirm(r.confirmDetach)) onDetach();
        }}
      >
        {r.detach}
      </DestructiveButton>
    </li>
  );
}
