import { test, expect } from "vitest";
import { dateUpdates, normalize, provider, queue, status } from "./provider";
const row = {
    id: "App.Editor",
    name: "Éditeur 日本語",
    version: "1",
    target: "2",
};
test("localized records and duplicates", () =>
    expect(normalize([row, row])).toEqual([
        { ...row, target: "", current: false },
    ]));
test("malformed output", () => expect(() => normalize([{ id: 1 }])).toThrow());
test("missing desktop bridge", async () => {
    await expect(provider(false).scan()).rejects.toThrow();
});
test("a provider interruption stops the queue", async () => {
    const results: string[] = [];
    await queue(
        {
            ...provider(true),
            async update() {
                throw Error("failed");
            },
        },
        [row, row],
        () => false,
        () => {},
        (s) => results.push(s),
    );
    expect(results).toEqual(["App.Editor · Error: failed"]);
});
test("cancel remaining", async () => {
    let count = 0;
    await queue(
        {
            ...provider(true),
            async update() {
                return "ok";
            },
        },
        [row, row],
        () => count > 0,
        () => {},
        () => count++,
    );
    expect(count).toBe(1);
});
test("only explicit confirmation counts as current", () => {
    const input = [
        { ...row, target: "" },
        { ...row, id: "b", target: "", current: true },
        { ...row, id: "c", target: "", current: true, version: "Unknown" },
    ];
    expect(normalize(input).map(status)).toEqual([
        "Unknown",
        "Up to date",
        "Unknown",
    ]);
});
test("restart pauses a successful queue", async () => {
    const results: string[] = [];
    await queue(
        {
            ...provider(true),
            async update() {
                return "Restart required";
            },
        },
        [row, row],
        () => false,
        () => {},
        (s) => results.push(s),
    );
    expect(results).toHaveLength(1);
});
test("pending age survives a newer offer and resets on installed version change", () => {
    const previous = dateUpdates([row], [], 100);
    expect(dateUpdates([{ ...row, target: "3" }], previous, 200)[0].since).toBe(
        100,
    );
    expect(
        dateUpdates([{ ...row, version: "2", target: "3" }], previous, 200)[0]
            .since,
    ).toBe(200);
    expect(normalize(previous)[0].since).toBe(100);
});

test("one installer failure leaves all 22 remaining approved updates eligible", async () => {
    const items = Array.from({ length: 23 }, (_, i) => ({
        ...row,
        id: "Vendor.App" + i,
    }));
    const attempted: string[] = [];
    const report = await queue(
        {
            ...provider(true),
            async update(item, _sample, admin) {
                attempted.push(item.id);
                expect(admin).toBe(false);
                return item === items[0]
                    ? { failure: "Installer error 1603" }
                    : "WinGet succeeded";
            },
        },
        items,
        () => false,
        () => {},
        () => {},
        undefined,
        true,
    );
    expect(attempted).toEqual(items.map((item) => item.id));
    expect(report).toEqual({ failed: [items[0]], reason: "" });
});
