import { z } from "zod";
import { TRANSCRIPT_LANGUAGES } from "./segments";

const uuid = z.string().uuid();

/** What the recorder sends once the audio is in storage. */
export const startTranscriptionSchema = z.object({
  athleteId: uuid,
  /** Set when recording inside an already saved gesprek; null on a new one. */
  feedbackId: uuid.nullable(),
  pathname: z.string().min(1).max(200),
  language: z.enum(TRANSCRIPT_LANGUAGES),
  durationSec: z.number().int().min(0).max(6 * 60 * 60),
});
export type StartTranscriptionInput = z.infer<typeof startTranscriptionSchema>;

/** Speaker id → picked name. Empty name = back to the numbered fallback. */
export const speakerNamesSchema = z.record(
  z.string().regex(/^speaker_\d+$/),
  z.string().trim().max(40),
);
