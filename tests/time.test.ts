import { describe, expect, test } from "bun:test";

import Time from "../utils/Time";

const DAY = 24 * 60 * 60 * 1000;

const cases: [days: number, pretty: string, short: string][] = [
  [359, "11 months", "11mo"],
  [360, "12 months", "12mo"],
  [364, "12 months", "12mo"],
  [365, "1 year", "1y"],
  [730, "2 years", "2y"],
];

describe("month to year rollover", () => {
  for (const [days, pretty, short] of cases) {
    test(`${days} days`, () => {
      const time = new Time(0);
      const target = new Date(days * DAY);
      expect(time.prettyTimeSince(target)).toBe(pretty);
      expect(time.shortPrettyTimeSince(target)).toBe(short);
    });
  }
});
