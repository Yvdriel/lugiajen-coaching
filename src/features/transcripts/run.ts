import { del, get, list } from "@vercel/blob";
import { and, eq, isNotNull, isNull, lt, ne } from "drizzle-orm";
import { athletes, feedbackTranscripts, kata } from "@/db/schema";
import { db } from "@/lib/db";
import { transcribeAudio } from "./mistral";
import { AUDIO_PREFIX, strayAudio, TRANSCRIBE_BUDGET_MS, toTurns } from "./segments";

// Server-only: turns an uploaded recording into the stored transcript. Runs after
// the response of the action that started it (`after`), so the coach never waits.

async function contextBias(athleteId: string): Promise<string[]> {
  const [names, [athlete]] = await Promise.all([
    db.select({ name: kata.name }).from(kata),
    db
      .select({ firstName: athletes.firstName })
      .from(athletes)
      .where(eq(athletes.id, athleteId)),
  ]);
  // Names the transcriber should spell right ("Unsu", "Kanku Sho", the athlete).
  return [...names.map((k) => k.name), ...(athlete ? [athlete.firstName] : [])];
}

/** Deletes a recording's audio; a blob that is already gone is fine. */
export async function deleteAudio(pathname: string): Promise<void> {
  try {
    await del(pathname);
  } catch (err) {
    console.error("[transcripts] deleting audio failed", pathname, err);
  }
}

/**
 * Transcribes the row's audio and stores the result. On success the audio is deleted
 * right away and only the text stays; on failure the row turns `failed` and keeps its
 * audio, so the coach can try again.
 */
export async function runTranscription(id: string): Promise<void> {
  const [row] = await db
    .select()
    .from(feedbackTranscripts)
    .where(eq(feedbackTranscripts.id, id));
  if (!row || row.status !== "transcribing" || !row.audioPathname) return;

  // Stop before the function is stopped, so the row still turns `failed`.
  const signal = AbortSignal.timeout(TRANSCRIBE_BUDGET_MS);
  try {
    const blob = await get(row.audioPathname, { access: "private", useCache: false });
    if (!blob || blob.statusCode !== 200) throw new Error("recording not found in storage");
    const audio = await new Response(blob.stream).blob();
    const raw = await transcribeAudio({
      audio: new Blob([audio], { type: blob.blob.contentType }),
      filename: row.audioPathname.split("/").pop() ?? "gesprek.webm",
      language: row.language,
      contextBias: await contextBias(row.athleteId),
      signal,
    });
    const segments = toTurns(raw);
    // No text at all is far more often a recording the transcriber could not read
    // than a silent gesprek: fail, so the audio stays and the coach can try again.
    if (segments.length === 0) throw new Error("transcription came back empty");
    // The text first, then the audio: if the delete fails the daily cleanup takes the
    // blob, while the other order could lose both.
    await db
      .update(feedbackTranscripts)
      .set({ status: "ready", segments, audioPathname: null })
      .where(eq(feedbackTranscripts.id, id));
    await deleteAudio(row.audioPathname);
  } catch (err) {
    console.error("[transcripts] transcription failed", id, err);
    // Only a run that is still the open one may fail the row: a slow earlier run can
    // have finished it (ready, audio deleted) while this one was underway.
    await db
      .update(feedbackTranscripts)
      .set({ status: "failed" })
      .where(and(eq(feedbackTranscripts.id, id), eq(feedbackTranscripts.status, "transcribing")));
  }
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** Recordings that never got attached to a saved gesprek are dropped after a day. */
const ORPHAN_AFTER_MS = DAY_MS;
/** A recording whose transcript keeps failing is not kept longer than this. */
const FAILED_AFTER_MS = 30 * DAY_MS;

async function deleteRows(where: ReturnType<typeof and>): Promise<number> {
  const rows = await db
    .delete(feedbackTranscripts)
    .where(where)
    .returning({ audioPathname: feedbackTranscripts.audioPathname });
  await Promise.all(rows.map((r) => (r.audioPathname ? deleteAudio(r.audioPathname) : null)));
  return rows.length;
}

/** Unlinked transcripts older than a day, audio included. */
export function deleteOrphanTranscripts(now: Date = new Date()): Promise<number> {
  return deleteRows(
    and(
      isNull(feedbackTranscripts.feedbackId),
      lt(feedbackTranscripts.createdAt, new Date(now.getTime() - ORPHAN_AFTER_MS)),
    ),
  );
}

/** Recordings that never became a transcript in 30 days: failed, or stuck. */
export function deleteFailedRecordings(now: Date = new Date()): Promise<number> {
  return deleteRows(
    and(
      ne(feedbackTranscripts.status, "ready"),
      isNotNull(feedbackTranscripts.audioPathname),
      lt(feedbackTranscripts.updatedAt, new Date(now.getTime() - FAILED_AFTER_MS)),
    ),
  );
}

/**
 * Audio in storage that no transcript points at: an upload that was never registered,
 * a gesprek deleted with its recording, a delete that failed. Kept for a day, so an
 * upload or retry that is still underway is left alone.
 */
export async function deleteStrayAudio(now: Date = new Date()): Promise<number> {
  const rows = await db
    .select({ audioPathname: feedbackTranscripts.audioPathname })
    .from(feedbackTranscripts)
    .where(isNotNull(feedbackTranscripts.audioPathname));
  const referenced = new Set(rows.flatMap((r) => (r.audioPathname ? [r.audioPathname] : [])));
  const olderThan = new Date(now.getTime() - DAY_MS);

  let deleted = 0;
  let cursor: string | undefined;
  do {
    const page = await list({ prefix: AUDIO_PREFIX, cursor });
    const stray = strayAudio(page.blobs, referenced, olderThan);
    if (stray.length > 0) {
      await del(stray);
      deleted += stray.length;
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return deleted;
}

/** The daily cleanup of recordings; one part failing does not stop the others. */
export async function cleanUpRecordings(
  now: Date = new Date(),
): Promise<{ orphans: number; failed: number; strayAudio: number }> {
  const run = (name: string, job: () => Promise<number>) =>
    job().catch((err) => {
      console.error(`[transcripts] cleanup failed: ${name}`, err);
      return -1;
    });
  const orphans = await run("orphans", () => deleteOrphanTranscripts(now));
  const failed = await run("failed", () => deleteFailedRecordings(now));
  // Last: rows deleted above no longer count as pointing at their audio.
  const stray = await run("stray audio", () => deleteStrayAudio(now));
  return { orphans, failed, strayAudio: stray };
}
