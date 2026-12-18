"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useState, useTransition } from "react";
import { DestructiveButton, PillButton, PrimaryButton } from "@/components/ui/actions";
import { FieldInput, FieldSelect } from "@/components/ui/form-rows";
import { EmptyLine, Group, groupClass, Surface } from "@/components/ui/grouped-list";
import {
  deleteTranscript,
  renameSpeakers,
  retryTranscription,
} from "@/features/transcripts/actions";
import { clock, type SpeakerStat, type TranscriptSegment } from "@/features/transcripts/segments";
import { useMessages } from "@/i18n/client";

// The coach's view of a recorded gesprek: the transcript, its status while it is
// being made, and the side sheet that names the speakers. Coach-only.

const POLL_MS = 3000;

function useSpeakersLabel() {
  const t = useMessages().feedback.recorder;
  return (count: number) => (count === 1 ? t.speakerOne : t.speakers.replace("{n}", String(count)));
}

/** The finished transcript: search on top, one speaker turn per row. */
export function TranscriptView({
  segments,
  names,
  durationSec,
}: {
  segments: TranscriptSegment[];
  /** Speaker id → the name to show. */
  names: Record<string, string>;
  durationSec: number;
}) {
  const t = useMessages().feedback.transcript;
  const speakersLabel = useSpeakersLabel();
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const rows = needle
    ? segments.filter(
        (seg) =>
          seg.text.toLowerCase().includes(needle) ||
          (names[seg.speaker] ?? "").toLowerCase().includes(needle),
      )
    : segments;

  if (segments.length === 0) {
    return (
      <Group heading={t.heading}>
        <EmptyLine>{t.empty}</EmptyLine>
      </Group>
    );
  }
  return (
    <Group
      heading={t.heading}
      action={
        <span className="text-muted-foreground tabular-nums">
          {clock(durationSec)} · {speakersLabel(Object.keys(names).length)}
        </span>
      }
    >
      <div className={groupClass("surface", "divide-y divide-hairline")}>
        <div className="px-4 py-2.5">
          <FieldInput
            type="search"
            aria-label={t.search}
            placeholder={t.search}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        {rows.map((seg) => (
          <div key={seg.start} className="flex gap-3.5 px-4 py-3">
            <span className="w-11 flex-none text-[13px] leading-5 text-muted-foreground tabular-nums">
              {clock(seg.start)}
            </span>
            <p className="min-w-0 flex-1">
              <span className="font-semibold">{names[seg.speaker]}</span>
              <br />
              {seg.text}
            </p>
          </div>
        ))}
        {rows.length === 0 ? <p className="px-4 py-3 text-muted-foreground">{t.noMatches}</p> : null}
      </div>
    </Group>
  );
}

/**
 * The transcript while it is not there yet: being made (the page refreshes until it
 * is), or failed with the recording kept (try again, or delete it).
 */
export function TranscriptStatus({
  id,
  status,
  durationSec,
}: {
  id: string;
  status: "transcribing" | "failed";
  durationSec: number;
}) {
  const nl = useMessages().feedback;
  const t = nl.recorder;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const length = clock(durationSec);

  useEffect(() => {
    if (status !== "transcribing") return;
    const timer = setInterval(() => router.refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [status, router]);

  if (status === "transcribing") {
    return (
      <Group heading={nl.transcript.heading}>
        <Surface className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <span role="status" className="font-semibold">
              {t.transcribing}
            </span>
            <span className="text-muted-foreground tabular-nums">{length}</span>
          </div>
          <div role="progressbar" aria-label={t.transcribing} className="h-1.5 overflow-hidden rounded-full bg-track">
            <div className="h-full w-1/3 animate-pulse rounded-full bg-foreground" />
          </div>
        </Surface>
      </Group>
    );
  }
  return (
    <Group heading={nl.transcript.heading}>
      <Surface className="flex flex-col gap-3">
        <div role="alert" className="flex items-center gap-2 font-semibold text-destructive">
          <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-none">
            <path d="M12 3 2 20h20L12 3zM12 10v4M12 17v.5" />
          </svg>
          {t.transcriptFailed}
        </div>
        <p className="text-muted-foreground">{t.transcriptFailedHelp.replace("{length}", length)}</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <PrimaryButton
            type="button"
            size="pill"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                await retryTranscription(id);
                router.refresh();
              })
            }
          >
            {t.retry}
          </PrimaryButton>
          <DestructiveButton
            disabled={pending}
            className="self-auto"
            onClick={() => {
              if (!window.confirm(t.confirmDeleteRecording)) return;
              startTransition(async () => {
                await deleteTranscript(id);
                router.refresh();
              });
            }}
          >
            {t.deleteRecording}
          </DestructiveButton>
        </div>
      </Surface>
    </Group>
  );
}

/**
 * The "Sprekers" sheet: who each numbered speaker is, with their talk time. A pick
 * is saved right away. Below it: delete the transcript, copy it as text.
 */
export function TranscriptSpeakers({
  id,
  speakers,
  picked,
  athleteName,
  text,
  doneHref,
}: {
  id: string;
  speakers: SpeakerStat[];
  /** Speaker id → the name the coach picked so far. */
  picked: Record<string, string>;
  athleteName: string;
  /** The transcript as plain text, for the copy button. */
  text: string;
  /** Where to go once the transcript is deleted. */
  doneHref: string;
}) {
  const t = useMessages().feedback.transcript;
  const router = useRouter();
  const fieldId = useId();
  const [pending, startTransition] = useTransition();
  const [copied, setCopied] = useState(false);
  const choices = [t.coach, athleteName, t.parent];

  return (
    <>
      <div className="flex flex-col gap-3">
        {speakers.map((speaker, i) => {
          const current = picked[speaker.id] ?? "";
          return (
            <div key={speaker.id} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-3">
                <label htmlFor={`${fieldId}-${speaker.id}`} className="font-semibold">
                  {t.speaker.replace("{n}", String(i + 1))}
                </label>
                <span className="text-[13px] text-muted-foreground tabular-nums">{clock(speaker.seconds)}</span>
              </div>
              <FieldSelect
                id={`${fieldId}-${speaker.id}`}
                value={current}
                disabled={pending}
                onChange={(e) => {
                  const names = { ...picked, [speaker.id]: e.target.value };
                  startTransition(async () => {
                    await renameSpeakers(id, names);
                    router.refresh();
                  });
                }}
              >
                <option value="">{t.speaker.replace("{n}", String(i + 1))}</option>
                {[...new Set(current ? [...choices, current] : choices)].map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </FieldSelect>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <DestructiveButton
          disabled={pending}
          className="self-auto"
          onClick={() => {
            if (!window.confirm(t.confirmDelete)) return;
            startTransition(async () => {
              await deleteTranscript(id);
              router.replace(doneHref as never);
              router.refresh();
            });
          }}
        >
          {t.delete}
        </DestructiveButton>
        <PillButton
          className="bg-ground"
          onClick={async () => {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? t.copied : t.copy}
        </PillButton>
      </div>
    </>
  );
}
