import { describe, expect, it } from "vitest";
import { parseCastka } from "./format";

describe("parseCastka", () => {
  it.each([
    ["1 100 000", 1_100_000], ["1100000", 1_100_000], ["1 100 000 Kč", 1_100_000], ["1.100.000", 1_100_000],
    ["1,1 mil", 1_100_000], ["1.1m", 1_100_000], ["1,5 mil.", 1_500_000], ["800 tis", 800_000], ["800k", 800_000],
    ["780000", 780_000], ["20", 20], ["20,5", 20.5], ["", null], ["abc", null],
  ])("%s → %s", (v, n) => expect(parseCastka(v)).toBe(n));
});
