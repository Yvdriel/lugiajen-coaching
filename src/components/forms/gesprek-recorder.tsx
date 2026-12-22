"use client";

import { upload } from "@vercel/blob/client";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import { FOCUS } from "@/components/ui/focus";
import { Group, Surface } from "@/components/ui/grouped-list";
import { Chevron } from "@/components/ui/marks";
import { SegmentedChoice } from "@/components/ui/segmented";
import {
  deleteTranscript,
  getTranscriptStatus,
  getUnlinkedTranscript,
  retryTranscription,
  startTranscription,
} from "@/features/transcripts/actions";
import {
  holdsUnsavedAudio,
  type InitialTranscript,
  initialRecorderState,
  type RecorderPhase,
  type RecorderState,
  recorderReducer,
} from "@/features/transcripts/recorder-state";
import {
  audioPathname,
  clock,
  TRANSCRIPT_LANGUAGES,
  type TranscriptLanguage,
} from "@/features/transcripts/segments";
import { useMessages } from "@/i18n/client";
import { cn } from "@/lib/utils";

// Records a feedback gesprek in the browser, uploads it straight to private storage
// and follows the transcription. All decisions live in `recorder-state.ts`; this
// file owns the microphone, the upload and the polling.

const BAR_COUNT = 40;
const EMPTY_BARS: number[] = Array.from({ length: BAR_COUNT }, () => 0);
const METER_MS = 100;
const POLL_MS = 3000;
// Speech stays clear at this rate and an hour of gesprek is about 14 MB.
const AUDIO_BITS_PER_SECOND = 32_000;
const MULTIPART_FROM_BYTES = 8 * 1024 * 1024;

type Capture = {
  recorder: MediaRecorder;
  stream: MediaStream;
  context: AudioContext;
  analyser: AnalyserNode;
  chunks: Blob[];
  mimeType: string;
  language: TranscriptLanguage;
  /** Recorded time up to the last pause, and when the running stretch began. */
  elapsedMs: number;
  resumedAt: number;
  meter: ReturnType<typeof setInterval>;
  wakeLock: WakeLockSentinel | null;
};

type FinishedAudio = {
  blob: Blob;
  pathname: string;
  language: TranscriptLanguage;
  durationSec: number;
  uploaded: boolean;
};

type RecorderApi = {
  state: RecorderState;
  bars: number[];
  /** Why saving the gesprek was just refused, or null. */
  notice: string | null;
  transcriptHref: string | null;
  setLanguage: (language: TranscriptLanguage) => void;
  start: () => void;
  retryMic: () => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  retryUpload: () => void;
  saveFile: () => void;
  retryTranscript: () => void;
  remove: () => void;
};

const RecorderContext = createContext<RecorderApi | null>(null);

function elapsedMs(capture: Capture): number {
  return capture.recorder.state === "recording"
    ? capture.elapsedMs + (performance.now() - capture.resumedAt)
    : capture.elapsedMs;
}

/** Loudness of the microphone right now, 0 to 1. */
function level(analyser: AnalyserNode, buffer: Uint8Array<ArrayBuffer>): number {
  analyser.getByteTimeDomainData(buffer);
  let sum = 0;
  for (const v of buffer) sum += ((v - 128) / 128) ** 2;
  return Math.min(1, Math.sqrt(sum / buffer.length) * 4);
}

function release(capture: Capture) {
  clearInterval(capture.meter);
  for (const track of capture.stream.getTracks()) track.stop();
  void capture.context.close().catch(() => {});
  void capture.wakeLock?.release().catch(() => {});
}

/** Keeps the screen on for this capture; a lock that arrives after it ended is let go. */
async function keepAwake(capture: Capture, isCurrent: () => boolean) {
  const lock = (await navigator.wakeLock?.request("screen").catch(() => null)) ?? null;
  if (isCurrent()) capture.wakeLock = lock;
  else void lock?.release().catch(() => {});
}

