import { beforeEach, describe, expect, it, vi } from "vitest";

// `startTranscription` with its I/O edges mocked: who may register which recording,
// and that registering the same recording twice starts one run.
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession: async () => ({}) } } }));
vi.mock("@/lib/queries/athletes", () => ({ getAthleteById: vi.fn() }));
vi.mock("@/lib/queries/feedback", () => ({ getFeedbackById: vi.fn() }));
vi.mock("@/lib/queries/transcripts", () => ({
  getTranscriptByFeedbackId: vi.fn(),
  getTranscriptById: vi.fn(),
}));
vi.mock("./mistral", () => ({ transcriptionConfigured: () => true }));
vi.mock("./run", () => ({ deleteAudio: vi.fn(), runTranscription: vi.fn() }));

const inserted: Record<string, unknown>[] = [];
let insertReturns: { id: string }[] = [];
vi.mock("@/lib/db", () => ({
  db: {
    insert: () => ({
      values: (v: Record<string, unknown>) => {
        inserted.push(v);
        return { onConflictDoNothing: () => ({ returning: async () => insertReturns }) };
      },
    }),
  },
}));

import { after } from "next/server";
import { getAthleteById } from "@/lib/queries/athletes";
import { getFeedbackById } from "@/lib/queries/feedback";
import { getTranscriptByFeedbackId, getTranscriptById } from "@/lib/queries/transcripts";
import { startTranscription } from "./actions";
import { audioPathname } from "./segments";

const ATHLETE = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";
const RECORDING = "00000000-0000-4000-8000-000000000003";
const GESPREK = "00000000-0000-4000-8000-000000000004";

const start = (over: Partial<Parameters<typeof startTranscription>[0]> = {}) =>
  startTranscription({
    athleteId: ATHLETE,
    feedbackId: null,
    pathname: audioPathname(ATHLETE, RECORDING, "audio/webm"),
    language: "nl",
    durationSec: 1800,
    ...over,
  });

beforeEach(() => {
  vi.clearAllMocks();
  inserted.length = 0;
  insertReturns = [{ id: RECORDING }];
  vi.mocked(getAthleteById).mockResolvedValue({ id: ATHLETE } as never);
  vi.mocked(getFeedbackById).mockResolvedValue({ id: GESPREK, athleteId: ATHLETE } as never);
  vi.mocked(getTranscriptById).mockResolvedValue(null);
  vi.mocked(getTranscriptByFeedbackId).mockResolvedValue(null);
});

describe("startTranscription", () => {
  it("registers the recording under the id in its pathname and starts one run", async () => {
    expect(await start()).toEqual({ ok: true, id: RECORDING });
    expect(inserted).toHaveLength(1);
    expect(inserted[0]).toMatchObject({ id: RECORDING, athleteId: ATHLETE, feedbackId: null });
    expect(after).toHaveBeenCalledTimes(1);
  });

  it("answers a second call for the same recording with the first registration", async () => {
    vi.mocked(getTranscriptById).mockResolvedValue({
      id: RECORDING,
      athleteId: ATHLETE,
      feedbackId: null,
    } as never);
    expect(await start()).toEqual({ ok: true, id: RECORDING });
    expect(inserted).toHaveLength(0);
    expect(after).not.toHaveBeenCalled();
  });

  it("does the same inside a saved gesprek, where the first call already took its one recording", async () => {
    const row = { id: RECORDING, athleteId: ATHLETE, feedbackId: GESPREK } as never;
    vi.mocked(getTranscriptById).mockResolvedValue(row);
    vi.mocked(getTranscriptByFeedbackId).mockResolvedValue(row);
    expect(await start({ feedbackId: GESPREK })).toEqual({ ok: true, id: RECORDING });
    expect(after).not.toHaveBeenCalled();
  });

  it("reports the other call's row when both insert at once", async () => {
    insertReturns = [];
    vi.mocked(getTranscriptById)
      .mockResolvedValueOnce(null)
      .mockResolvedValue({ id: RECORDING, athleteId: ATHLETE, feedbackId: null } as never);
    expect(await start()).toEqual({ ok: true, id: RECORDING });
    expect(after).not.toHaveBeenCalled();
  });

  it("refuses a second recording for a gesprek that has one", async () => {
    vi.mocked(getTranscriptByFeedbackId).mockResolvedValue({ id: "another" } as never);
    expect(await start({ feedbackId: GESPREK })).toEqual({ ok: false });
    expect(inserted).toHaveLength(0);
  });

  it("refuses a recording of another athlete, and an id another athlete's recording has", async () => {
    expect(await start({ pathname: audioPathname(OTHER, RECORDING, "audio/webm") })).toEqual({ ok: false });
    vi.mocked(getTranscriptById).mockResolvedValue({
      id: RECORDING,
      athleteId: OTHER,
      feedbackId: null,
    } as never);
    insertReturns = [];
    expect(await start()).toEqual({ ok: false });
    expect(after).not.toHaveBeenCalled();
  });
});
