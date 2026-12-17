import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
    AppWindow,
    ArrowDownToLine,
    Boxes,
    CircleCheck,
    CircleHelp,
    Cpu,
    Database,
    Download,
    Gamepad2,
    History,
    LayoutDashboard,
    RefreshCw,
    Settings,
} from "lucide-react";
import { inventory, Report, Scan, sections } from "./inventory";
import { InventoryPanel } from "./InventoryPanel";
import { Item, normalize, provider, queue, status } from "./provider";
import "./style.css";

const p = provider(new URLSearchParams(location.search).has("demo"));
const pages = [
    "Overview",
    "Updates",
    "Installed",
    ...sections,
    "History",
    "Settings",
] as const;
const icons = [
    LayoutDashboard,
    Download,
    Boxes,
    Gamepad2,
    Cpu,
    Database,
    History,
    Settings,
];
const statuses = [
    "All statuses",
    "Available",
    "Up to date",
    "Unknown",
    "Excluded",
];
type Page = (typeof pages)[number];
const overview = ["Monitored", "Available", "Up to date", "Unknown"];
const metrics = [Boxes, Download, CircleCheck, CircleHelp];

function saved<T>(key: string, initial: T) {
    const name = p.source + key;
    const [value, set] = useState<T>(() => {
        try {
            const stored = JSON.parse(localStorage.getItem(name) ?? "null");
            if (key === "inventory" && typeof stored?.time === "string")
                return { ...stored, rows: normalize(stored.rows) };
            if (
                Array.isArray(initial) &&
                Array.isArray(stored) &&
                stored.every((i) => typeof i === "string")
            )
                return stored;
            if (key === "theme" && ["System", "Light", "Dark"].includes(stored))
                return stored;
        } catch {
            /* Ignore invalid snapshots. */
        }
        return initial;
    });
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        try {
            localStorage.setItem(name, JSON.stringify(value));
            setFailed(false);
        } catch {
            setFailed(true);
        }
    }, [value, name]);
    return [value, set, failed] as const;
}

