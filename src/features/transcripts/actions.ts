"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { feedbackTranscripts } from "@/db/schema";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getAthleteById } from "@/lib/queries/athletes";
import { getFeedbackById } from "@/lib/queries/feedback";
import { getTranscriptByFeedbackId, getTranscriptById } from "@/lib/queries/transcripts";
import { transcriptionConfigured } from "./mistral";
import type { InitialTranscript } from "./recorder-state";
import { deleteAudio, runTranscription } from "./run";
import {
  type StartTranscriptionInput,
  speakerNamesSchema,
  startTranscriptionSchema,
} from "./schema";
import {
  athleteOfAudioPath,
  idOfAudioPath,
  settledStatus,
  speakerStats,
  type TranscriptStatus,
} from "./segments";

// Coach-only: the recording and transcript of a feedback gesprek. The audio bytes go
// from the browser straight to private Blob storage (api/transcripts/upload); these
// actions register the upload, run the transcription and manage the result.

// Every mutating action re-checks the session itself (convention 2).
async function requireSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");
}

export type TranscriptStatusResult = { status: TranscriptStatus; speakerCount: number };

/**
 * Registers an uploaded recording and starts transcribing it in the background.
 * Returns the transcript id the gesprek form posts on save, or `ok: false`.
 *
 * Safe to call again for the same recording (the recorder does, when the answer got
 * lost on the way back): the row takes the id in the pathname, so the second call
 * finds the first one's row instead of starting a second run on the same audio.
 */
export async function startTranscription(
  input: StartTranscriptionInput,
): Promise<{ ok: true; id: string } | { ok: false }> {
  await requireSession();
  const parsed = startTranscriptionSchema.safeParse(input);
  if (!parsed.success || !transcriptionConfigured()) return { ok: false };
  const { athleteId, feedbackId, pathname, language, durationSec } = parsed.data;

  // The pathname is client-supplied: it must be a recording of this very athlete.
  const id = idOfAudioPath(pathname);
  if (!id || athleteOfAudioPath(pathname) !== athleteId.toLowerCase()) return { ok: false };
  if (!(await getAthleteById(athleteId))) return { ok: false };

  // Registered before: the same recording of the same gesprek, nothing to start.
  const registered = async (): Promise<{ ok: true; id: string } | { ok: false }> => {
    const row = await getTranscriptById(id);
    return row && row.athleteId === athleteId.toLowerCase() && row.feedbackId === feedbackId
      ? { ok: true, id }
      : { ok: false };
  };
  const again = await registered();
  if (again.ok) return again;

  if (feedbackId) {
    const form = await getFeedbackById(feedbackId);
    if (!form || form.athleteId !== athleteId) return { ok: false };
    // One recording per gesprek.
    if (await getTranscriptByFeedbackId(feedbackId)) return { ok: false };
  }

  const [row] = await db
    .insert(feedbackTranscripts)
    .values({ id, athleteId, feedbackId, language, durationSec, audioPathname: pathname })
    .onConflictDoNothing()
    .returning({ id: feedbackTranscripts.id });
  // Lost a race with the same call: its row is the one to report.
  if (!row) return registered();

  after(() => runTranscription(row.id));
  return { ok: true, id: row.id };
}

/**
 * The recording this tab made for a gesprek that is not saved yet, so the form can
 * pick it up again after a reload or going back. Null once it is linked or gone.
 */
export async function getUnlinkedTranscript(
  id: string,
  athleteId: string,
): Promise<InitialTranscript | null> {
  await requireSession();
  const row = await getTranscriptById(id);
  if (!row || row.athleteId !== athleteId.toLowerCase() || row.feedbackId !== null) return null;
  return {
    id: row.id,
    status: settledStatus(row),
    language: row.language,
    durationSec: row.durationSec,
    speakerCount: speakerStats(row.segments).length,
  };
}

/** Where a transcription stands; the recorder polls this. */
export async function getTranscriptStatus(id: string): Promise<TranscriptStatusResult | null> {
  await requireSession();
  const row = await getTranscriptById(id);
  if (!row) return null;
  return { status: settledStatus(row), speakerCount: speakerStats(row.segments).length };
}

/** Tries a failed transcription again on the audio that is still stored. */
export async function retryTranscription(id: string): Promise<{ ok: boolean }> {
  await requireSession();
  const row = await getTranscriptById(id);
  if (!row || !row.audioPathname || settledStatus(row) !== "failed") return { ok: false };

  await db
    .update(feedbackTranscripts)
    .set({ status: "transcribing", updatedAt: new Date() })
    .where(eq(feedbackTranscripts.id, id));
  after(() => runTranscription(id));
  if (row.feedbackId) revalidatePath(`/athletes/${row.athleteId}/feedback/${row.feedbackId}`);
  return { ok: true };
}

/** Deletes a transcript and any audio still stored for it. */
export async function deleteTranscript(id: string): Promise<{ ok: boolean }> {
  await requireSession();
  const [row] = await db
    .delete(feedbackTranscripts)
    .where(eq(feedbackTranscripts.id, id))
    .returning({
      athleteId: feedbackTranscripts.athleteId,
      feedbackId: feedbackTranscripts.feedbackId,
      audioPathname: feedbackTranscripts.audioPathname,
    });
  if (!row) return { ok: false };
  if (row.audioPathname) await deleteAudio(row.audioPathname);
  if (row.feedbackId) revalidatePath(`/athletes/${row.athleteId}/feedback/${row.feedbackId}`);
  return { ok: true };
}

/** Saves the names the coach picked for the speakers. */
export async function renameSpeakers(
  id: string,
  names: Record<string, string>,
): Promise<{ ok: boolean }> {
  await requireSession();
  const parsed = speakerNamesSchema.safeParse(names);
  if (!parsed.success) return { ok: false };
  const row = await getTranscriptById(id);
  if (!row) return { ok: false };

  const known = new Set(speakerStats(row.segments).map((s) => s.id));
  const speakerNames: Record<string, string> = {};
  for (const [speaker, name] of Object.entries(parsed.data)) {
    if (known.has(speaker) && name) speakerNames[speaker] = name;
  }
  await db
    .update(feedbackTranscripts)
    .set({ speakerNames })
    .where(and(eq(feedbackTranscripts.id, id)));
  if (row.feedbackId) revalidatePath(`/athletes/${row.athleteId}/feedback/${row.feedbackId}`);
  return { ok: true };
}
