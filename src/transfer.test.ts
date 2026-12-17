import { test, expect } from "vitest";
import { sample, measures, size, duration } from "./transfer";
const start = { phase: "Downloading", done: 0, total: 1000 };
const a = sample(undefined, start, 0);
const b = sample(a, { ...start, done: 400 }, 2000);
test("measures bytes over real time and estimates only the current phase", () => {
    expect(measures(a, 0).rate).toBeUndefined();
    expect(measures(b, 2000)).toEqual({
        done: 400,
        ratio: 0.4,
        rate: 200,
        eta: 3,
    });
    expect(size(1048576)).toBe("1.0 MiB");
    expect(duration(65)).toBe("1 min 5 s");
});
test("repeated counters expire and resets, pauses or phase changes hide ETA", () => {
    expect(
        measures(sample(b, { ...start, done: 400 }, 9000), 11000).eta,
    ).toBeUndefined();
    for (const change of [
        { done: 8 },
        { phase: "Paused" },
        { phase: "Staging" },
        { total: 2000 },
        { done: 1000 },
    ]) {
        expect(
            measures(sample(b, { ...start, done: 700, ...change }, 4000), 4000)
                .rate,
        ).toBeUndefined();
    }
});
test("invalid and unavailable readings do not fabricate percentages", () => {
    for (const done of [null, undefined, -1, 1001, NaN])
        expect(
            measures(sample(b, { ...start, done }, 3000), 3000).ratio,
        ).toBeUndefined();
});
