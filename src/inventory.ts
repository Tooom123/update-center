import type { Transfer } from "./transfer";
export type Entry = {
    actionable?: boolean;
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
    return [...unique.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function destination(entry: Entry) {
    if (entry.source === "Windows") return "Windows";
    if (entry.source === "Steam" || entry.source === "Epic Games")
        return entry.source;
    if (entry.source !== "GPU") return;
    if (/\bnvidia\b/i.test(entry.name)) return "NVIDIA";
    if (/\b(amd|radeon)\b/i.test(entry.name)) return "AMD";
    if (/\bintel\b/i.test(entry.name)) return "Intel";
}

export async function native<T>(
    command:
        | Scan
        | "windows_updates"
        | "destination"
        | "game_action"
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
