import { expect, it } from "vitest";
import { comparableGrowth, dayGrowth, NOT_KNOWN, weekCell, weekGrowth } from "@/lib/growth";

const now = Date.parse("2027-01-10T12:00:00Z");
const item = (firstSeenAt: string, publishedAt = "2026-02-03T00:00:00Z", delta7d = 1_500) => ({ firstSeenAt, publishedAt, delta7d });

it("never shows 0 for something we only just found", () => {
  const justFound = item("2027-01-10T11:00:00Z");
  expect(dayGrowth(justFound, "Stars", 0, now)).toEqual(["Stars, last 24 hours", NOT_KNOWN]);
  expect(weekGrowth(justFound, "Stars", 0, now)).toEqual(["Stars, last 7 days", NOT_KNOWN]);
  expect(weekCell(justFound, now)).toBe(NOT_KNOWN);
});
it("says since when it counts until it has a whole week", () => {
  const recent = item("2027-01-08T11:00:00Z");
  expect(dayGrowth(recent, "Stars", 700, now)).toEqual(["Stars, last 24 hours", "+700"]);
  expect(weekGrowth(recent, "Stars", 1_500, now)).toEqual(["Stars since 8 Jan 2027", "+1,500"]);
  expect(weekCell(recent, now)).toBe("+1,500 since 8 Jan 2027");
});
it("knows all about old friends and about what is new itself", () => {
  const old = item("2026-12-01T00:00:00Z");
  expect(weekGrowth(old, "Stars", 0, now)).toEqual(["Stars, last 7 days", "0"]);
  // Published an hour before we found it, so it started from zero.
  const fresh = item("2027-01-10T11:00:00Z", "2027-01-10T10:00:00Z");
  expect(dayGrowth(fresh, "Likes", 40, now)).toEqual(["Likes, last 24 hours", "+40"]);
  expect(comparableGrowth([old, fresh], now)).toEqual([1_500, 1_500]);
  expect(comparableGrowth([old, item("2027-01-08T11:00:00Z")], now)).toEqual([0, 0]);
});
