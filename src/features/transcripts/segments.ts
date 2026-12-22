import type { TranscriptSegment } from "@/db/schema";

export type { TranscriptSegment };

export const TRANSCRIPT_LANGUAGES = ["nl", "en"] as const;
export type TranscriptLanguage = (typeof TRANSCRIPT_LANGUAGES)[number];

export type TranscriptStatus = "transcribing" | "ready" | "failed";

/** One segment as the transcriber returns it. */
export type RawSegment = {
  text: string;
  start: number;
  end: number;
  speaker_id?: string | null;
};

const UNKNOWN_SPEAKER = "speaker_0";

/**
 * The transcriber's segments as speaker turns: text trimmed, empty segments dropped,
 * consecutive segments of one speaker joined into one turn.
 */
export function toTurns(raw: readonly RawSegment[]): TranscriptSegment[] {
  const turns: TranscriptSegment[] = [];
  for (const seg of raw) {
    const text = seg.text.trim();
    if (!text) continue;
    const speaker = seg.speaker_id || UNKNOWN_SPEAKER;
    const last = turns.at(-1);
    if (last && last.speaker === speaker) {
      last.text = `${last.text} ${text}`;
      last.end = seg.end;
    } else {
      turns.push({ start: seg.start, end: seg.end, speaker, text });
    }
  }
  return turns;
}

export type SpeakerStat = { id: string; seconds: number };

/** Each speaker with their talk time, in order of first appearance. */
export function speakerStats(segments: readonly TranscriptSegment[]): SpeakerStat[] {
  const stats = new Map<string, number>();
  for (const seg of segments) {
    stats.set(seg.speaker, (stats.get(seg.speaker) ?? 0) + Math.max(0, seg.end - seg.start));
  }
  return [...stats].map(([id, seconds]) => ({ id, seconds: Math.round(seconds) }));
}

/**
 * Resolves a speaker id to the name shown: the coach's pick, or the numbered
 * fallback ("Spreker 2") by order of first appearance.
 */
export function speakerNamer(
  segments: readonly TranscriptSegment[],
  names: Readonly<Record<string, string>>,
  fallback: (n: number) => string,
): (speaker: string) => string {
  const order = speakerStats(segments).map((s) => s.id);
  return (speaker) => {
    const picked = names[speaker]?.trim();
    if (picked) return picked;
    const index = order.indexOf(speaker);
    return fallback(index === -1 ? order.length + 1 : index + 1);
  };
}

/** The whole transcript as text, one "Name: text" turn per line. */
export function toPlainText(
  segments: readonly TranscriptSegment[],
  nameOf: (speaker: string) => string,
): string {
  return segments.map((seg) => `${nameOf(seg.speaker)}: ${seg.text}`).join("\n");
}

/** Seconds as a clock: "0:07", "12:47", "1:02:05". */
export function clock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/**
 * How long one transcription run may take. The run lives inside a server function
 * that is stopped after 300 seconds (`maxDuration` on the gesprek pages), so it gives
 * up before that and still has time to mark the row `failed`.
 */
export const TRANSCRIBE_BUDGET_MS = 270 * 1000;

/**
 * A transcription that has not reported back for this long counts as failed: longer
 * than the function can live, so no run is still underway by then.
 */
export const TRANSCRIBE_TIMEOUT_MS = 6 * 60 * 1000;

/** The status to show: a `transcribing` row that went quiet too long is `failed`. */
export function settledStatus(
  row: { status: TranscriptStatus; updatedAt: Date },
  now: Date = new Date(),
): TranscriptStatus {
  if (row.status === "transcribing" && now.getTime() - row.updatedAt.getTime() > TRANSCRIBE_TIMEOUT_MS) {
    return "failed";
  }
  return row.status;
}

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
/** Every recording lives under this folder in Blob storage. */
export const AUDIO_PREFIX = "gesprek-audio/";
const AUDIO_PATH_RE = new RegExp(`^${AUDIO_PREFIX}(${UUID})/(${UUID})\\.(webm|m4a)$`, "i");

/** Where a recording is stored: `gesprek-audio/<athleteId>/<uuid>.<ext>`. */
export function audioPathname(athleteId: string, id: string, mimeType: string): string {
  return `${AUDIO_PREFIX}${athleteId}/${id}.${mimeType.startsWith("audio/mp4") ? "m4a" : "webm"}`;
}

/** The athlete a recording pathname belongs to, or null when the path is not one of ours. */
export function athleteOfAudioPath(pathname: string): string | null {
  return AUDIO_PATH_RE.exec(pathname)?.[1]?.toLowerCase() ?? null;
}

/**
 * The id in a recording pathname, or null when the path is not one of ours. The
 * transcript row gets this same id, so registering a recording twice finds the first.
 */
export function idOfAudioPath(pathname: string): string | null {
  return AUDIO_PATH_RE.exec(pathname)?.[2]?.toLowerCase() ?? null;
}

/**
 * The stored recordings no transcript points at any more, old enough that no upload
 * or retry is still on its way: the ones the daily cleanup deletes.
 */
export function strayAudio(
  blobs: readonly { pathname: string; uploadedAt: Date }[],
  referenced: ReadonlySet<string>,
  olderThan: Date,
): string[] {
  return blobs
    .filter((b) => !referenced.has(b.pathname) && b.uploadedAt.getTime() < olderThan.getTime())
    .map((b) => b.pathname);
}
