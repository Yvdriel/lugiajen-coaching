import { env } from "@/lib/env";
import type { RawSegment, TranscriptLanguage } from "./segments";

// Mistral speech-to-text (Voxtral), file transcription with speaker labels.
// Docs: https://docs.mistral.ai/studio/audio/speech-to-text/transcribe-files
const ENDPOINT = "https://api.mistral.ai/v1/audio/transcriptions";
// The "highest accuracy" batch model; a gesprek has several people in one room.
const MODEL = "voxtral-small-transcribe-3";

/** True when gesprekken can be recorded here: transcriber and audio storage are set up. */
export function transcriptionConfigured(): boolean {
  return Boolean(env.MISTRAL_API_KEY && env.BLOB_READ_WRITE_TOKEN);
}

/**
 * Transcribes one recording. `contextBias` holds names and terms to spell right
 * (kata names, the athlete). Throws on any non-200 or malformed answer.
 */
export async function transcribeAudio(input: {
  audio: Blob;
  filename: string;
  language: TranscriptLanguage;
  contextBias: string[];
  /** Gives up when it fires, so a slow answer fails the run instead of outliving it. */
  signal?: AbortSignal;
}): Promise<RawSegment[]> {
  if (!env.MISTRAL_API_KEY) throw new Error("MISTRAL_API_KEY is not set");

  const body = new FormData();
  body.set("model", MODEL);
  body.set("file", input.audio, input.filename);
  body.set("language", input.language);
  // Speaker labels need segment timestamps; the request fails without them.
  body.set("timestamp_granularities", "segment");
  body.set("diarize", "true");
  for (const term of input.contextBias) body.append("context_bias", term);

  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.MISTRAL_API_KEY}` },
    body,
    signal: input.signal,
  });
  if (!res.ok) {
    throw new Error(`Mistral transcription failed: ${res.status} ${(await res.text()).slice(0, 300)}`);
  }
  const json = (await res.json()) as { segments?: unknown };
  if (!Array.isArray(json.segments)) {
    throw new Error("Mistral transcription returned no segments");
  }
  return json.segments as RawSegment[];
}
