import { expect, test } from "vitest";
import { inventory, summarize } from "./inventory";
const row = { id: "123", name: "Éditeur", version: "1", source: "Steam" };
test("keep different stores separate and remove repeated manifests", () => {
    const rows = [row, row, { ...row, source: "Epic Games" }];
    expect(summarize({ rows, warnings: [] }, "Gaming")).toHaveLength(2);
});
test("merge duplicate registry views only within one hive and preserve provenance", () => {
    const rows = [
        "CurrentUser/Registry32",
        "CurrentUser/Registry64",
        "LocalMachine/Registry64",
    ].map((source) => ({ ...row, source }));
    const result = summarize({ rows, warnings: [] }, "Registry");
    expect(result).toHaveLength(2);
    expect(result[0].source).toContain("Registry64");
    expect(rows[0].source).toBe("CurrentUser/Registry32");
});
test("only game sources appear in the gaming view", () => {
    const rows = [
        row,
        { ...row, source: "GPU" },
        { ...row, source: "CurrentUser/Registry64" },
    ];
    expect(summarize({ rows, warnings: [] }, "Gaming")).toEqual([row]);
});
test("demo inventory is explicit and has no upgrade targets", async () => {
    const report = await inventory("libraries", true);
    expect(report.rows.map((r) => r.source)).toEqual(["Steam", "Epic Games"]);
    expect(report.rows.every((r) => !("target" in r))).toBe(true);
});
test("active Steam transfers precede pending and unknown games", () => {
    const rows = ["Unknown", "Update required", "Downloading"].map(
        (phase, i) => ({
            ...row,
            name: String(i),
            id: String(i),
            transfer: { phase },
        }),
    );
    expect(
        summarize({ rows, warnings: [] }, "Gaming").map((r) => r.id),
    ).toEqual(["2", "1", "0"]);
});
