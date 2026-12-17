import { expect, test } from "vitest";
import { destination, inventory, summarize } from "./inventory";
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
test("only recognized graphics devices receive vendor links", () => {
    expect(destination({ ...row, name: "AMD Radeon", source: "GPU" })).toBe(
        "AMD",
    );
    expect(
        destination({ ...row, name: "NVIDIA", source: "BIOS" }),
    ).toBeUndefined();
    expect(destination({ ...row, source: "GPU" })).toBeUndefined();
});
test("demo inventory is explicit and has no upgrade targets", async () => {
    const report = await inventory("libraries", true);
    expect(report.rows.map((r) => r.source)).toEqual(["Steam", "Epic Games"]);
    expect(report.rows.every((r) => !("target" in r))).toBe(true);
});
