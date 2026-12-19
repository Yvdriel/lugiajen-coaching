import { beforeEach, describe, expect, it, vi } from "vitest";

// The write core (parseWrite + applyWrite) is private to a "use server" file, so
// it is exercised through the two public actions with the I/O edges mocked.
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession: async () => ({}) } },
}));
vi.mock("@/lib/rate-limit", () => ({
  prepareRateLimiter: { check: () => ({ ok: true }) },
}));
vi.mock("@/features/athletes/consent", () => ({
  isPortalBlocked: () => false,
}));
vi.mock("@/lib/queries/athletes", () => ({
  getAthleteById: vi.fn(),
  getAthleteByViewToken: vi.fn(),
}));
vi.mock("@/lib/queries/training", () => ({
  deleteLearning: vi.fn(),
  getBlockOwner: vi.fn(),
  getSessionById: vi.fn(),
  setSessionLogged: vi.fn(),
  setSessionSkipped: vi.fn(),
  updateBlock: vi.fn(),
  updateSessionAthleteNotes: vi.fn(),
  upsertTimings: vi.fn(),
}));

import { getAthleteById, getAthleteByViewToken } from "@/lib/queries/athletes";
import {
  getBlockOwner,
  getSessionById,
  setSessionLogged,
  setSessionSkipped,
  updateBlock,
} from "@/lib/queries/training";
import { portalTrainingWrite, trainingWrite } from "./actions";

const ATHLETE = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";
const ID = "00000000-0000-4000-8000-000000000003";
const TOKEN = "00000000-0000-4000-8000-000000000004";

const form = (fields: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries({
    athleteId: ATHLETE,
    id: ID,
    ...fields,
  }))
    fd.set(k, v);
  return fd;
};
const write = (fields: Record<string, string>) =>
  trainingWrite({ ok: true }, form(fields));
const sessionOn = (date: string, athleteId = ATHLETE) =>
  vi
    .mocked(getSessionById)
    .mockResolvedValue({ id: ID, athleteId, date } as never);

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-09-18T12:00:00Z"));
  const athlete = { id: ATHLETE, viewToken: TOKEN } as never;
  vi.mocked(getAthleteById).mockResolvedValue(athlete);
  vi.mocked(getAthleteByViewToken).mockResolvedValue(athlete);
  vi.mocked(getBlockOwner).mockResolvedValue({
    sessionId: "s",
    athleteId: ATHLETE,
    rounds: 1,
  });
});

describe("logSession", () => {
  it("logs and unlogs a session on or before today", async () => {
    sessionOn("2026-09-18");
    expect(await write({ kind: "logSession", logged: "true" })).toEqual({
      ok: true,
    });
    expect(setSessionLogged).toHaveBeenLastCalledWith(ID, true);
    expect(await write({ kind: "logSession", logged: "false" })).toEqual({
      ok: true,
    });
    expect(setSessionLogged).toHaveBeenLastCalledWith(ID, false);
  });

  it("logs a Sunday session from the Saturday before, not earlier", async () => {
    vi.setSystemTime(new Date("2026-09-19T12:00:00Z")); // Saturday
    for (const date of ["2026-09-19", "2026-09-20"]) {
      sessionOn(date);
      expect(await write({ kind: "logSession", logged: "true" })).toEqual({
        ok: true,
      });
    }
    expect(setSessionLogged).toHaveBeenCalledTimes(2);
    vi.setSystemTime(new Date("2026-09-18T12:00:00Z")); // Friday
    for (const date of ["2026-09-19", "2026-09-20"]) {
      sessionOn(date);
      expect(await write({ kind: "logSession", logged: "true" })).toEqual({
        ok: false,
        message: "Deze training is nog niet geweest.",
      });
    }
    expect(setSessionLogged).toHaveBeenCalledTimes(2);
  });

  it("rejects logging a future session but still allows unlogging it", async () => {
    sessionOn("2026-09-21");
    expect(await write({ kind: "logSession", logged: "true" })).toEqual({
      ok: false,
      message: "Deze training is nog niet geweest.",
    });
    expect(setSessionLogged).not.toHaveBeenCalled();
    expect(await write({ kind: "logSession", logged: "false" })).toEqual({
      ok: true,
    });
    expect(setSessionLogged).toHaveBeenCalledWith(ID, false);
  });

  it("rejects another athlete's session", async () => {
    sessionOn("2026-09-18", OTHER);
    expect(await write({ kind: "logSession", logged: "true" })).toEqual({
      ok: false,
      message: "Niet gevonden.",
    });
    expect(setSessionLogged).not.toHaveBeenCalled();
  });

  it("works from the portal", async () => {
    sessionOn("2026-09-17");
    const r = await portalTrainingWrite(
      TOKEN,
      { ok: true },
      form({ kind: "logSession", logged: "true" }),
    );
    expect(r).toEqual({ ok: true });
    expect(setSessionLogged).toHaveBeenCalledWith(ID, true);
  });
});