// A new gesprek is not saved yet, so only this tab knows its recording. The id is
// kept per athlete for the tab's lifetime, so going back, a reload or another
// template gets the recording back instead of leaving it unlinked.
const rememberKey = (athleteId: string) => `gesprek-recording:${athleteId}`;
const remembered = {
  get(athleteId: string): string | null {
    try {
      return window.sessionStorage.getItem(rememberKey(athleteId));
    } catch {
      return null;
    }
  },
  set(athleteId: string, id: string | null) {
    try {
      if (id) window.sessionStorage.setItem(rememberKey(athleteId), id);
      else window.sessionStorage.removeItem(rememberKey(athleteId));
    } catch {
      // Storage switched off: the recording is then only known while the page is open.
    }
  },
};

/** Marks the extra history entry that catches "back" while a recording is unsaved. */
const BACK_GUARD = "gesprekRecorderGuard";

/**
 * Holds one gesprek's recording. Render it inside the gesprek `<form>`: it posts the
 * transcript id with the form and refuses a save that would lose the recording.
 */
export function RecorderProvider({
  athleteId,
  feedbackId,
  initial,
  children,
}: {
  athleteId: string;
  /** Set when the gesprek is already saved; a new gesprek gets linked on save. */
  feedbackId?: string;
  initial: InitialTranscript | null;
  children: ReactNode;
}) {
  const t = useMessages().feedback.recorder;
  const [state, dispatch] = useReducer(recorderReducer, initial, (i) => initialRecorderState(i));
  const [bars, setBars] = useState(EMPTY_BARS);
  const [refused, setRefused] = useState<{ phase: RecorderPhase; text: string } | null>(null);
  const capture = useRef<Capture | null>(null);
  const audio = useRef<FinishedAudio | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const mounted = useRef(true);
  /** The coach already said yes to leaving; do not ask a second time. */
  const leaving = useRef(false);
  const starting = useRef(false);
  const sending = useRef(false);
  const { phase, transcriptId } = state;
  const unsaved = holdsUnsavedAudio(phase);

  // Sending again is safe: the upload may write over itself until the recording is
  // registered, and registering twice answers with the first registration.
  const sendAudio = useCallback(async () => {
    const a = audio.current;
    if (!a || sending.current) return;
    sending.current = true;
    try {
      if (!a.uploaded) {
        await upload(a.pathname, a.blob, {
          access: "private",
          handleUploadUrl: "/api/transcripts/upload",
          contentType: a.blob.type,
          multipart: a.blob.size > MULTIPART_FROM_BYTES,
          onUploadProgress: ({ percentage }) =>
            dispatch({ type: "uploadProgress", progress: percentage }),
        });
        a.uploaded = true;
      }
      const res = await startTranscription({
        athleteId,
        feedbackId: feedbackId ?? null,
        pathname: a.pathname,
        language: a.language,
        durationSec: a.durationSec,
      });
      if (!res.ok) throw new Error("recording was not accepted");
      audio.current = null;
      if (!feedbackId) remembered.set(athleteId, res.id);
      dispatch({ type: "uploaded", transcriptId: res.id });
    } catch (err) {
      console.error("[recorder] upload failed", err);
      dispatch({ type: "uploadFailed" });
    } finally {
      sending.current = false;
    }
  }, [athleteId, feedbackId]);

  const start = useCallback(async () => {
    // One start at a time: the microphone is only known once the browser answers, and
    // a second tap in between would open a second one that nothing ever closes.
    if (capture.current || starting.current) return;
    starting.current = true;
    const language = state.language;
    let stream: MediaStream | null = null;
    let context: AudioContext | null = null;
    let meter: ReturnType<typeof setInterval> | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      // The coach left the page while the browser was still asking.
      if (!mounted.current) {
        for (const track of stream.getTracks()) track.stop();
        return;
      }
      const mimeType =
        ["audio/webm;codecs=opus", "audio/mp4"].find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
      const recorder = new MediaRecorder(stream, {
        ...(mimeType ? { mimeType } : {}),
        audioBitsPerSecond: AUDIO_BITS_PER_SECOND,
      });
      context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      context.createMediaStreamSource(stream).connect(analyser);
      const buffer = new Uint8Array(analyser.fftSize);

      let shownSec = 0;
      meter = setInterval(() => {
        const c = capture.current;
        if (!c || c.recorder.state !== "recording") return;
        const loud = level(c.analyser, buffer);
        setBars((prev) => [...prev.slice(1), loud]);
        const sec = Math.floor(elapsedMs(c) / 1000);
        if (sec !== shownSec) {
          shownSec = sec;
          dispatch({ type: "tick", durationSec: sec });
        }
      }, METER_MS);

      const c: Capture = {
        recorder,
        stream,
        context,
        analyser,
        chunks: [],
        mimeType: recorder.mimeType || mimeType || "audio/webm",
        language,
        elapsedMs: 0,
        resumedAt: performance.now(),
        meter,
        wakeLock: null,
      };
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) c.chunks.push(e.data);
      };
      recorder.onstop = () => {
        // The content type without codec parameters: what storage and the transcriber expect.
        const type = c.mimeType.startsWith("audio/mp4") ? "audio/mp4" : "audio/webm";
        audio.current = {
          blob: new Blob(c.chunks, { type }),
          pathname: audioPathname(athleteId, crypto.randomUUID(), type),
          language: c.language,
          durationSec: Math.round(c.elapsedMs / 1000),
          uploaded: false,
        };
        release(c);
        capture.current = null;
        setBars(EMPTY_BARS);
        dispatch({ type: "stopped" });
        void sendAudio();
      };
      // Microphone unplugged or revoked: keep what was recorded.
      for (const track of stream.getAudioTracks()) {
        track.onended = () => {
          if (capture.current === c && recorder.state !== "inactive") {
            c.elapsedMs = elapsedMs(c);
            recorder.stop();
          }
        };
      }
      capture.current = c;
      recorder.start(1000);
      dispatch({ type: "started" });
      // Keep the screen on, so the device does not sleep mid-gesprek.
      void keepAwake(c, () => capture.current === c);
    } catch (err) {
      console.error("[recorder] microphone unavailable", err);
      // Whatever was opened before it went wrong is closed again: no microphone
      // stays on behind a recorder that says it has none.
      clearInterval(meter);
      for (const track of stream?.getTracks() ?? []) track.stop();
      void context?.close().catch(() => {});
      if (capture.current?.stream === stream) capture.current = null;
      dispatch({ type: "denied" });
    } finally {
      starting.current = false;
    }
  }, [athleteId, sendAudio, state.language]);

  const pause = useCallback(() => {
    const c = capture.current;
    if (!c || c.recorder.state !== "recording") return;
    c.elapsedMs = elapsedMs(c);
    c.recorder.pause();
    dispatch({ type: "tick", durationSec: Math.floor(c.elapsedMs / 1000) });
    dispatch({ type: "paused" });
  }, []);

  const resume = useCallback(() => {
    const c = capture.current;
    if (!c || c.recorder.state !== "paused") return;
    c.resumedAt = performance.now();
    c.recorder.resume();
    dispatch({ type: "resumed" });
  }, []);

  const stop = useCallback(() => {
    const c = capture.current;
    if (!c || c.recorder.state === "inactive") return;
    c.elapsedMs = elapsedMs(c);
    dispatch({ type: "tick", durationSec: Math.round(c.elapsedMs / 1000) });
    c.recorder.stop();
  }, []);

  const retryUpload = useCallback(() => {
    dispatch({ type: "retryUpload" });
    void sendAudio();
  }, [sendAudio]);

  const saveFile = useCallback(() => {
    const a = audio.current;
    if (!a) return;
    const url = URL.createObjectURL(a.blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${t.fileName}-${new Date().toISOString().slice(0, 10)}.${a.pathname.split(".").pop()}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }, [t.fileName]);

  const retryTranscript = useCallback(async () => {
    if (!transcriptId) return;
    const res = await retryTranscription(transcriptId).catch(() => ({ ok: false }));
    if (res.ok) dispatch({ type: "retryTranscript" });
  }, [transcriptId]);

  const remove = useCallback(async () => {
    if (!transcriptId || !window.confirm(t.confirmDeleteRecording)) return;
    const res = await deleteTranscript(transcriptId).catch(() => ({ ok: false }));
    if (!res.ok) return;
    if (!feedbackId) remembered.set(athleteId, null);
    dispatch({ type: "deleted" });
  }, [athleteId, feedbackId, transcriptId, t.confirmDeleteRecording]);

  // A new gesprek: pick up the recording this tab made for it before the page was
  // left or reloaded.
  useEffect(() => {
    if (feedbackId || initial) return;
    const id = remembered.get(athleteId);
    if (!id) return;
    let live = true;
    getUnlinkedTranscript(id, athleteId)
      .then((transcript) => {
        if (!live) return;
        if (transcript) dispatch({ type: "restored", transcript });
        else remembered.set(athleteId, null);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [athleteId, feedbackId, initial]);

  // An unlinked recording is dropped after a day. When the coach comes back to the
  // tab, or saves, make sure it is still there instead of showing one that is gone.
  useEffect(() => {
    if (feedbackId || !transcriptId || (phase !== "ready" && phase !== "transcriptFailed")) return;
    let live = true;
    const check = async () => {
      const res = await getTranscriptStatus(transcriptId).catch(() => undefined);
      if (!live || res !== null) return;
      remembered.set(athleteId, null);
      dispatch({ type: "deleted" });
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void check();
    };
    const form = field.current?.form;
    document.addEventListener("visibilitychange", onVisible);
    form?.addEventListener("submit", check);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", onVisible);
      form?.removeEventListener("submit", check);
    };
  }, [athleteId, feedbackId, phase, transcriptId]);

  // Follow the transcription until it is ready or failed.
  useEffect(() => {
    if (phase !== "transcribing" || !transcriptId) return;
    let live = true;
    const timer = setInterval(async () => {
      const res = await getTranscriptStatus(transcriptId).catch(() => undefined);
      if (!live || res === undefined) return;
      if (res === null) {
        if (!feedbackId) remembered.set(athleteId, null);
        dispatch({ type: "deleted" });
      } else if (res.status !== "transcribing") dispatch({ type: "status", ...res });
    }, POLL_MS);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [athleteId, feedbackId, phase, transcriptId]);

  // While the recording exists only in this tab: warn before leaving, and refuse a
  // save that would throw it away.
  useEffect(() => {
    if (!holdsUnsavedAudio(phase)) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (leaving.current) return;
      e.preventDefault();
      // Older Safari only asks when this is set.
      e.returnValue = "";
    };
    const onClick = (e: MouseEvent) => {
      const link = (e.target as HTMLElement).closest?.("a[href]");
      if (!link || link.getAttribute("target") === "_blank") return;
      if (!window.confirm(t.leaveConfirm)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    const onSubmit = (e: Event) => {
      if (phase === "uploadFailed") {
        if (window.confirm(t.saveLosesRecording)) return;
      } else {
        setRefused({ phase, text: phase === "uploading" ? t.waitForUpload : t.stopFirst });
      }
      e.preventDefault();
      e.stopPropagation();
    };
    const form = field.current?.form;
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    form?.addEventListener("submit", onSubmit, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
      form?.removeEventListener("submit", onSubmit, true);
    };
  }, [phase, t.leaveConfirm, t.saveLosesRecording, t.waitForUpload, t.stopFirst]);

  // The same for the back button and the back swipe, which no click or unload sees:
  // an extra history entry for this page takes the first "back", and the coach is
  // asked before a second one really leaves.
  const skipPops = useRef(0);
  useEffect(() => {
    if (!unsaved) return;
    const arm = () => window.history.pushState({ [BACK_GUARD]: true }, "", window.location.href);
    leaving.current = false;
    const onPopState = () => {
      if (skipPops.current > 0) {
        skipPops.current -= 1;
        return;
      }
      if (leaving.current) return;
      if (window.confirm(t.leaveConfirm)) {
        leaving.current = true;
        window.history.back();
      } else {
        arm();
      }
    };
    arm();
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("popstate", onPopState);
      // Still on the extra entry (the recording got uploaded): take it away again.
      if (!leaving.current && window.history.state?.[BACK_GUARD]) {
        skipPops.current += 1;
        window.history.back();
      }
    };
  }, [unsaved, t.leaveConfirm]);

  // The wake lock drops when the tab is hidden; take it again when it is back.
  useEffect(() => {
    if (phase !== "recording" && phase !== "paused") return;
    const onVisible = () => {
      const c = capture.current;
      if (!c || document.visibilityState !== "visible") return;
      void keepAwake(c, () => capture.current === c);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [phase]);

  // Leaving the page: let go of the microphone.
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      const c = capture.current;
      if (!c) return;
      c.recorder.onstop = null;
      if (c.recorder.state !== "inactive") c.recorder.stop();
      release(c);
      capture.current = null;
    };
  }, []);

  const api = useMemo<RecorderApi>(
    () => ({
      state,
      bars,
      notice: refused?.phase === phase ? refused.text : null,
      transcriptHref:
        feedbackId && transcriptId
          ? `/athletes/${athleteId}/feedback/${feedbackId}?view=transcript`
          : null,
      setLanguage: (language) => dispatch({ type: "setLanguage", language }),
      start,
      retryMic: () => dispatch({ type: "retryMic" }),
      pause,
      resume,
      stop,
      retryUpload,
      saveFile,
      retryTranscript,
      remove,
    }),
    [
      state, bars, refused, phase, feedbackId, transcriptId, athleteId,
      start, pause, resume, stop, retryUpload, saveFile, retryTranscript, remove,
    ],
  );

  return (
    <RecorderContext.Provider value={api}>
      <input ref={field} type="hidden" name="transcriptId" value={transcriptId ?? ""} />
      {children}
    </RecorderContext.Provider>
  );
}

function useRecorder(): RecorderApi {
  const api = useContext(RecorderContext);
  if (!api) throw new Error("Recorder views need a RecorderProvider");
  return api;
}

// ── Views ─────────────────────────────────────────────────────────────────────

type Size = "card" | "phone";

function button(size: Size, tone: "black" | "ground", className?: string) {
  return cn(
    "inline-flex flex-none items-center justify-center gap-2 font-semibold whitespace-nowrap disabled:opacity-50",
    size === "card" ? "h-9 rounded-full px-[18px]" : "h-12 rounded-[14px] px-4 text-[17px]",
    tone === "black" ? "bg-primary text-primary-foreground" : "bg-ground text-foreground",
    FOCUS,
    className,
  );
}

const textButton = cn("inline-flex min-h-11 items-center font-semibold underline underline-offset-2 lg:min-h-9", FOCUS);
const redTextButton = cn("inline-flex min-h-11 items-center text-destructive lg:min-h-9", FOCUS);
const meta = "text-muted-foreground tabular-nums";

function WarningIcon() {
  return (
    <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-none">
      <path d="M12 3 2 20h20L12 3zM12 10v4M12 17v.5" />
    </svg>
  );
}

function MicIcon({ off }: { off?: boolean }) {
  return (
    <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-none">
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v4" />
      {off ? <path d="M3 3l18 18" /> : null}
    </svg>
  );
}

function Levels({ bars, size }: { bars: number[]; size: Size }) {
  const max = size === "card" ? 32 : 40;
  return (
    <div aria-hidden className="flex items-center justify-between" style={{ height: max }}>
      {bars.map((v, i) => (
        <span
          // The bars are a fixed-length window; position is their identity.
          key={i}
          className={cn("rounded-sm bg-foreground", size === "card" ? "w-[3px]" : "w-1")}
          style={{ height: Math.max(3, Math.round(v * max)) }}
        />
      ))}
    </div>
  );
}

function Progress({ label, value }: { label: string; value?: number }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      className="h-1.5 overflow-hidden rounded-full bg-track"
    >
      <div
        className={cn("h-full rounded-full bg-foreground", value === undefined && "w-1/3 animate-pulse")}
        style={value === undefined ? undefined : { width: `${value}%` }}
      />
    </div>
  );
}

function RecorderBody({ size }: { size: Size }) {
  const t = useMessages().feedback.recorder;
  const r = useRecorder();
  const { state } = r;
  const length = clock(state.durationSec);
  const speakers =
    state.speakerCount === 1 ? t.speakerOne : t.speakers.replace("{n}", String(state.speakerCount ?? 0));
  const actions = cn("flex gap-2", size === "phone" && "gap-2.5");
  const failedHead = "flex items-center gap-2 font-semibold text-destructive";
  const notice = r.notice ? (
    <p role="alert" className="text-destructive">
      {r.notice}
    </p>
  ) : null;

  switch (state.phase) {
    case "idle":
      return (
        <>
          <div className="flex items-center gap-3">
            {size === "phone" ? (
              <span aria-hidden className="flex size-11 flex-none items-center justify-center rounded-full bg-ground">
                <MicIcon />
              </span>
            ) : null}
            <span className="font-semibold">{t.title}</span>
          </div>
          <SegmentedChoice
            label={t.language}
            options={TRANSCRIPT_LANGUAGES.map((value) => ({ value, label: t.languages[value] }))}
            value={state.language}
            onChange={r.setLanguage}
            className="!grid auto-cols-fr grid-flow-col"
          />
          <button type="button" onClick={r.start} className={button(size, "black", "w-full")}>
            <span aria-hidden className="size-2.5 rounded-full bg-[#ff5a4d]" />
            {t.start}
          </button>
        </>
      );
    case "denied":
      return (
        <>
          <div className={failedHead}>
            <MicIcon off />
            {t.denied}
          </div>
          <p className="text-muted-foreground">{t.deniedHelp}</p>
          <button type="button" onClick={r.retryMic} className={button(size, "ground", size === "card" ? "self-start" : "w-full")}>
            {t.retry}
          </button>
        </>
      );
    case "recording":
    case "paused": {
      const paused = state.phase === "paused";
      return (
        <>
          <div className={cn("flex justify-between gap-3", size === "card" ? "items-center" : "flex-col")}>
            <span
              role="status"
              className={cn("flex items-center gap-2 font-semibold", paused ? "text-muted-foreground" : "text-destructive")}
            >
              <span
                aria-hidden
                className={cn("size-2.5 rounded-full", paused ? "border-2 border-muted-foreground" : "bg-destructive")}
              />
              {paused ? t.paused : t.recording}
            </span>
            <span
              className={cn(
                "font-bold tabular-nums",
                size === "card" ? "text-[22px] leading-7" : "text-[44px] leading-[52px] tracking-[-0.02em]",
                paused && "text-muted-foreground",
              )}
            >
              {length}
            </span>
          </div>
          {paused ? (
            <div aria-hidden className={cn("flex items-center", size === "card" ? "h-8" : "h-10")}>
              <span className="h-1 w-full rounded-sm bg-track" />
            </div>
          ) : (
            <Levels bars={size === "card" ? r.bars : r.bars.slice(-32)} size={size} />
          )}
          <div className={actions}>
            <button type="button" onClick={paused ? r.resume : r.pause} className={button(size, "ground", "flex-1")}>
              {paused ? t.resume : t.pause}
            </button>
            <button type="button" onClick={r.stop} className={button(size, "black", "flex-1")}>
              {t.stop}
            </button>
          </div>
          {notice}
        </>
      );
    }
    case "uploading":
      return (
        <>
          <div className="flex items-baseline justify-between gap-3">
            <span role="status" className="font-semibold">
              {t.uploading}
            </span>
            <span className={meta}>{state.progress}%</span>
          </div>
          <Progress label={t.uploading} value={state.progress} />
          {notice}
        </>
      );
    case "uploadFailed":
      return (
        <>
          <div role="alert" className={failedHead}>
            <WarningIcon />
            {t.uploadFailed}
          </div>
          <p className="text-muted-foreground">
            {(size === "card" ? t.uploadFailedHelp : t.uploadFailedHelpPhone).replace("{length}", length)}
          </p>
          <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-2", size === "phone" && "flex-col items-stretch")}>
            <button type="button" onClick={r.retryUpload} className={button(size, "black")}>
              {t.retry}
            </button>
            <button type="button" onClick={r.saveFile} className={cn(textButton, size === "phone" && "self-center")}>
              {t.saveFile}
            </button>
          </div>
        </>
      );
    case "transcribing":
      return (
        <>
          <div className="flex items-baseline justify-between gap-3">
            <span role="status" className="font-semibold">
              {t.transcribing}
            </span>
            <span className={meta}>{length}</span>
          </div>
          <Progress label={t.transcribing} />
        </>
      );
    case "transcriptFailed":
      return (
        <>
          <div role="alert" className={failedHead}>
            <WarningIcon />
            {t.transcriptFailed}
          </div>
          <p className="text-muted-foreground">{t.transcriptFailedHelp.replace("{length}", length)}</p>
          <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-2", size === "phone" && "flex-col items-stretch")}>
            <button type="button" onClick={r.retryTranscript} className={button(size, "black")}>
              {t.retry}
            </button>
            <button type="button" onClick={r.remove} className={cn(redTextButton, size === "phone" && "self-center")}>
              {t.deleteRecording}
            </button>
          </div>
        </>
      );
    case "ready":
      return (
        <>
          <div className="flex items-center gap-2">
            <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="flex-none stroke-done">
              <circle cx="12" cy="12" r="9" />
              <path d="m8 12 3 3 5-6" />
            </svg>
            <span role="status" className="flex-1 font-semibold">
              {t.ready}
            </span>
            <span className={meta}>
              {length} · {speakers}
            </span>
          </div>
          {r.transcriptHref ? (
            <a
              href={r.transcriptHref}
              target="_blank"
              rel="noopener"
              className={cn("flex min-h-11 items-center justify-between font-semibold underline underline-offset-2 lg:min-h-9", FOCUS)}
            >
              {t.view}
              <Chevron />
            </a>
          ) : null}
        </>
      );
  }
}

/** The recorder as its own white card: above the side sheet, from `lg`. */
export function RecorderCard({ className }: { className?: string }) {
  const t = useMessages().feedback.recorder;
  return (
    <section aria-label={t.group} className={cn("flex flex-none flex-col gap-3 rounded-3xl bg-card p-5", className)}>
      <RecorderBody size="card" />
    </section>
  );
}

/**
 * The recorder as a group in the main column (phone and tablet), with a bar that
 * stays at the top of the screen while a recording runs and the group is scrolled away.
 */
export function RecorderGroup({ className }: { className?: string }) {
  const t = useMessages().feedback.recorder;
  const r = useRecorder();
  const group = useRef<HTMLDivElement>(null);
  const [away, setAway] = useState(false);
  const { phase } = r.state;
  const live = phase === "recording" || phase === "paused";

  useEffect(() => {
    const el = group.current;
    if (!el || !live) return;
    const observer = new IntersectionObserver(([entry]) => setAway(!entry.isIntersecting));
    observer.observe(el);
    return () => {
      observer.disconnect();
      setAway(false);
    };
  }, [live]);

  return (
    <div ref={group} className={className}>
      <Group heading={t.group}>
        <Surface className="flex flex-col gap-3.5">
          <RecorderBody size="phone" />
        </Surface>
      </Group>
      {live && away ? (
        <div className="fixed top-0 right-0 left-0 z-40 flex items-center gap-2.5 border-b border-hairline bg-card px-4 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-2 md:left-62 print:hidden">
          <span
            aria-hidden
            className={cn("size-2.5 flex-none rounded-full", phase === "paused" ? "border-2 border-muted-foreground" : "bg-destructive")}
          />
          <span className="text-xl leading-7 font-bold tabular-nums">{clock(r.state.durationSec)}</span>
          <span className="flex-1 text-[13px] leading-[18px] text-muted-foreground">
            {phase === "paused" ? t.paused : t.recording}
          </span>
          <button
            type="button"
            aria-label={phase === "paused" ? t.resume : t.pause}
            onClick={phase === "paused" ? r.resume : r.pause}
            className={cn("flex size-11 flex-none items-center justify-center rounded-full bg-ground", FOCUS)}
          >
            <svg aria-hidden width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d={phase === "paused" ? "M5 3l8 5-8 5z" : "M5 3v10M11 3v10"} />
            </svg>
          </button>
          <button type="button" onClick={r.stop} className={cn("h-11 flex-none rounded-full bg-primary px-[18px] font-semibold text-primary-foreground", FOCUS)}>
            {t.stop}
          </button>
        </div>
      ) : null}
    </div>
  );
}
