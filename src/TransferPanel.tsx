import { useEffect, useState, ReactNode } from "react";
import { ArrowDownToLine, HardDrive, Pause } from "lucide-react";
import {
    duration,
    measures,
    sample,
    size,
    Transfer,
    Timeline,
} from "./transfer";
import "./transfers.css";

function Chart({ points }: Pick<Timeline, "points">) {
    const recent = points.slice(-32);
    const speeds = recent
        .map((p, i, all) =>
            i
                ? ((p.done - all[i - 1].done) * 1000) /
                  (p.time - all[i - 1].time)
                : 0,
        )
        .slice(1);
    if (speeds.length < 2) return null;
    const peak = Math.max(1, ...speeds);
    const coords = speeds
        .map((speed, i) =>
            [
                (100 * (recent[i + 1].time - recent[1].time)) /
                    (recent[recent.length - 1].time - recent[1].time),
                30 - (27 * speed) / peak,
            ].join(","),
        )
        .join(" ");
    return (
        <svg
            className="speed-chart"
            viewBox="0 0 100 32"
            preserveAspectRatio="none"
            aria-hidden="true"
        >
            <polygon
                points={"0,32 " + coords + " 100,32"}
                fill="currentColor"
                opacity=".09"
            />
            <polyline
                points={coords}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                vectorEffect="non-scaling-stroke"
                strokeLinejoin="round"
            />
        </svg>
    );
}

export function TransferPanel({
    title,
    source,
    value,
    children,
}: {
    title: string;
    source: string;
    value: Transfer;
    children?: ReactNode;
}) {
    const [start] = useState(() => performance.now());
    const [now, tick] = useState(start);
    const [series, update] = useState(() => sample(undefined, value, start));
    useEffect(() => {
        const t = performance.now();
        update((prev) => sample(prev, value, t));
        tick(t);
    }, [value]);
    useEffect(() => {
        const timer = setInterval(() => tick(performance.now()), 1000);
        return () => clearInterval(timer);
    }, []);
    const { done, ratio, rate, eta } = measures(series, now);
    const percent =
        value.percentage ??
        (ratio === undefined ? undefined : Math.floor(100 * ratio));
    const paused = value.phase === "Paused";
    const disk = value.phase === "Staging";
    const Icon = paused ? Pause : disk ? HardDrive : ArrowDownToLine;
    const phase =
        ratio === 1 && value.phase === "Transferring"
            ? "Waiting for WinGet"
            : value.phase;
    return (
        <section className="transfer">
            <header>
                <span className="glyph">
                    <Icon size={20} />
                </span>
                <div className="transfer-name">
                    <small>{source}</small>
                    <h2>{title}</h2>
                </div>
                {!paused && <Chart points={series.points} />}
            </header>
            <div className="phase">
                <strong role="status">{phase}</strong>
                {percent !== undefined ? (
                    <b>
                        {percent}%
                        {phase === "Waiting for WinGet" ? " transferred" : ""}
                    </b>
                ) : (
                    !paused && <small>No progress data</small>
                )}
            </div>
            <div
                className={
                    "track " +
                    ((percent === undefined ||
                        (ratio === 1 && value.phase === "Transferring")) &&
                    !paused &&
                    value.phase !== "Waiting for Steam"
                        ? "pending"
                        : "")
                }
                role="progressbar"
                aria-label={title}
                aria-valuenow={
                    phase === "Waiting for WinGet" ? undefined : percent
                }
                aria-valuemin={0}
                aria-valuemax={100}
            >
                <div style={{ width: (percent ?? 0) + "%" }} />
            </div>
            <dl>
                <div>
                    <dt>{disk ? "Staged" : "Transferred"}</dt>
                    <dd>
                        {done === undefined
                            ? "—"
                            : size(done) + " / " + size(series.total)}
                    </dd>
                </div>
                <div>
                    <dt>{disk ? "Disk rate" : "Transfer rate"}</dt>
                    <dd>
                        {rate
                            ? disk
                                ? size(rate) + "/s"
                                : ((rate * 8) / 1000).toLocaleString(
                                      undefined,
                                      { maximumFractionDigits: 1 },
                                  ) + " kbit/s"
                            : "—"}
                    </dd>
                </div>
                <div>
                    <dt>Est. remaining</dt>
                    <dd>{eta ? duration(eta) : "—"}</dd>
                </div>
                <div>
                    <dt>Tracking time</dt>
                    <dd>{duration((now - start) / 1000)}</dd>
                </div>
            </dl>
            <footer>{children}</footer>
        </section>
    );
}
