import { describe, expect, it } from "vitest";
import { datedHoursSchema } from "./availability-schemas";

describe("date-specific availability", () => {
  it("accepts split shifts and an empty day", () => {
    for (const hours of [[], [{ startTime: "09:00", endTime: "10:30" }, { startTime: "14:00", endTime: "16:00" }]]) {
      expect(datedHoursSchema.safeParse({ date: "2028-02-29", hours }).success).toBe(true);
    }
  });
  it("rejects invalid dates, overlaps and reversed hours", () => {
    const span = { startTime: "10:00", endTime: "12:00" };
    for (const day of [{ date: "2027-02-29", hours: [] }, { date: "2028-01-01", hours: [span, span] },
      { date: "2028-01-01", hours: [{ ...span, endTime: "09:00" }] }]) {
      expect(datedHoursSchema.safeParse(day).success).toBe(false);
    }
  });
});
