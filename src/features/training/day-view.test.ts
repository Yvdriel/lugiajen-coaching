import { describe, expect, it } from "vitest";
import type { BlockRow } from "@/lib/queries/training";
import { nl } from "@/messages/nl";
import type { SessionWithVli } from "./context";
import {
  applyPatch,
  blockGroups,
  blockRow,
  dayMark,
  donePatch,
  fill,
  headline,
  isEditable,
  isIsoDate,
  isNoop,
  landingDate,
  loggableFrom,
  nextTraining,
  patchFields,
  pickSession,
  repsPatch,
  sessionStatus,
  sessionSummary,
  slotEnd,
  restPair,
  splitLabel,
  stepperLabel,
  stepperLine,
  totalReps,
  weekSlots,
  whenLabel,
} from "./day-view";
import { buildWeekGrid } from "./week-view";

const t = nl.athlete.training;
const NOW = new Date("2026-12-04T10:00:00Z");

const block = (o: Partial<BlockRow>): BlockRow =>
  ({
    id: "b",
    sessionId: "s",
    part: 5,
    sortOrder: 0,
    kataId: "k",
    kataName: "Enpi",
    label: null,
    split: "third",
    sections: [1, 2, 3],
    reps: 7,
    restRepSec: 30,
    restSectionSec: 120,
    rounds: 1,
    format: "technical",
    vest: false,
    minutes: null,
    skipped: false,
    actualReps: null,
    notes: null,
    coachNotes: null,
    ...o,
  }) as BlockRow;

const timed = (o: Partial<BlockRow>): BlockRow =>
  block({ kataId: null, kataName: null, split: null, sections: null, reps: null, part: 1, ...o });

const session = (o: Partial<SessionWithVli>): SessionWithVli =>
  ({
    id: "s",
    date: "2026-12-04",
    title: null,
    athleteNotes: null,
    skippedAt: null,
    loggedAt: null,
    durationSec: null,
    blocks: [],
    ...o,
  }) as unknown as SessionWithVli;

describe("fill / isIsoDate", () => {
  it("fills named holes and leaves unknown ones", () => {
    expect(fill("{n} van {m}", { n: 3 })).toBe("3 van {m}");
  });
  it("accepts only real calendar dates", () => {
    expect(isIsoDate("2026-12-04")).toBe(true);
    expect(isIsoDate("2026-02-31")).toBe(false);
    expect(isIsoDate("2026-13-45")).toBe(false);
    expect(isIsoDate("4 dec")).toBe(false);
    expect(isIsoDate(undefined)).toBe(false);
  });
});

describe("status, strip mark, editable", () => {
  const open = { loggedAt: null, skippedAt: null };
  const logged = { loggedAt: NOW, skippedAt: null };
  const skipped = { loggedAt: null, skippedAt: NOW };

  it("skipped wins over logged, else open", () => {
    expect(sessionStatus(open)).toBe("open");
    expect(sessionStatus(logged)).toBe("logged");
    expect(sessionStatus(skipped)).toBe("skipped");
  });
  it("marks a day by all of its sessions", () => {
    expect(dayMark([])).toBe("none");
    expect(dayMark([open])).toBe("dot");
    expect(dayMark([logged])).toBe("tick");
    expect(dayMark([skipped])).toBe("dash");
    expect(dayMark([logged, skipped])).toBe("tick");
    expect(dayMark([logged, open])).toBe("dot");
    expect(dayMark([skipped, skipped])).toBe("dash");
  });
  it("is editable when open or being edited, never in the future", () => {
    expect(isEditable("open", "2026-12-04", "2026-12-04", false)).toBe(true);
    expect(isEditable("open", "2026-12-01", "2026-12-04", false)).toBe(true);
    expect(isEditable("open", "2026-12-08", "2026-12-04", false)).toBe(false);
    expect(isEditable("logged", "2026-12-04", "2026-12-04", false)).toBe(false);
    expect(isEditable("logged", "2026-12-04", "2026-12-04", true)).toBe(true);
    expect(isEditable("skipped", "2026-12-04", "2026-12-04", true)).toBe(false);
  });
  it("a Sunday session is editable from the Saturday, not the Friday", () => {
    for (const date of ["2026-12-05", "2026-12-06"]) {
      expect(isEditable("open", date, "2026-12-05", false)).toBe(true);
      expect(isEditable("logged", date, "2026-12-05", true)).toBe(true);
      expect(isEditable("open", date, "2026-12-04", false)).toBe(false);
    }
    expect(isEditable("open", "2026-12-04", "2026-12-03", false)).toBe(false);
  });
});

