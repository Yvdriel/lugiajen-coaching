import { eq, inArray } from "drizzle-orm";
import { feedbackTranscripts } from "@/db/schema";
import { db } from "@/lib/db";

// Gesprek transcript reads (convention 4). Coach-only data: never read these from a
// portal route.

export type TranscriptRow = typeof feedbackTranscripts.$inferSelect;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getTranscriptById(id: string): Promise<TranscriptRow | null> {
  if (!UUID_RE.test(id)) return null;
  const [row] = await db
    .select()
    .from(feedbackTranscripts)
    .where(eq(feedbackTranscripts.id, id));
  return row ?? null;
}

/** The recording of one gesprek (at most one per gesprek). */
export async function getTranscriptByFeedbackId(
  feedbackId: string,
): Promise<TranscriptRow | null> {
  if (!UUID_RE.test(feedbackId)) return null;
  const [row] = await db
    .select()
    .from(feedbackTranscripts)
    .where(eq(feedbackTranscripts.feedbackId, feedbackId));
  return row ?? null;
}

/** Transcripts of several gesprekken, keyed by feedback id. */
export async function getTranscriptsByFeedbackIds(
  feedbackIds: string[],
): Promise<Map<string, TranscriptRow>> {
  const byFeedback = new Map<string, TranscriptRow>();
  if (feedbackIds.length === 0) return byFeedback;
  const rows = await db
    .select()
    .from(feedbackTranscripts)
    .where(inArray(feedbackTranscripts.feedbackId, feedbackIds));
  for (const row of rows) if (row.feedbackId) byFeedback.set(row.feedbackId, row);
  return byFeedback;
}
