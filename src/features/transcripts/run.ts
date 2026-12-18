import { del, get } from "@vercel/blob";
import { and, eq, lt, isNull } from "drizzle-orm";
import { athletes, feedbackTranscripts, kata } from "@/db/schema";
import { db } from "@/lib/db";
import { transcribeAudio } from "./mistral";
import { toTurns } from "./segments";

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

  try {
    const blob = await get(row.audioPathname, { access: "private", useCache: false });
    if (!blob || blob.statusCode !== 200) throw new Error("recording not found in storage");
    const audio = await new Response(blob.stream).blob();
    const raw = await transcribeAudio({
      audio: new Blob([audio], { type: blob.blob.contentType }),
      filename: row.audioPathname.split("/").pop() ?? "gesprek.webm",
      language: row.language,
      contextBias: await contextBias(row.athleteId),
    });
    await db
      .update(feedbackTranscripts)
      .set({ status: "ready", segments: toTurns(raw), audioPathname: null })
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

/** Recordings that never got attached to a saved gesprek are dropped after a day. */
const ORPHAN_AFTER_MS = 24 * 60 * 60 * 1000;

/** Daily cleanup: unlinked transcripts older than a day, audio included. */
export async function deleteOrphanTranscripts(now: Date = new Date()): Promise<number> {
  const rows = await db
    .delete(feedbackTranscripts)
    .where(
      and(
        isNull(feedbackTranscripts.feedbackId),
        lt(feedbackTranscripts.createdAt, new Date(now.getTime() - ORPHAN_AFTER_MS)),
      ),
    )
    .returning({ audioPathname: feedbackTranscripts.audioPathname });
  await Promise.all(rows.map((r) => (r.audioPathname ? deleteAudio(r.audioPathname) : null)));
  return rows.length;
}
