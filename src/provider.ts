export type Item = {
    id: string;
    name: string;
    version: string;
    target: string;
    current?: boolean;
    since?: number;
};
type UpgradeResult = string | { failure: string };
type OnSample = (done: number, total: number) => void;
export type Provider = {
    source: "WinGet" | "Demo";
    scan(): Promise<Item[]>;
    update(
        item: Item,
        onSample?: OnSample,
        admin?: boolean,
    ): Promise<UpgradeResult>;
    cancellation: "between";
};

export function status(row: Item) {
    return row.target
        ? "Available"
        : row.current === true
          ? "Up to date"
          : "Unknown";
}

export function normalize(data: unknown): Item[] {
    if (
        !Array.isArray(data) ||
        data.some(
            (r) =>
                !r ||
                ["id", "name", "version", "target"].some(
                    (k) => typeof r[k] !== "string",
                ),
        )
    )
        throw Error("Invalid inventory");
    const seen = new Set<string>(),
        ambiguous = new Set<string>();
    for (const row of data) {
        const key = row.id.toLowerCase();
        if (seen.has(key)) ambiguous.add(key);
        seen.add(key);
    }
    const unique = new Map<string, Item>();
    for (const { id, name, version, target, current, since } of data) {
        const known =
            id.trim() &&
            version.trim() &&
            !/^unknown$/i.test(version) &&
            !ambiguous.has(id.toLowerCase());
        const candidate =
            known && target !== version && !/^(unknown|latest)$/i.test(target)
                ? target
                : "";
        unique.set(JSON.stringify([id, name, version, candidate]), {
            id,
            name,
            version,
            target: candidate,
            ...(candidate &&
            Number.isSafeInteger(since) &&
            since > 0 &&
            since <= Date.now()
                ? { since }
                : {}),
            current: !!known && !target && current === true,
        });
    }
    return [...unique.values()];
}
export function provider(demo: boolean): Provider {
    if (demo) {
        const rows = ["Canvas", "Orbit", "Atlas", "Studio"].map((name, i) => ({
            name,
            id: "Demo." + name,
            version: ["4.6.1", "12.8.0", "3.14.2", "6.0.4"][i],
            target: ["4.8.0", "12.9.1"][i] ?? "",
            current: i === 2,
        }));
        return {
            source: "Demo",
            cancellation: "between",
            scan: async () => structuredClone(rows),
            async update(item, onSample) {
                for (const mib of [0, 2, 5, 7, 9, 13, 16, 19, 23, 26, 30]) {
                    onSample?.(mib * 1048576, 32 * 1048576);
                    await new Promise((resolve) => setTimeout(resolve, 155));
                }
                Object.assign(rows.find((r) => r.id === item.id)!, {
                    version: item.target,
                    target: "",
                    current: true,
                });
                return "Simulated success";
            },
        };
    }
    async function invoke<T>(command: string, args?: object): Promise<T> {
        const api = (window as any).__TAURI__?.core;
        if (!api)
            throw Error("Windows desktop required. Use ?demo for simulation.");
        return api.invoke(command, args);
    }
    return {
        source: "WinGet",
        cancellation: "between",
        scan: () => invoke<Item[]>("scan"),
        async update({ id, target }, onSample, admin = false) {
            const api = (window as any).__TAURI__?.core;
            if (!api?.Channel)
                throw Error("Desktop progress channel unavailable");
            const samples = new api.Channel();
            let active = true;
            samples.onmessage = ([done, total]: [number, number]) => {
                if (active) onSample?.(done, total);
            };
            try {
                return await invoke<UpgradeResult>("upgrade", {
                    id,
                    target,
                    samples,
                    admin,
                });
            } finally {
                active = false;
            }
        },
    };
}

export async function queue(
    p: Provider,
    items: Item[],
    stop: () => boolean,
    start: (s: string) => void,
    record: (s: string) => void,
    onSample?: OnSample,
    admin = false,
) {
    const failed: Item[] = [];
    let reason = "";
    for (const item of items) {
        if (stop()) {
            reason = "Cancelled";
            break;
        }
        start(item.name);
        let result: UpgradeResult;
        try {
            result = await p.update(
                item,
                onSample,
                admin && items.length === 1,
            );
        } catch (e) {
            reason = item.id + " · " + String(e);
            record(reason);
            break;
        }
        if (typeof result !== "string") {
            failed.push(item);
            record(item.id + " · Failed · " + result.failure);
            continue;
        }
        record(item.id + " → " + item.target + " · " + result);
        if (result === "Restart required") {
            reason = "Restart required after " + item.id;
            break;
        }
    }
    return { failed, reason };
}

export function dateUpdates(rows: Item[], previous: Item[], now: number) {
    const seen = new Map(
        previous.map((r) => [JSON.stringify([r.id, r.version]), r.since]),
    );
    return rows.map((r) =>
        r.target
            ? {
                  ...r,
                  since: seen.get(JSON.stringify([r.id, r.version])) ?? now,
              }
            : r,
    );
}
