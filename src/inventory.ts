import type { Transfer } from "./transfer";
export type Entry = {
    transfer?: Transfer | null;
    source: string;
    id: string;
    name: string;
    version: string;
};
export type Report = { rows: Entry[]; warnings: string[] };
export type Scan = "devices" | "libraries";
export const sections = ["Gaming", "Drivers", "Registry"] as const;
export type Section = (typeof sections)[number];

export function gamePriority(row: Entry) {
    const phase = row.transfer?.phase;
    if (row.source !== "Steam" || !phase || phase === "Unknown") return 2;
    return phase === "Update required" ? 1 : 0;
}

export function summarize(report: Report, section: Section) {
    const unique = new Map<string, Entry>();
    for (const row of report.rows) {
        const registry = /^(LocalMachine|CurrentUser)\/Registry(32|64)$/.test(
            row.source,
        );
        const gaming = ["Steam", "Epic Games"].includes(row.source);
        if (section !== (registry ? "Registry" : gaming ? "Gaming" : "Drivers"))
            continue;
        const key = JSON.stringify([
            registry ? row.source.split("/")[0] : row.source,
            row.id,
            row.name,
            row.version,
        ]);
        const prior = unique.get(key);
        if (prior && !prior.source.split(" + ").includes(row.source))
            prior.source += " + " + row.source;
        else if (!prior) unique.set(key, { ...row });
    }
    return [...unique.values()].sort(
        (a, b) =>
            gamePriority(a) - gamePriority(b) || a.name.localeCompare(b.name),
    );
}

export async function native<T>(
    command:
        | Scan
        | "legendary_games"
        | "legendary_update"
        | "steam_background"
        | "windows_updates"
        | "steam_status",
    args?: object,
): Promise<T> {
    const api = (window as any).__TAURI__?.core;
    if (!api) throw Error("Windows desktop required.");
    return api.invoke(command, args);
}

export async function inventory(scan: Scan, demo: boolean): Promise<Report> {
    if (!demo) return native<Report>(scan);
    const samples =
        scan === "libraries"
            ? [
                  ["Steam", "Sky Harbor", "Build 128"],
                  ["Epic Games", "Silver Lake", "1.4"],
              ]
            : [
                  ["GPU", "NVIDIA demo adapter", "1.0"],
                  ["Windows", "Windows demo", "11"],
                  ["CurrentUser/Registry64", "Sample Editor", "2.3"],
              ];
    return {
        warnings: [],
        rows: samples.map(([source, name, version], id) => ({
            source,
            name,
            version,
            id: String(id),
        })),
    };
}
