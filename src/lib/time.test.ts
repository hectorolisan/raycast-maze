import { expect, test } from "vitest";
import { formatTime } from "./time";

test.each([
  [0, "0:00.0"],
  [83_450, "1:23.4"],
  [59_999, "0:59.9"],
  [3_600_000, "60:00.0"],
])("formats %i ms as %s", (ms, text) => expect(formatTime(ms)).toBe(text));
