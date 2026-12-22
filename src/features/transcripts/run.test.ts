// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

// One transcription run with storage, the transcriber and the database mocked: what
// happens to the row and to the audio in each outcome.
vi.mock("@vercel/blob", () => ({ del: vi.fn(), get: vi.fn(), list: vi.fn() }));
vi.mock("./mistral", () => ({ transcribeAudio: vi.fn() }));

const selects: unknown[][] = [];
const updates: Record<string, unknown>[] = [];
vi.mock("@/lib/db", () => {
  // `select().from(t)` is awaited as is, or after `.where()`.
  const rows = () => {
    const result = selects.shift() ?? [];
    return Object.assign(Promise.resolve(result), { where: async () => result });
  };
  return {
    db: {
      select: () => ({ from: rows }),
      update: () => ({
        set: (v: Record<string, unknown>) => {
          updates.push(v);
          return { where: async () => undefined };
        },
      }),
    },
  };
});

import { del, get } from "@vercel/blob";
import { transcribeAudio } from "./mistral";
import { runTranscription } from "./run";

const PATH = "gesprek-audio/a/b.webm";
const ROW = { id: "t1", athleteId: "a", status: "transcribing", language: "nl", audioPathname: PATH };

beforeEach(() => {
  vi.clearAllMocks();
  updates.length = 0;
  selects.length = 0;
  selects.push([ROW], [{ name: "Unsu" }], [{ firstName: "Milan" }]);
  vi.mocked(get).mockResolvedValue({
    statusCode: 200,
    stream: new Blob(["audio"]).stream(),
    blob: { contentType: "audio/webm" },
  } as never);
});

describe("runTranscription", () => {
  it("stores the text and then deletes the audio", async () => {
    vi.mocked(transcribeAudio).mockResolvedValue([
      { text: "Fijn dat jullie er zijn.", start: 0, end: 1, speaker_id: "speaker_1" },
    ]);
    await runTranscription("t1");
    expect(updates).toEqual([
      expect.objectContaining({ status: "ready", audioPathname: null, segments: [expect.anything()] }),
    ]);
    expect(del).toHaveBeenCalledWith(PATH);
  });

  it("fails an empty result and keeps the audio for a retry", async () => {
    vi.mocked(transcribeAudio).mockResolvedValue([{ text: "  ", start: 0, end: 1 }]);
    await runTranscription("t1");
    expect(updates).toEqual([{ status: "failed" }]);
    expect(del).not.toHaveBeenCalled();
  });

  it("fails and keeps the audio when the transcriber gives up or errors", async () => {
    vi.mocked(transcribeAudio).mockRejectedValue(new DOMException("timed out", "TimeoutError"));
    await runTranscription("t1");
    expect(updates).toEqual([{ status: "failed" }]);
    expect(del).not.toHaveBeenCalled();
    expect(vi.mocked(transcribeAudio).mock.calls[0]?.[0].signal).toBeInstanceOf(AbortSignal);
  });

  it("leaves a row alone that is not waiting for a run", async () => {
    selects.length = 0;
    selects.push([{ ...ROW, status: "ready", audioPathname: null }]);
    await runTranscription("t1");
    expect(get).not.toHaveBeenCalled();
    expect(updates).toEqual([]);
  });
});