describe("logBlock", () => {
  it("writes reps and skipped in one update", async () => {
    await write({ kind: "logBlock", reps: "", skipped: "false" });
    expect(updateBlock).toHaveBeenLastCalledWith(ID, {
      skipped: false,
      actualReps: null,
    });
    await write({ kind: "logBlock", reps: "7", skipped: "false" });
    expect(updateBlock).toHaveBeenLastCalledWith(ID, {
      skipped: false,
      actualReps: 7,
    });
    await write({ kind: "logBlock", reps: "", skipped: "true" });
    expect(updateBlock).toHaveBeenLastCalledWith(ID, {
      skipped: true,
      actualReps: null,
    });
    expect(updateBlock).toHaveBeenCalledTimes(3);
  });

  it("logs rounds, not reps, on a block planned in rounds", async () => {
    vi.mocked(getBlockOwner).mockResolvedValue({ sessionId: "s", athleteId: ATHLETE, rounds: 2 });
    await write({ kind: "logBlock", reps: "1", skipped: "false" });
    expect(updateBlock).toHaveBeenLastCalledWith(ID, { skipped: false, actualRounds: 1 });
    await write({ kind: "actualReps", reps: "" });
    expect(updateBlock).toHaveBeenLastCalledWith(ID, { actualRounds: null });
  });

  it("rejects out-of-range reps and another athlete's block", async () => {
    expect(
      await write({ kind: "logBlock", reps: "100", skipped: "false" }),
    ).toEqual({
      ok: false,
      message: "Ongeldige invoer.",
    });
    vi.mocked(getBlockOwner).mockResolvedValue({
      sessionId: "s",
      athleteId: OTHER,
      rounds: 1,
    });
    expect(
      await write({ kind: "logBlock", reps: "3", skipped: "false" }),
    ).toEqual({
      ok: false,
      message: "Niet gevonden.",
    });
    expect(updateBlock).not.toHaveBeenCalled();
  });
});

describe("existing kinds", () => {
  it("skipBlock and actualReps still touch only their own column", async () => {
    await write({ kind: "skipBlock", skipped: "true" });
    expect(updateBlock).toHaveBeenLastCalledWith(ID, { skipped: true });
    await write({ kind: "actualReps", reps: "5" });
    expect(updateBlock).toHaveBeenLastCalledWith(ID, { actualReps: 5 });
    await write({ kind: "actualReps", reps: "" });
    expect(updateBlock).toHaveBeenLastCalledWith(ID, { actualReps: null });
  });

  it("skipSession still goes through setSessionSkipped", async () => {
    sessionOn("2026-09-19");
    expect(await write({ kind: "skipSession", skipped: "true" })).toEqual({
      ok: true,
    });
    expect(setSessionSkipped).toHaveBeenCalledWith(ID, true);
  });
});
