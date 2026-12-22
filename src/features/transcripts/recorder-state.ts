import type { TranscriptLanguage, TranscriptStatus } from "./segments";

/**
 * The gesprek recorder as a state machine, free of browser APIs so every state on
 * the design can be tested. `components/forms/gesprek-recorder.tsx` owns the
 * microphone, the upload and the polling, and only reports what happened.
 */
export type RecorderPhase =
  | "idle"
  | "denied"
  | "recording"
  | "paused"
  | "uploading"
  | "uploadFailed"
  | "transcribing"
  | "transcriptFailed"
  | "ready";

export type RecorderState = {
  phase: RecorderPhase;
  language: TranscriptLanguage;
  /** Recorded length in whole seconds (pauses left out). */
  durationSec: number;
  /** Upload progress, 0 to 100. */
  progress: number;
  transcriptId: string | null;
  speakerCount: number | null;
};

export type RecorderEvent =
  | { type: "setLanguage"; language: TranscriptLanguage }
  /** A new gesprek got back the recording this tab made for it earlier. */
  | { type: "restored"; transcript: InitialTranscript }
  | { type: "started" }
  | { type: "denied" }
  | { type: "retryMic" }
  | { type: "tick"; durationSec: number }
  | { type: "paused" }
  | { type: "resumed" }
  | { type: "stopped" }
  | { type: "uploadProgress"; progress: number }
  | { type: "uploadFailed" }
  | { type: "retryUpload" }
  | { type: "uploaded"; transcriptId: string }
  | { type: "status"; status: TranscriptStatus; speakerCount: number }
  | { type: "retryTranscript" }
  | { type: "deleted" };

/** What the gesprek already has when the form opens. */
export type InitialTranscript = {
  id: string;
  status: TranscriptStatus;
  language: TranscriptLanguage;
  durationSec: number;
  speakerCount: number;
};

const PHASE_OF_STATUS: Record<TranscriptStatus, RecorderPhase> = {
  transcribing: "transcribing",
  ready: "ready",
  failed: "transcriptFailed",
};

export function initialRecorderState(
  transcript: InitialTranscript | null | undefined,
  language: TranscriptLanguage = "nl",
): RecorderState {
  if (!transcript) {
    return { phase: "idle", language, durationSec: 0, progress: 0, transcriptId: null, speakerCount: null };
  }
  return {
    phase: PHASE_OF_STATUS[transcript.status],
    language: transcript.language,
    durationSec: transcript.durationSec,
    progress: 100,
    transcriptId: transcript.id,
    speakerCount: transcript.speakerCount,
  };
}

/** Events that do not fit the current phase leave the state as it is. */
export function recorderReducer(state: RecorderState, event: RecorderEvent): RecorderState {
  const { phase } = state;
  switch (event.type) {
    case "setLanguage":
      return phase === "idle" ? { ...state, language: event.language } : state;
    case "restored":
      return phase === "idle" ? initialRecorderState(event.transcript) : state;
    case "started":
      return phase === "idle" ? { ...state, phase: "recording", durationSec: 0 } : state;
    case "denied":
      return phase === "idle" ? { ...state, phase: "denied" } : state;
    case "retryMic":
      return phase === "denied" ? { ...state, phase: "idle" } : state;
    case "tick":
      return phase === "recording" ? { ...state, durationSec: event.durationSec } : state;
    case "paused":
      return phase === "recording" ? { ...state, phase: "paused" } : state;
    case "resumed":
      return phase === "paused" ? { ...state, phase: "recording" } : state;
    case "stopped":
      return phase === "recording" || phase === "paused"
        ? { ...state, phase: "uploading", progress: 0 }
        : state;
    case "uploadProgress":
      return phase === "uploading"
        ? { ...state, progress: Math.min(100, Math.max(0, Math.round(event.progress))) }
        : state;
    case "uploadFailed":
      return phase === "uploading" ? { ...state, phase: "uploadFailed" } : state;
    case "retryUpload":
      return phase === "uploadFailed" ? { ...state, phase: "uploading", progress: 0 } : state;
    case "uploaded":
      return phase === "uploading"
        ? { ...state, phase: "transcribing", progress: 100, transcriptId: event.transcriptId }
        : state;
    case "status":
      return phase === "transcribing"
        ? { ...state, phase: PHASE_OF_STATUS[event.status], speakerCount: event.speakerCount }
        : state;
    case "retryTranscript":
      return phase === "transcriptFailed" ? { ...state, phase: "transcribing" } : state;
    case "deleted":
      return phase === "transcriptFailed" || phase === "ready" || phase === "transcribing"
        ? { ...initialRecorderState(null, state.language) }
        : state;
  }
}

/** The recording only exists in this tab: leaving now would lose it. */
export function holdsUnsavedAudio(phase: RecorderPhase): boolean {
  return phase === "recording" || phase === "paused" || phase === "uploading" || phase === "uploadFailed";
}
