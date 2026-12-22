import { describe, expect, it } from "vitest";
import {
  athleteOfAudioPath,
  audioPathname,
  clock,
  idOfAudioPath,
  settledStatus,
  speakerNamer,
  speakerStats,
  toPlainText,
  strayAudio,
  toTurns,
  TRANSCRIBE_BUDGET_MS,
  TRANSCRIBE_TIMEOUT_MS,
} from "./segments";

// The shape Mistral returned for the test conversation (2026-12-18).
const RAW = [
  { text: "Fijn dat jullie er zijn.", start: 0.1, end: 1.1, speaker_id: "speaker_1" },
  { text: " Milan, waar ben je trots op?", start: 1.4, end: 4.7, speaker_id: "speaker_1" },
  { text: " Dat de sprong nu lukt.", start: 5.3, end: 7.9, speaker_id: "speaker_2" },
  { text: "  ", start: 7.9, end: 8.0, speaker_id: "speaker_2" },
  { text: " Thuis is hij rustiger.", start: 17.8, end: 20.2, speaker_id: "speaker_3" },
  { text: " Mooi om te horen.", start: 23.3, end: 24.1, speaker_id: "speaker_1" },
];

describe("toTurns", () => {
  it("joins consecutive segments of one speaker and trims the text", () => {
    expect(toTurns(RAW)).toEqual([
      { start: 0.1, end: 4.7, speaker: "speaker_1", text: "Fijn dat jullie er zijn. Milan, waar ben je trots op?" },
      { start: 5.3, end: 7.9, speaker: "speaker_2", text: "Dat de sprong nu lukt." },
      { start: 17.8, end: 20.2, speaker: "speaker_3", text: "Thuis is hij rustiger." },
      { start: 23.3, end: 24.1, speaker: "speaker_1", text: "Mooi om te horen." },
    ]);
  });

  it("keeps segments without a speaker id under one unknown speaker", () => {
    const turns = toTurns([
      { text: "Een.", start: 0, end: 1 },
      { text: "Twee.", start: 1, end: 2, speaker_id: null },
    ]);
    expect(turns).toEqual([{ start: 0, end: 2, speaker: "speaker_0", text: "Een. Twee." }]);
  });

  it("returns nothing for silence", () => {
    expect(toTurns([])).toEqual([]);
  });
});

describe("speakers", () => {
  const turns = toTurns(RAW);

  it("lists speakers by first appearance with their talk time", () => {
    expect(speakerStats(turns)).toEqual([
      { id: "speaker_1", seconds: 5 },
      { id: "speaker_2", seconds: 3 },
      { id: "speaker_3", seconds: 2 },
    ]);
  });

  it("names a speaker by the coach's pick, else by number", () => {
    const nameOf = speakerNamer(turns, { speaker_1: "Coach", speaker_3: "  " }, (n) => `Spreker ${n}`);
    expect(nameOf("speaker_1")).toBe("Coach");
    expect(nameOf("speaker_2")).toBe("Spreker 2");
    expect(nameOf("speaker_3")).toBe("Spreker 3");
    expect(nameOf("speaker_9")).toBe("Spreker 4");
  });

  it("writes the transcript as one named turn per line", () => {
    const nameOf = speakerNamer(turns, { speaker_1: "Coach", speaker_2: "Milan" }, (n) => `Spreker ${n}`);
    expect(toPlainText(turns.slice(0, 2), nameOf)).toBe(
      "Coach: Fijn dat jullie er zijn. Milan, waar ben je trots op?\nMilan: Dat de sprong nu lukt.",
    );
  });
});

describe("clock", () => {
  it("formats seconds", () => {
    expect(clock(7)).toBe("0:07");
    expect(clock(767)).toBe("12:47");
    expect(clock(1902.9)).toBe("31:42");
    expect(clock(3725)).toBe("1:02:05");
    expect(clock(-3)).toBe("0:00");
  });
});

describe("settledStatus", () => {
  const now = new Date("2026-12-18T12:00:00Z");
  const ago = (ms: number) => new Date(now.getTime() - ms);

  it("keeps a fresh transcription running", () => {
    expect(settledStatus({ status: "transcribing", updatedAt: ago(60_000) }, now)).toBe("transcribing");
  });

  it("fails a transcription that went quiet", () => {
    expect(settledStatus({ status: "transcribing", updatedAt: ago(TRANSCRIBE_TIMEOUT_MS + 1) }, now)).toBe("failed");
  });

  it("leaves finished rows alone, however old", () => {
    expect(settledStatus({ status: "ready", updatedAt: ago(9e9) }, now)).toBe("ready");
  });
});

describe("audio pathname", () => {
  const athlete = "0b7c2f2e-1c1a-4a53-9a55-0a4d3f6f1b11";
  const id = "5d0e3c61-7f0b-4a6e-8a52-0d0f8a4f2c22";

  it("round-trips the athlete", () => {
    expect(athleteOfAudioPath(audioPathname(athlete, id, "audio/webm;codecs=opus"))).toBe(athlete);
    expect(audioPathname(athlete, id, "audio/mp4")).toBe(`gesprek-audio/${athlete}/${id}.m4a`);
  });

  it("rejects paths that are not a recording", () => {
    expect(athleteOfAudioPath(`gesprek-audio/${athlete}/../secrets.webm`)).toBeNull();
    expect(athleteOfAudioPath(`other/${athlete}/${id}.webm`)).toBeNull();
    expect(athleteOfAudioPath(`gesprek-audio/${athlete}/${id}.exe`)).toBeNull();
    expect(idOfAudioPath(`gesprek-audio/${athlete}/${id}.exe`)).toBeNull();
  });

  it("gives the transcript the id in the path, so a second registration finds the first", () => {
    expect(idOfAudioPath(audioPathname(athlete, id, "audio/mp4"))).toBe(id);
    expect(idOfAudioPath(audioPathname(athlete, id.toUpperCase(), "audio/webm"))).toBe(id);
    expect(athleteOfAudioPath(audioPathname(athlete.toUpperCase(), id, "audio/webm"))).toBe(athlete);
  });
});

describe("stray audio", () => {
  const now = new Date("2026-12-22T08:00:00Z");
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 60 * 60 * 1000);
  const dayAgo = hoursAgo(24);

  it("is audio no transcript points at, once it is a day old", () => {
    const blobs = [
      { pathname: "gesprek-audio/a/kept-for-retry.webm", uploadedAt: hoursAgo(72) },
      { pathname: "gesprek-audio/a/never-registered.webm", uploadedAt: hoursAgo(25) },
      { pathname: "gesprek-audio/a/still-uploading.webm", uploadedAt: hoursAgo(1) },
    ];
    expect(strayAudio(blobs, new Set(["gesprek-audio/a/kept-for-retry.webm"]), dayAgo)).toEqual([
      "gesprek-audio/a/never-registered.webm",
    ]);
    expect(strayAudio([], new Set(), dayAgo)).toEqual([]);
  });
});

describe("the run's time budget", () => {
  it("ends before the function does, and the row only counts as failed after both", () => {
    const functionLimitMs = 300 * 1000; // `maxDuration` on the gesprek pages
    expect(TRANSCRIBE_BUDGET_MS).toBeLessThan(functionLimitMs);
    expect(TRANSCRIBE_TIMEOUT_MS).toBeGreaterThan(functionLimitMs);
  });
});
