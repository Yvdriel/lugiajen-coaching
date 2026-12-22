import { describe, expect, it } from "vitest";
import {
  holdsUnsavedAudio,
  initialRecorderState,
  type RecorderEvent,
  type RecorderState,
  recorderReducer,
} from "./recorder-state";

const run = (events: RecorderEvent[], from: RecorderState = initialRecorderState(null)) =>
  events.reduce(recorderReducer, from);

describe("recorder state", () => {
  it("starts idle in Dutch, or where the gesprek's transcript stands", () => {
    expect(initialRecorderState(null)).toMatchObject({ phase: "idle", language: "nl", transcriptId: null });
    expect(
      initialRecorderState({ id: "t1", status: "ready", language: "en", durationSec: 1902, speakerCount: 3 }),
    ).toMatchObject({ phase: "ready", language: "en", durationSec: 1902, transcriptId: "t1", speakerCount: 3 });
    expect(
      initialRecorderState({ id: "t1", status: "failed", language: "nl", durationSec: 5, speakerCount: 0 }).phase,
    ).toBe("transcriptFailed");
    expect(
      initialRecorderState({ id: "t1", status: "transcribing", language: "nl", durationSec: 5, speakerCount: 0 }).phase,
    ).toBe("transcribing");
  });

  it("walks the whole flow: record, pause, resume, stop, upload, transcript", () => {
    const state = run([
      { type: "setLanguage", language: "en" },
      { type: "started" },
      { type: "tick", durationSec: 12 },
      { type: "paused" },
      { type: "tick", durationSec: 99 }, // no ticks while paused
      { type: "resumed" },
      { type: "tick", durationSec: 30 },
      { type: "stopped" },
      { type: "uploadProgress", progress: 61.6 },
    ]);
    expect(state).toMatchObject({ phase: "uploading", language: "en", durationSec: 30, progress: 62 });

    const done = run(
      [
        { type: "uploaded", transcriptId: "t1" },
        { type: "status", status: "ready", speakerCount: 3 },
      ],
      state,
    );
    expect(done).toMatchObject({ phase: "ready", transcriptId: "t1", speakerCount: 3, progress: 100 });
  });

  it("gives a new gesprek back the recording this tab made before", () => {
    const earlier = { id: "t1", status: "ready", language: "en", durationSec: 1902, speakerCount: 3 } as const;
    expect(run([{ type: "restored", transcript: earlier }])).toMatchObject({
      phase: "ready",
      language: "en",
      durationSec: 1902,
      transcriptId: "t1",
    });
    // Not over a recording that has started in the meantime.
    const recording = run([{ type: "started" }]);
    expect(recorderReducer(recording, { type: "restored", transcript: earlier })).toBe(recording);
  });

  it("blocks the microphone, then lets the coach try again", () => {
    expect(run([{ type: "denied" }]).phase).toBe("denied");
    expect(run([{ type: "denied" }, { type: "retryMic" }]).phase).toBe("idle");
  });

  it("keeps the recording through a failed upload and retries it", () => {
    const failed = run([{ type: "started" }, { type: "stopped" }, { type: "uploadFailed" }]);
    expect(failed.phase).toBe("uploadFailed");
    const retried = recorderReducer(failed, { type: "retryUpload" });
    expect(retried).toMatchObject({ phase: "uploading", progress: 0 });
  });

  it("retries or deletes a failed transcript", () => {
    const failed = run([
      { type: "started" },
      { type: "stopped" },
      { type: "uploaded", transcriptId: "t1" },
      { type: "status", status: "failed", speakerCount: 0 },
    ]);
    expect(failed.phase).toBe("transcriptFailed");
    expect(recorderReducer(failed, { type: "retryTranscript" }).phase).toBe("transcribing");
    expect(recorderReducer(failed, { type: "deleted" })).toMatchObject({ phase: "idle", transcriptId: null });
  });

  it("stops straight from a pause", () => {
    expect(run([{ type: "started" }, { type: "paused" }, { type: "stopped" }]).phase).toBe("uploading");
  });

  it("ignores events that do not fit the phase", () => {
    const idle = initialRecorderState(null);
    for (const event of [
      { type: "paused" },
      { type: "resumed" },
      { type: "stopped" },
      { type: "uploadFailed" },
      { type: "uploaded", transcriptId: "t1" },
      { type: "status", status: "ready", speakerCount: 2 },
      { type: "retryTranscript" },
      { type: "deleted" },
    ] satisfies RecorderEvent[]) {
      expect(recorderReducer(idle, event)).toBe(idle);
    }
    // Stop is final: a finished recording cannot start again, and the language is fixed.
    const ready = initialRecorderState({ id: "t1", status: "ready", language: "nl", durationSec: 9, speakerCount: 2 });
    expect(recorderReducer(ready, { type: "started" })).toBe(ready);
    expect(recorderReducer(ready, { type: "setLanguage", language: "en" })).toBe(ready);
  });

  it("knows when leaving the page would lose the recording", () => {
    expect((["recording", "paused", "uploading", "uploadFailed"] as const).every(holdsUnsavedAudio)).toBe(true);
    expect(
      (["idle", "denied", "transcribing", "transcriptFailed", "ready"] as const).some(holdsUnsavedAudio),
    ).toBe(false);
  });
});
