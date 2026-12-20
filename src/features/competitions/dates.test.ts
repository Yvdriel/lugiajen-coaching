import { describe, expect, it } from "vitest";
import { competitionSchema } from "./schema";
import { formatDays, isUpcoming, lastDay } from "./dates";

const RANGE = "{from} t/m {to}";

describe("competition days", () => {
  it("ends on its end date, else on its only day", () => {
    expect(lastDay({ date: "2027-03-20", endDate: "2027-03-21" })).toBe("2027-03-21");
    expect(lastDay({ date: "2027-03-20", endDate: null })).toBe("2027-03-20");
    expect(lastDay({ date: "2027-03-20" })).toBe("2027-03-20");
    // an end before the start is ignored
    expect(lastDay({ date: "2027-03-20", endDate: "2027-03-19" })).toBe("2027-03-20");
  });

  it("stays upcoming until its last day has passed", () => {
    const cup = { date: "2027-03-20", endDate: "2027-03-21" };
    expect(isUpcoming(cup, "2027-03-19")).toBe(true);
    expect(isUpcoming(cup, "2027-03-21")).toBe(true);
    expect(isUpcoming(cup, "2027-03-22")).toBe(false);
    expect(isUpcoming({ date: "2027-03-20", endDate: null }, "2027-03-21")).toBe(false);
  });

  it("writes one day as before", () => {
    expect(formatDays({ date: "2027-03-20", endDate: null }, "nl", RANGE)).toBe("20 maart 2027");
    expect(formatDays({ date: "2027-03-20", endDate: "2027-03-20" }, "nl", RANGE)).toBe("20 maart 2027");
  });

  it("names what both days share once", () => {
    expect(formatDays({ date: "2027-03-20", endDate: "2027-03-21" }, "nl", RANGE)).toBe("20 t/m 21 maart 2027");
    expect(formatDays({ date: "2027-04-30", endDate: "2027-05-01" }, "nl", RANGE)).toBe("30 april t/m 1 mei 2027");
    expect(formatDays({ date: "2027-12-31", endDate: "2028-01-01" }, "nl", RANGE)).toBe(
      "31 december 2027 t/m 1 januari 2028",
    );
    expect(formatDays({ date: "2027-03-20", endDate: "2027-03-21" }, "en", "{from} to {to}")).toBe(
      "20 to 21 March 2027",
    );
  });

  it("keeps the asked format on both days", () => {
    expect(
      formatDays({ date: "2027-03-20", endDate: "2027-03-21" }, "nl", RANGE, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
    ).toBe("zaterdag 20 t/m zondag 21 maart 2027");
    expect(formatDays({ date: "2027-03-20", endDate: "2027-03-21" }, "nl", RANGE, { day: "numeric", month: "long" })).toBe(
      "20 t/m 21 maart",
    );
  });
});

describe("competitionSchema end date", () => {
  const base = { name: "Arawaza Cup", date: "2027-03-20", competitionType: "international" };

  it("is optional", () => {
    expect(competitionSchema.parse({ ...base, endDate: "" }).endDate).toBeUndefined();
    expect(competitionSchema.parse({ ...base, endDate: "2027-03-21" }).endDate).toBe("2027-03-21");
  });

  it("drops an end on the first day, rejects one before it", () => {
    expect(competitionSchema.parse({ ...base, endDate: "2027-03-20" }).endDate).toBeUndefined();
    const bad = competitionSchema.safeParse({ ...base, endDate: "2027-03-19" });
    expect(bad.success).toBe(false);
    expect(bad.error?.issues[0].path).toEqual(["endDate"]);
  });
});