function App() {
    const [page, go] = useState<Page>("Overview"),
        [search, find] = useState(""),
        [filter, select] = useState(0);
    const [snapshot, save, snapshotError] = saved("inventory", {
        rows: [] as Item[],
        time: "",
    });
    const [excluded, exclude, excludeError] = saved<string[]>("excluded", []),
        [history, log, historyError] = saved<string[]>("history", []);
    const [theme, setTheme, themeError] = saved("theme", "System");
    const [scanning, setScanning] = useState(true),
        [error, fail] = useState("");
    const [progress, setProgress] = useState(""),
        [stopping, setStopping] = useState(false);
    const [review, preview] = useState<Item[]>([]),
        [selected, choose] = useState<Item[]>([]);
    const [reports, setReports] = useState<Partial<Record<Scan, Report>>>({});
    const extra = sections.find((s) => s === page);
    const generation = useRef(0),
        stop = useRef(false);
    const heading = useRef<HTMLHeadingElement>(null);
    const busy = scanning || !!progress;
    function navigate(next: Page) {
        go(next);
        find("");
        select(0);
    }
    useEffect(() => {
        heading.current?.focus();
    }, [page, review.length]);

    async function refresh(scan: Scan, current: number) {
        let report: Report;
        try {
            report = await inventory(scan, p.source === "Demo");
        } catch (e) {
            report = { rows: [], warnings: [String(e)] };
        }
        if (current === generation.current)
            setReports((prev) => ({ ...prev, [scan]: report }));
    }
    async function scan() {
        setScanning(true);
        fail("");
        setReports({});
        generation.current++;
        void refresh("devices", generation.current);
        void refresh("libraries", generation.current);
        try {
            save({
                rows: normalize(await p.scan()),
                time: new Date().toLocaleString(),
            });
        } catch (e) {
            fail(String(e));
        } finally {
            setScanning(false);
        }
    }
    useEffect(() => {
        void scan();
    }, []);
    const { rows, time } = snapshot;
    const updates = rows.filter((r) => r.target);
    const current = rows.filter((r) => status(r) === "Up to date").length;
    const counts = [
        rows.length,
        updates.length,
        current,
        rows.length - updates.length - current,
    ];
    const eligible = updates.filter((r) => !excluded.includes(r.id));
    const list =
        page === "Updates"
            ? updates
            : page === "Overview"
              ? [...updates, ...rows.filter((r) => !r.target)]
              : rows;
    const visible = list.filter(
        (r) =>
            (!filter ||
                statuses[filter] === status(r) ||
                (filter === 4 && excluded.includes(r.id))) &&
            (r.name + " " + r.id)
                .toLowerCase()
                .includes(search.trim().toLowerCase()),
    );
    function open(items: Item[]) {
        preview(items);
        choose(items);
    }
    function record(result: string) {
        log((h) =>
            [new Date().toLocaleString() + " · " + result, ...h].slice(0, 200),
        );
    }
    async function install() {
        open([]);
        stop.current = false;
        setStopping(false);
        navigate("History");
        let count = 0;
        await queue(
            p,
            selected,
            () => stop.current,
            (name) =>
                setProgress(++count + " / " + selected.length + " · " + name),
            record,
        );
        if (count < selected.length)
            record("Queue stopped · " + (selected.length - count) + " skipped");
        setProgress("");
        await scan();
    }
    return (
        <div data-theme={theme} className="flex min-h-screen">
            <aside>
                <strong>
                    <ArrowDownToLine size={22} />
                    Update Center
                </strong>
                <nav aria-label="Main">
                    {pages.map((title, i) => {
                        const Icon = icons[i];
                        return (
                            <button
                                key={title}
                                disabled={!!review.length || !!progress}
                                aria-current={
                                    page === title ? "page" : undefined
                                }
                                onClick={() => navigate(title)}
                            >
                                <Icon size={18} />
                                {title}
                                {title === "Updates" && updates.length > 0 && (
                                    <b className="ml-auto">{updates.length}</b>
                                )}
                            </button>
                        );
                    })}
                </nav>
                <small>
                    {p.source === "Demo"
                        ? "Demo · Simulation only"
                        : "Windows 11 · WinGet"}
                </small>
            </aside>
            <main className="flex-1 min-w-0">
                <header>
                    <h1 ref={heading} tabIndex={-1}>
                        {review.length ? "Review updates" : page}
                    </h1>
                    {p.source === "Demo" && <b className="badge">DEMO</b>}
                    {!review.length && (
                        <button
                            className="ml-auto"
                            disabled={busy}
                            onClick={scan}
                        >
                            <RefreshCw size={16} />
                            Scan
                        </button>
                    )}
                </header>
                {(snapshotError ||
                    themeError ||
                    excludeError ||
                    historyError) && (
                    <p role="alert">
                        Local storage unavailable. Changes may be lost when
                        closing.
                    </p>
                )}
                {progress ? (
                    <section role="status">
                        <header>
                            {progress}
                            <button
                                disabled={stopping}
                                onClick={() => {
                                    stop.current = true;
                                    setStopping(true);
                                }}
                            >
                                {stopping
                                    ? "Stopping after current installer…"
                                    : "Cancel remaining"}
                            </button>
                        </header>
                        <progress aria-label="Installing" />
                    </section>
                ) : (
                    !extra &&
                    page !== "Settings" && (
                        <p role="status">
                            {scanning
                                ? "Scanning applications…"
                                : "Last application scan · " +
                                  (time || "Never")}
                        </p>
                    )
                )}
                {!extra && page !== "Settings" && error && (
                    <section role="alert">
                        {error}{" "}
                        {time && "Showing saved results. Updates are disabled."}
                    </section>
                )}
                {review.length ? (
                    <section>
                        <h2>
                            {selected.length} selected · Download size unknown
                        </h2>
                        <p>
                            Review every package below. Update All includes
                            eligible apps across all filters. Installers may
                            request permission. A failure or a reported restart
                            stops the queue.
                        </p>
                        {review.map((r) => (
                            <article key={r.id}>
                                <label>
                                    <input
                                        type="checkbox"
                                        checked={selected.includes(r)}
                                        onChange={() =>
                                            choose(
                                                selected.includes(r)
                                                    ? selected.filter(
                                                          (x) => x !== r,
                                                      )
                                                    : [...selected, r],
                                            )
                                        }
                                    />{" "}
                                    {r.name} · {r.id} · {r.version} → {r.target}
                                </label>
                            </article>
                        ))}
                        <header>
                            <button onClick={() => open([])}>Back</button>{" "}
                            <button
                                className="primary"
                                disabled={!selected.length}
                                onClick={install}
                            >
                                Confirm installation ({selected.length})
                            </button>
                        </header>
                    </section>
                ) : page === "Settings" ? (
                    <section>
                        <label>
                            Appearance{" "}
                            <select
                                value={theme}
                                onChange={(e) => setTheme(e.target.value)}
                            >
                                {["System", "Light", "Dark"].map((t) => (
                                    <option key={t}>{t}</option>
                                ))}
                            </select>
                        </label>
                        <h2>Excluded applications</h2>
                        {excluded.length ? (
                            excluded.map((id) => (
                                <article key={id}>
                                    {id}
                                    <button
                                        onClick={() =>
                                            exclude(
                                                excluded.filter(
                                                    (v) => v !== id,
                                                ),
                                            )
                                        }
                                    >
                                        Include
                                    </button>
                                </article>
                            ))
                        ) : (
                            <p>No exclusions.</p>
                        )}
                        <h2>Privacy</h2>
                        <p>
                            Application snapshots, preferences and the latest
                            200 results stay on this device. Scans contact
                            configured update services. Installations require
                            confirmation.
                        </p>
                    </section>
                ) : page === "History" ? (
                    <>
                        {history.length
                            ? history.map((h, i) => (
                                  <article key={i}>{h}</article>
                              ))
                            : "No updates recorded."}
                    </>
                ) : extra ? (
                    <InventoryPanel
                        key={extra}
                        section={extra}
                        report={
                            reports[
                                extra === "Gaming" ? "libraries" : "devices"
                            ]
                        }
                        demo={p.source === "Demo"}
                    />
                ) : (
                    <>
                        {page === "Overview" && (
                            <div className="summary grid grid-cols-4 gap-3 my-6">
                                {overview.map((title, i) => {
                                    const Icon = metrics[i];
                                    return (
                                        <section key={title}>
                                            <Icon size={20} />
                                            <strong className="block text-3xl mt-2">
                                                {time ? counts[i] : "—"}
                                            </strong>
                                            <small>{title}</small>
                                        </section>
                                    );
                                })}
                            </div>
                        )}
                        <header className="flex-wrap">
                            <h2>{p.source} applications</h2>
                            <button
                                className="primary ml-auto"
                                disabled={busy || !!error || !eligible.length}
                                onClick={() => open(eligible)}
                            >
                                <Download size={17} />
                                Update All ({eligible.length})
                            </button>
                        </header>
                        <div className="toolbar">
                            <input
                                type="search"
                                placeholder="Search applications"
                                aria-label="Search applications"
                                value={search}
                                onChange={(e) => find(e.target.value)}
                            />
                            {page !== "Updates" && (
                                <select
                                    aria-label="Status"
                                    value={filter}
                                    onChange={(e) => select(+e.target.value)}
                                >
                                    {statuses.map((s, i) => (
                                        <option value={i} key={s}>
                                            {s}
                                        </option>
                                    ))}
                                </select>
                            )}
                            <small>{visible.length} results</small>
                        </div>
                        {!visible.length && !busy && (
                            <p>
                                {page === "Updates" && !updates.length
                                    ? "No available updates reported. Unknown versions are not counted as current."
                                    : "No matching applications."}
                            </p>
                        )}
                        {visible.map((r, i) => (
                            <article key={r.id + i}>
                                <span className="tile">
                                    <AppWindow size={21} />
                                </span>
                                <div className="flex-1 min-w-0">
                                    <strong>{r.name || r.id}</strong>
                                    <small className="block">
                                        {r.id} · {r.version || "Unknown"}{" "}
                                        {r.target && " → " + r.target}
                                    </small>
                                </div>
                                {r.target ? (
                                    <>
                                        <label>
                                            <input
                                                type="checkbox"
                                                checked={excluded.includes(
                                                    r.id,
                                                )}
                                                onChange={() =>
                                                    exclude(
                                                        excluded.includes(r.id)
                                                            ? excluded.filter(
                                                                  (x) =>
                                                                      x !==
                                                                      r.id,
                                                              )
                                                            : [
                                                                  ...excluded,
                                                                  r.id,
                                                              ],
                                                    )
                                                }
                                            />{" "}
                                            Exclude
                                        </label>
                                        <button
                                            disabled={
                                                busy ||
                                                !!error ||
                                                excluded.includes(r.id)
                                            }
                                            onClick={() => open([r])}
                                        >
                                            Update
                                        </button>
                                    </>
                                ) : (
                                    <small
                                        className={r.current ? "current" : ""}
                                    >
                                        {status(r)}
                                    </small>
                                )}
                            </article>
                        ))}
                    </>
                )}
            </main>
        </div>
    );
}
createRoot(document.getElementById("root")!).render(<App />);
