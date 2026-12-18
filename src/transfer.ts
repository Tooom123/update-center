export type Transfer = {
    phase: string;
    percentage?: number;
    done?: number | null;
    total?: number | null;
    build?: number | null;
};
export type Sample = { time: number; done: number };
export type Timeline = { phase: string; total: number; points: Sample[] };

export function sample(
    previous: Timeline | undefined,
    value: Transfer,
    time: number,
): Timeline {
    const { phase, done, total } = value;
    if (
        typeof done !== "number" ||
        typeof total !== "number" ||
        !Number.isSafeInteger(done) ||
        !Number.isSafeInteger(total) ||
        done < 0 ||
        total <= 0 ||
        done > total
    )
        return { phase, total: 0, points: [] };
    const point = { time, done };
    const last = previous?.points.at(-1);
    if (
        !previous ||
        !last ||
        phase !== previous.phase ||
        total !== previous.total ||
        done < last.done ||
        time <= last.time ||
        time - last.time > 15000
    )
        return { phase, total, points: [point] };
    if (last.done === done) return previous;
    return { phase, total, points: [...previous.points.slice(-119), point] };
}
export function measures(series: Timeline, now: number) {
    const last = series.points.at(-1);
    if (!last) return {};
    const ratio = last.done / series.total;
    const first = series.points.find((p) => last.time - p.time <= 12000);
    if (
        !first ||
        last.time - first.time < 1000 ||
        now - last.time > 8000 ||
        ratio === 1 ||
        series.phase === "Paused"
    )
        return { ratio, done: last.done };
    const rate = ((last.done - first.done) * 1000) / (last.time - first.time);
    return {
        ratio,
        done: last.done,
        rate,
        eta: Math.ceil((series.total - last.done) / rate),
    };
}
export function size(bytes: number) {
    const units = ["B", "KiB", "MiB", "GiB", "TiB", "PiB"];
    const index = Math.max(
        0,
        Math.min(
            units.length - 1,
            Math.floor(Math.log(Math.max(bytes, 1)) / Math.log(1024)),
        ),
    );
    return (
        (bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1) +
        " " +
        units[index]
    );
}
export function duration(seconds: number) {
    const s = Math.floor(seconds);
    if (s >= 3600)
        return (
            Math.floor(s / 3600) + " h " + Math.floor((s % 3600) / 60) + " min"
        );
    if (s >= 60) return Math.floor(s / 60) + " min " + (s % 60) + " s";
    return s + " s";
}