describe("slots", () => {
  // week of Monday 2026-11-30; Saturday is 2026-12-05
  it("loggableFrom: own date Monday to Saturday, the Saturday for Sunday", () => {
    for (const d of ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"])
      expect(loggableFrom(d)).toBe(d);
    expect(loggableFrom("2026-12-06")).toBe("2026-12-05");
    expect(loggableFrom("2026-12-07")).toBe("2026-12-07"); // next Monday
    expect(loggableFrom("2027-01-03")).toBe("2027-01-02"); // Sunday, across the year
  });

  it("slotEnd: own date Monday to Friday, the Sunday for Saturday and Sunday", () => {
    for (const d of ["2026-12-03", "2026-12-04"]) expect(slotEnd(d)).toBe(d);
    for (const d of ["2026-12-05", "2026-12-06"]) expect(slotEnd(d)).toBe("2026-12-06");
    expect(slotEnd("2026-10-31")).toBe("2026-11-01"); // across a month
  });

  it("weekSlots: six slots, Friday on its own, the last one holds the weekend in date order", () => {
    const sessions = [
      session({ id: "tue1", date: "2026-12-01" }),
      session({ id: "tue2", date: "2026-12-01" }),
      session({ id: "fri", date: "2026-12-04" }),
      session({ id: "sat", date: "2026-12-05" }),
      session({ id: "sun", date: "2026-12-06" }),
    ];
    const slots = weekSlots("2026-11-30", sessions);
    expect(slots.map((x) => [x.start, x.end])).toEqual([
      ["2026-11-30", "2026-11-30"],
      ["2026-12-01", "2026-12-01"],
      ["2026-12-02", "2026-12-02"],
      ["2026-12-03", "2026-12-03"],
      ["2026-12-04", "2026-12-04"],
      ["2026-12-05", "2026-12-06"],
    ]);
    expect(slots.map((x) => x.sessions.map((s) => s.id))).toEqual([
      [],
      ["tue1", "tue2"],
      [],
      [],
      ["fri"],
      ["sat", "sun"],
    ]);
    expect(weekSlots("2026-11-30", [])[5].sessions).toEqual([]);
  });

  it("the weekend slot's mark covers all its sessions", () => {
    const [, , , , , weekend] = weekSlots("2026-11-30", [
      session({ date: "2026-12-05", loggedAt: NOW }),
      session({ date: "2026-12-06" }),
    ]);
    expect(dayMark(weekend.sessions)).toBe("dot");
    expect(dayMark(weekend.sessions.map((s) => ({ ...s, loggedAt: NOW })))).toBe("tick");
  });
});

describe("whenLabel", () => {
  it("names today, tomorrow and yesterday, else capitalises the date", () => {
    expect(whenLabel("2026-12-03", "2026-12-03", "donderdag 3 december", t)).toBe("Vandaag, donderdag 3 december");
    expect(whenLabel("2026-12-03", "2026-12-02", "donderdag 3 december", t)).toBe("Morgen, donderdag 3 december");
    expect(whenLabel("2026-12-03", "2026-12-04", "donderdag 3 december", t)).toBe("Gisteren, donderdag 3 december");
    expect(whenLabel("2026-12-01", "2026-12-04", "dinsdag 1 december", t)).toBe("Dinsdag 1 december");
  });

  it("names the weekend slot by its range, relative only while today is in it", () => {
    const range = "zaterdag 5 t/m zondag 6 december";
    for (const today of ["2026-12-05", "2026-12-06"])
      expect(whenLabel("2026-12-05", today, range, t)).toBe(`Dit weekend, ${range}`);
    // never "Morgen" or "Gisteren" for two days
    expect(whenLabel("2026-12-05", "2026-12-04", range, t)).toBe("Zaterdag 5 t/m zondag 6 december");
    expect(whenLabel("2026-12-06", "2026-12-07", range, t)).toBe("Zaterdag 5 t/m zondag 6 december");
    // Friday is a day of its own
    expect(whenLabel("2026-12-04", "2026-12-04", "vrijdag 4 december", t)).toBe("Vandaag, vrijdag 4 december");
  });
});

describe("headline / pickSession", () => {
  it("main kata first, then the title", () => {
    expect(headline(session({ title: "Techniek", blocks: [block({})] }))).toBe("Enpi");
    expect(headline(session({ title: "Algemene les", blocks: [timed({})] }))).toBe("Algemene les");
    expect(headline(session({}))).toBeNull();
  });
  it("picks the asked session, else the first", () => {
    const a = session({ id: "a" });
    const b = session({ id: "b" });
    expect(pickSession([a, b], "b")).toBe(b);
    expect(pickSession([a, b], "nope")).toBe(a);
    expect(pickSession([a, b], null)).toBe(a);
    expect(pickSession([], "a")).toBeNull();
  });
});

describe("landingDate / nextTraining", () => {
  const grid = (sessions: SessionWithVli[], ws: string) => buildWeekGrid(sessions, ws);

  it("lands on today in the current week, else the first training day, else Monday", () => {
    expect(landingDate(grid([], "2026-11-30"), "2026-12-03")).toBe("2026-12-03");
    expect(landingDate(grid([session({ date: "2026-12-16" })], "2026-12-14"), "2026-12-04")).toBe("2026-12-16");
    expect(landingDate(grid([], "2026-12-07"), "2026-12-04")).toBe("2026-12-07");
  });

  it("lands on the Saturday of the weekend slot", () => {
    for (const today of ["2026-12-05", "2026-12-06"])
      expect(landingDate(grid([], "2026-11-30"), today)).toBe("2026-12-05");
    expect(landingDate(grid([], "2026-11-30"), "2026-12-04")).toBe("2026-12-04");
    expect(landingDate(grid([session({ date: "2026-12-20" })], "2026-12-14"), "2026-12-04")).toBe("2026-12-19");
  });

  it("finds the first open session in a later slot that has not passed", () => {
    const week = [
      session({ id: "past", date: "2026-12-01" }),
      session({ id: "fri", date: "2026-12-04", skippedAt: NOW }),
      session({ id: "sat", date: "2026-12-05" }),
    ];
    const later = session({ id: "later", date: "2026-12-14" });
    // a rest day in the past never points back at a past session
    expect(nextTraining(week, later, "2026-11-30", "2026-12-04")?.id).toBe("sat");
    expect(nextTraining(week, later, "2026-12-03", "2026-12-04")?.id).toBe("sat");
    expect(nextTraining(week, null, "2026-12-03", "2026-12-04")?.id).toBe("sat");
    expect(nextTraining(week, null, "2026-12-01", "2026-12-08")).toBeNull();
  });

  it("never points inside the weekend slot it is asked from", () => {
    const sat = session({ id: "sat", date: "2026-12-05", skippedAt: NOW });
    const sun = session({ id: "sun", date: "2026-12-06" });
    const later = session({ id: "later", date: "2026-12-14" });
    // from any day of the slot, the Sunday session is in this slot, not the next
    for (const from of ["2026-12-05", "2026-12-06"])
      expect(nextTraining([sat, sun], later, from, "2026-12-05")?.id).toBe("later");
    expect(nextTraining([sat, sun], null, "2026-12-05", "2026-12-05")).toBeNull();
    // Friday is another slot: from there the Sunday session is next
    expect(nextTraining([sat, sun], later, "2026-12-04", "2026-12-04")?.id).toBe("sun");
  });

  it("still offers a Saturday session on the Sunday, and skips one logged ahead", () => {
    const sat = session({ id: "sat", date: "2026-12-05" });
    const later = session({ id: "later", date: "2026-12-14" });
    expect(nextTraining([sat], later, "2026-12-03", "2026-12-06")?.id).toBe("sat");
    expect(nextTraining([sat], later, "2026-12-03", "2026-12-07")?.id).toBe("later");
    // a Friday session is past on the Saturday
    const fri = session({ id: "fri", date: "2026-12-04" });
    expect(nextTraining([fri], later, "2026-12-03", "2026-12-05")?.id).toBe("later");
    const logged = session({ id: "sat", date: "2026-12-05", loggedAt: NOW });
    expect(nextTraining([logged], later, "2026-12-03", "2026-12-04")?.id).toBe("later");
  });
});

describe("totalReps / sessionSummary", () => {
  const blocks = [
    timed({ id: "wu", minutes: 10 }),
    block({ id: "a", reps: 7, sections: [1, 2, 3, 4], split: "quarter" }), // 28
    block({ id: "b", reps: 5, sections: [1], rounds: 2 }), // 10
  ];

  it("counts kata blocks only: reps × rounds × sections", () => {
    expect(totalReps(blocks)).toEqual({ planned: 38, effective: 38 });
    expect(totalReps([blocks[0], { ...blocks[1], actualReps: 5 }, { ...blocks[2], skipped: true }])).toEqual({
      planned: 38,
      effective: 20,
    });
  });

  it("open: reps and duration, 'Nog niet gelogd.' on a past day", () => {
    const s = session({ blocks, durationSec: 75 * 60 });
    expect(sessionSummary(s, "open", "2026-12-04", t)).toBe("38 herhalingen, ongeveer 75 minuten");
    expect(sessionSummary({ ...s, date: "2026-12-01" }, "open", "2026-12-04", t)).toBe(
      "Nog niet gelogd. 38 herhalingen, ongeveer 75 minuten",
    );
    expect(sessionSummary({ ...s, durationSec: null }, "open", "2026-12-04", t)).toBe("38 herhalingen");
    expect(sessionSummary(session({ blocks: [blocks[0]], durationSec: 600 }), "open", "2026-12-04", t)).toBe(
      "Ongeveer 10 minuten",
    );
  });

  it("'Nog niet gelogd.' only once the whole slot has passed", () => {
    const sat = session({ blocks, date: "2026-12-05" });
    for (const today of ["2026-12-05", "2026-12-06"])
      expect(sessionSummary(sat, "open", today, t)).toBe("38 herhalingen");
    expect(sessionSummary(sat, "open", "2026-12-07", t)).toBe("Nog niet gelogd. 38 herhalingen");
    const fri = session({ blocks, date: "2026-12-04" });
    expect(sessionSummary(fri, "open", "2026-12-04", t)).toBe("38 herhalingen");
    expect(sessionSummary(fri, "open", "2026-12-05", t)).toBe("Nog niet gelogd. 38 herhalingen");
    const sun = session({ blocks, date: "2026-12-06" });
    expect(sessionSummary(sun, "open", "2026-12-05", t)).toBe("38 herhalingen");
    expect(sessionSummary(sun, "open", "2026-12-07", t)).toBe("Nog niet gelogd. 38 herhalingen");
  });

  it("a logged past session being edited reads as open without 'Nog niet gelogd.'", () => {
    const s = session({ blocks, date: "2026-12-01", loggedAt: NOW });
    expect(sessionSummary(s, "open", "2026-12-04", t)).toBe("38 herhalingen");
  });

  it("logged: the total, and the plan when it differs", () => {
    expect(sessionSummary(session({ blocks, loggedAt: NOW }), "logged", "2026-12-04", t)).toBe(
      "Gelogd, 38 herhalingen",
    );
    const changed = [blocks[0], { ...blocks[1], actualReps: 5 }, blocks[2]];
    expect(sessionSummary(session({ blocks: changed, loggedAt: NOW }), "logged", "2026-12-04", t)).toBe(
      "Gelogd, 30 herhalingen van de 38 geplande",
    );
    expect(sessionSummary(session({ blocks, skippedAt: NOW }), "skipped", "2026-12-04", t)).toBe("Overgeslagen");
  });
});

describe("rows", () => {
  it("kata row: planned value, sections only, rest pair", () => {
    expect(blockRow(block({ id: "x" }), t)).toEqual({
      id: "x",
      kata: true,
      name: "Enpi",
      lines: ["1/3 → 2/3 → 3/3"],
      rest: { rep: "30 s", set: "2 min" },
      value: "7×",
      changed: false,
      planNote: null,
      switchAfter: null,
      badge: "Techniek",
      emom: null,
    });
  });

  it("kata row: actual reps and not done differ from the plan", () => {
    expect(blockRow(block({ actualReps: 5 }), t)).toMatchObject({ value: "5×", changed: true, planNote: "plan 7×" });
    expect(blockRow(block({ skipped: true }), t)).toMatchObject({
      value: "Niet gedaan",
      changed: true,
      planNote: "plan 7×",
    });
    expect(blockRow(block({ actualReps: 0 }), t)).toMatchObject({ value: "Niet gedaan", changed: true });
  });

  it("kata row: single section, full kata, vest, notes", () => {
    expect(blockRow(block({ sections: [3], rounds: 2, restRepSec: 0, vest: true, notes: "Rustig" }), t)).toMatchObject({
      lines: ["3/3", "met vest", "Rustig"],
      rest: { rep: null, set: "2 min" },
    });
    expect(
      blockRow(block({ split: "full", sections: [1], reps: 3, restRepSec: null, restSectionSec: 90 }), t),
    ).toMatchObject({ lines: ["Hele kata"], rest: { rep: null, set: null } });
  });

  it("restPair: 0 s is no rest; one set has no rest between sets", () => {
    expect(restPair(block({ restRepSec: 0, restSectionSec: 0 }))).toEqual({ rep: null, set: null });
    expect(restPair(block({ sections: [1], rounds: 1, restSectionSec: 60 }))).toEqual({ rep: "30 s", set: null });
    expect(restPair(block({ sections: [1], rounds: 3, restRepSec: 10, restSectionSec: 10 }))).toEqual({
      rep: "10 s",
      set: "10 s",
    });
  });

  it("non-kata row: label split at the colon, minutes, not done", () => {
    const b = timed({ label: "Warming-up: foam roll, hip CARs", minutes: 10, notes: "Rustig" });
    expect(blockRow(b, t)).toMatchObject({
      kata: false,
      name: "Warming-up",
      lines: ["foam roll, hip CARs", "Rustig"],
      rest: null,
      value: "10 min",
      changed: false,
      planNote: null,
    });
    expect(blockRow({ ...b, skipped: true }, t)).toMatchObject({
      value: "Niet gedaan",
      changed: true,
      planNote: "plan 10 min",
    });
    expect(splitLabel("Algemene karateles")).toEqual({ name: "Algemene karateles", detail: null });
  });

  it("groups by part in order, headed by the part name", () => {
    const groups = blockGroups(
      [block({ id: "main", part: 5 }), timed({ id: "sc", part: 2, label: "S&C" }), block({ id: "wo", part: 6 })],
      t,
    );
    expect(groups.map((g) => [g.head, g.rows.map((r) => r.id)])).toEqual([
      ["S&C", ["sc"]],
      ["Hoofdkata / techniek", ["main"]],
      ["Kata workout", ["wo"]],
    ]);
    expect(groups[1].header).toBeNull();
  });

  const ladder = (o: Partial<BlockRow>) =>
    block({
      part: 6,
      format: "quarter_kata",
      sections: [1],
      reps: 5,
      rounds: 2,
      restRepSec: 0,
      restSectionSec: 90,
      ...o,
    });

  it("workout: header carries badges and rest, kata switch equals rest between sets", () => {
    const [g] = blockGroups(
      [
        ladder({ id: "a", kataName: "Sochin" }),
        ladder({ id: "b", kataName: "Gojushiho Sho", split: "quarter", sections: [3] }),
        ladder({ id: "c" }),
      ],
      t,
    );
    expect(g.header).toEqual({ badges: ["Ladder", "50-100-50-100-100%"], rest: { rep: null, set: "90 s" } });
    expect(g.rows.map((r) => [r.id, r.lines, r.rest, r.value, r.switchAfter])).toEqual([
      ["a", ["1/3"], null, "2×", "90 s"],
      ["b", ["3/4"], null, "2×", "90 s"],
      ["c", ["1/3"], null, "2×", null],
    ]);
  });

  it("workout: mixed rests keep rest per row, header has badges only", () => {
    const [g] = blockGroups([ladder({ id: "a" }), ladder({ id: "b", restSectionSec: 60 })], t);
    expect(g.header).toEqual({ badges: ["Ladder", "50-100-50-100-100%"], rest: null });
    expect(g.rows.map((r) => [r.rest, r.switchAfter])).toEqual([
      [{ rep: null, set: "90 s" }, "90 s"],
      [{ rep: null, set: "1 min" }, null],
    ]);
  });

  it("EMOM: header rest is the rest of the minute, rows carry minutes, switch from rest between sets", () => {
    const emom = (o: Partial<BlockRow>) =>
      block({
        part: 6,
        format: "emom",
        split: "quarter",
        sections: [3],
        reps: 8,
        rounds: 1,
        restSectionSec: 120,
        ...o,
      });
    const [g] = blockGroups([emom({ id: "a", restRepSec: 36 }), emom({ id: "b", restRepSec: 45 })], t);
    expect(g.header).toEqual({
      badges: ["EMOM", "elke minuut op de minuut"],
      rest: { rep: "rest van de minuut", set: null },
    });
    expect(g.rows.map((r) => [r.lines, r.rest, r.badge, r.emom, r.switchAfter])).toEqual([
      [
        ["3/4, 8 minuten"],
        null,
        null,
        { minutes: 8, workSec: 24, caption: "24 s kata, 36 s rest van de minuut" },
        "2 min",
      ],
      [
        ["3/4, 8 minuten"],
        null,
        null,
        { minutes: 8, workSec: 15, caption: "15 s kata, 45 s rest van de minuut" },
        null,
      ],
    ]);
  });

  it("workout row counts sets: 5 reps per set, 2 sets", () => {
    const wo = ladder({});
    expect(blockRow(wo, t)).toMatchObject({ value: "2×", changed: false });
    expect(blockRow({ ...wo, actualRounds: 1 }, t)).toMatchObject({ value: "1×", planNote: "plan 2×" });
    expect(stepperLabel(wo, t)).toBe("Sets");
    expect(stepperLine(wo, 2, t)).toBe("Gepland 2. Samen 10 herhalingen.");
    expect(patchFields(repsPatch(wo, 2))).toEqual({ kind: "logBlock", id: "b", reps: "", skipped: "false" });
    expect(applyPatch([session({ blocks: [wo] })], repsPatch(wo, 1))[0].blocks[0]).toMatchObject({
      actualRounds: 1,
      actualReps: null,
    });
  });

  it("stepper line: total over rounds and sections, or not done", () => {
    const b = block({ reps: 7, sections: [1, 2, 3, 4] });
    expect(stepperLine(b, 5, t)).toBe("Gepland 7. Samen 20 herhalingen.");
    expect(stepperLine(b, 0, t)).toBe("Niet gedaan. Gepland was 7.");
  });
});

describe("writes", () => {
  const b = block({ id: "blk", reps: 7 });

  it("stepper value to logBlock: plan is as planned, 0 is not done", () => {
    expect(patchFields(repsPatch(b, 7))).toEqual({ kind: "logBlock", id: "blk", reps: "", skipped: "false" });
    expect(patchFields(repsPatch(b, 5))).toEqual({ kind: "logBlock", id: "blk", reps: "5", skipped: "false" });
    expect(patchFields(repsPatch(b, 0))).toEqual({ kind: "logBlock", id: "blk", reps: "", skipped: "true" });
  });

  it("done / not done for a block without reps", () => {
    expect(patchFields(donePatch(b, true))).toEqual({ kind: "logBlock", id: "blk", reps: "", skipped: "false" });
    expect(patchFields(donePatch(b, false))).toEqual({ kind: "logBlock", id: "blk", reps: "", skipped: "true" });
  });

  it("session writes carry their own flag", () => {
    expect(patchFields({ kind: "logSession", id: "s", logged: true })).toEqual({
      kind: "logSession",
      id: "s",
      logged: "true",
    });
    expect(patchFields({ kind: "skipSession", id: "s", skipped: false })).toEqual({
      kind: "skipSession",
      id: "s",
      skipped: "false",
    });
    expect(patchFields({ kind: "athleteNotes", id: "s", text: "Zwaar" })).toEqual({
      kind: "athleteNotes",
      id: "s",
      text: "Zwaar",
    });
  });

  it("skips a write that changes nothing", () => {
    expect(isNoop(b, repsPatch(b, 7))).toBe(true);
    expect(isNoop(b, repsPatch(b, 5))).toBe(false);
    expect(isNoop({ ...b, actualReps: 5 }, repsPatch(b, 5))).toBe(true);
    expect(isNoop({ ...b, skipped: true }, repsPatch(b, 7))).toBe(false);
  });

  it("applies a patch the way the server will", () => {
    const s = session({ id: "s", blocks: [b], loggedAt: NOW });
    const other = session({ id: "o" });

    const reps = applyPatch([s, other], repsPatch(b, 5));
    expect(reps[0].blocks[0]).toMatchObject({ actualReps: 5, skipped: false });
    expect(reps[1]).toBe(other);

    const skipped = applyPatch([s], { kind: "skipSession", id: "s", skipped: true }, NOW)[0];
    expect(skipped).toMatchObject({ skippedAt: NOW, loggedAt: null });
    const logged = applyPatch([skipped], { kind: "logSession", id: "s", logged: true }, NOW)[0];
    expect(logged).toMatchObject({ loggedAt: NOW, skippedAt: null });
    expect(applyPatch([s], { kind: "skipSession", id: "s", skipped: false })[0]).toMatchObject({
      skippedAt: null,
      loggedAt: NOW,
    });
    expect(applyPatch([s], { kind: "athleteNotes", id: "s", text: "  " })[0].athleteNotes).toBeNull();
    expect(applyPatch([s], { kind: "athleteNotes", id: "s", text: " Zwaar " })[0].athleteNotes).toBe("Zwaar");
  });
});
