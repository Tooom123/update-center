import { GameProviders } from "./GameProviders";
import { WindowBar } from "./WindowBar";
import { version } from "../src-tauri/tauri.conf.json";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
    Search,
    ShieldCheck,
    ChevronDown,
    Monitor,
    ArrowRight,
    Boxes,
    CircleCheck,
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
import {
    InventoryPanel,
    WindowsSearch,
    useWindowsSearch,
} from "./InventoryPanel";
import {
    dateUpdates,
    Item,
    normalize,
    provider,
    queue,
    status,
} from "./provider";
import { Brand, Waveform, Identity, UpdateMessage } from "./Brand";
import { PackageActions } from "./PackageActions";
import { ScanHelp } from "./ScanHelp";
import { TransferPanel } from "./TransferPanel";
import type { Transfer } from "./transfer";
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
    const windowsSearch = useWindowsSearch(p.source === "Demo");
    const [oldest, sortOldest] = useState(false);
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
    const [meter, setMeter] = useState<Transfer>({ phase: "Preparing" });
    const [progress, setProgress] = useState(""),
        [stopping, setStopping] = useState(false);
    const [admin, setAdmin] = useState(false);
    const [failures, setFailures] = useState<Item[]>([]);
    const [review, preview] = useState<Item[]>([]),
        [selected, choose] = useState<Item[]>([]);
    const [reports, setReports] = useState<Partial<Record<Scan, Report>>>({});
    const extra = sections.find((s) => s === page);
    const generation = useRef(0),
        stop = useRef(false);
    const heading = useRef<HTMLHeadingElement>(null);
    const [gameBusy, setGameBusy] = useState(false);
    const busy = scanning || !!progress || gameBusy;
    function navigate(next: Page) {
        go(next);
        find("");
        select(0);
    }
    useEffect(() => {
        heading.current?.closest("main")?.scrollTo(0, 0);
        heading.current?.focus({ preventScroll: true });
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
                rows: dateUpdates(
                    normalize(await p.scan()),
                    snapshot.rows,
                    Date.now(),
                ),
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
    if (page === "Overview" && oldest)
        updates.sort((a, b) => (a.since ?? Infinity) - (b.since ?? Infinity));
    const current = rows.filter((r) => status(r) === "Up to date").length;
    const counts = [
        rows.length,
        updates.length,
        current,
        rows.length - updates.length - current,
    ];
    const exclusions = new Set(excluded);
    const list =
        page === "Updates"
            ? updates
            : page === "Overview"
              ? [...updates, ...rows.filter((r) => !r.target)]
              : rows;
    const query = search.trim().toLowerCase();
    const visible = list.filter(
        (r) =>
            (!filter ||
                statuses[filter] === status(r) ||
                (filter === 4 && exclusions.has(r.id))) &&
            (!query || (r.name + " " + r.id).toLowerCase().includes(query)),
    );
    const filtered = !!query || !!filter;
    const eligible = visible.filter((r) => r.target && !exclusions.has(r.id));
    const retries =
        page === "History" && !busy && !error && !query
            ? eligible.filter((r) =>
                  failures.some(
                      (item) =>
                          r.id === item.id &&
                          r.version === item.version &&
                          r.target === item.target,
                  ),
              )
            : [];
    const events =
        page === "History" && query
            ? history.filter((h) => h.toLowerCase().includes(query))
            : history;

    useEffect(() => {
        function shortcut(e: KeyboardEvent) {
            if (e.defaultPrevented || e.altKey || e.shiftKey) return;
            if (e.ctrlKey && e.key.toLowerCase() === "f") {
                const input = document.querySelector<HTMLInputElement>(
                    "main .toolbar input[type=search]",
                );
                if (input) {
                    e.preventDefault();
                    input.focus();
                    input.select();
                }
            }
            if (e.key === "Escape" && review.length) {
                e.preventDefault();
                open([]);
            }
        }
        window.addEventListener("keydown", shortcut);
        return () => window.removeEventListener("keydown", shortcut);
    }, [review.length]);

    function open(items: Item[]) {
        setAdmin(false);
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
        const elevated = admin && review.length === 1 && p.source === "WinGet";
        setFailures([]);
        const { failed, reason } = await queue(
            p,
            review.filter((item) => selected.includes(item)),
            () => stop.current,
            (name) => {
                setMeter({
                    phase:
                        p.source === "Demo"
                            ? "Simulating update"
                            : elevated
                              ? "Waiting for Windows and WinGet"
                              : "Updating in the background",
                });
                setProgress(++count + " / " + selected.length + " · " + name);
            },
            record,
            (done, total) =>
                setMeter(
                    total === 0
                        ? {
                              phase: "Installing",
                              percentage:
                                  done > 0 && done <= 100 ? done : undefined,
                          }
                        : { phase: "Transferring", done, total },
                ),
            elevated,
        );
        if (count < selected.length)
            record(reason + " · " + (selected.length - count) + " skipped");
        else if (failed.length && !reason && count > 1)
            record(
                "Queue finished · " +
                    (count - failed.length) +
                    " succeeded · " +
                    failed.length +
                    " failed",
            );
        if (!reason || reason === "Cancelled") setFailures(failed);
        setProgress("");
        await scan();
    }
    const updateButton = (
        <button
            className="primary"
            disabled={busy || !!error || !eligible.length}
            onClick={() => open(eligible)}
        >
            <Download size={16} />
            {filtered ? "Update visible" : "Update All"} ({eligible.length})
        </button>
    );
    return (
        <div data-theme={theme} className="flex desktop">
            <WindowBar />
            <aside>
                <Brand />
                <nav aria-label="Main">
                    {pages.map((title, i) => {
                        const Icon = icons[i];
                        return (
                            <button
                                key={title}
                                disabled={
                                    !!review.length || !!progress || gameBusy
                                }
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
                <Waveform />
                <footer>
                    <Monitor size={18} />
                    <div>
                        <strong>
                            {p.source === "Demo"
                                ? "Demo mode"
                                : "__TAURI__" in window
                                  ? "Desktop"
                                  : "Browser"}
                        </strong>
                        <small>
                            {p.source === "Demo" ? "Simulation only" : "WinGet"}
                        </small>
                    </div>
                </footer>
            </aside>
            <main className="flex-1 min-w-0">
                <header className="top">
                    <h1 ref={heading} tabIndex={-1}>
                        {review.length ? "Review updates" : page}
                    </h1>
                    {!review.length &&
                        page !== "Settings" &&
                        page !== "History" && (
                            <small role="status" className="last-scan">
                                {scanning
                                    ? "Scanning applications…"
                                    : time
                                      ? "Last app scan  " + time
                                      : "No app scan yet"}
                            </small>
                        )}
                    {!review.length &&
                        page !== "Settings" &&
                        page !== "History" && (
                            <button
                                className="scan"
                                aria-busy={scanning}
                                disabled={busy}
                                onClick={scan}
                            >
                                <RefreshCw size={16} />
                                Scan apps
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
                    <TransferPanel
                        key={progress}
                        source={p.source + " · Application queue"}
                        title={progress}
                        value={meter}
                    >
                        <p>
                            {p.source === "Demo"
                                ? "Simulated transfer. No software will be installed."
                                : meter.phase ===
                                    "Waiting for Windows and WinGet"
                                  ? "Approve this single update in Windows. Elevated updates do not report download progress."
                                  : meter.phase === "Installing"
                                    ? "Progress for this step only. Waiting for the installer result."
                                    : meter.done === undefined
                                      ? "WinGet has not reported bytes. Vendor dialogs and permission requests may still appear."
                                      : "Approximate transfer figures from WinGet. Time excludes installation."}
                        </p>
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
                    </TransferPanel>
                ) : null}
                {!extra && page !== "Settings" && error && (
                    <ScanHelp error={error} cached={!!time} retry={scan} />
                )}
                {review.length ? (
                    <section className="review">
                        <div className="review-heading">
                            <h2 aria-live="polite">
                                {selected.length} of {review.length} selected
                            </h2>
                            {review.length > 1 && (
                                <button
                                    onClick={() =>
                                        choose(
                                            selected.length === review.length
                                                ? []
                                                : review,
                                        )
                                    }
                                >
                                    {selected.length === review.length
                                        ? "Deselect all"
                                        : "Select all"}
                                </button>
                            )}
                        </div>
                        <p>
                            Only selected applications will be updated. Download
                            size unknown.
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
                                    <Identity
                                        item={r}
                                        demo={p.source === "Demo"}
                                    />
                                    <span className="versions">
                                        {r.version} <ArrowRight size={14} />{" "}
                                        <strong>{r.target}</strong>
                                    </span>
                                </label>
                            </article>
                        ))}
                        <p>
                            Pulse requests silent installation. Windows may ask
                            for permission and some installers may show their
                            own window. Other apps continue after a package
                            failure. A required restart or a system error stops
                            the queue.
                        </p>
                        {review.length === 1 && p.source === "WinGet" && (
                            <label className="admin-option">
                                <input
                                    type="checkbox"
                                    checked={admin}
                                    onChange={(e) => setAdmin(e.target.checked)}
                                />
                                Request administrator approval for this update
                                only
                            </label>
                        )}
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
                    <section className="preferences">
                        <p>
                            The Windows installer enables launch at sign-in.
                            Manage it in Windows Settings → Apps → Startup. Each
                            launch refreshes apps, devices and games.
                        </p>
                        <fieldset>
                            <legend>Appearance</legend>
                            <div className="themes">
                                {["System", "Light", "Dark"].map((t) => (
                                    <label
                                        key={t}
                                        className={"theme-option " + t}
                                    >
                                        <span
                                            aria-hidden="true"
                                            className="sample"
                                        >
                                            <i />
                                            <i />
                                            <i />
                                        </span>
                                        <span>
                                            <input
                                                type="radio"
                                                name="theme"
                                                checked={theme === t}
                                                onChange={() => setTheme(t)}
                                            />
                                            {t}
                                        </span>
                                    </label>
                                ))}
                            </div>
                        </fieldset>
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
                        <details>
                            <summary>Legendary setup</summary>
                            <p>
                                Use the official Legendary 0.21.1 Windows x64
                                release. Place the original file at{" "}
                                <code>
                                    %LOCALAPPDATA%\Programs\Legendary\legendary_windows_x64.exe
                                </code>
                                . Sign in and manage installations through
                                Legendary first. Pulse verifies the file hash
                                before use.
                            </p>
                        </details>
                        <details>
                            <summary>Keyboard shortcuts</summary>
                            <p>
                                Ctrl + F focuses search in the current list.
                                Escape exits the update review without
                                installing.
                            </p>
                        </details>
                        <h2>Privacy</h2>
                        <p>
                            Application snapshots, preferences and the latest
                            200 results stay on this device. Scans contact
                            configured update services. Installations require
                            confirmation.
                        </p>
                        <small className="build-version">
                            Pulse · v{version}
                        </small>
                    </section>
                ) : page === "History" ? (
                    <>
                        {retries.length > 0 && (
                            <section className="retry-list">
                                <h2>
                                    {retries.length}{" "}
                                    {retries.length === 1
                                        ? "update"
                                        : "updates"}{" "}
                                    still pending after a failure
                                </h2>
                                <p>
                                    If removal of the old version requires
                                    administrator rights, select the approval
                                    option during review.
                                </p>
                                {retries.map((item) => (
                                    <button
                                        key={item.id}
                                        onClick={() => open([item])}
                                    >
                                        Review retry for {item.name || item.id}
                                    </button>
                                ))}
                            </section>
                        )}
                        {!!history.length && !progress && (
                            <div className="toolbar history-toolbar">
                                <h2>
                                    Results <small>{events.length}</small>
                                </h2>
                                <label className="search">
                                    <Search size={16} />
                                    <input
                                        aria-label="Search history"
                                        placeholder="Search history"
                                        type="search"
                                        value={search}
                                        onChange={(e) => find(e.target.value)}
                                    />
                                </label>
                            </div>
                        )}
                        {events.length ? (
                            events.map((h, i) => {
                                const [time, ...details] = h.split(" · ");
                                return (
                                    <article className="event" key={i}>
                                        <History size={17} />
                                        <div>
                                            <strong>
                                                {details[0] || time}
                                            </strong>
                                            {details.length > 1 && (
                                                <small className="block">
                                                    {details
                                                        .slice(1)
                                                        .join(" · ")}
                                                </small>
                                            )}
                                        </div>
                                        {details.length > 0 && (
                                            <small>{time}</small>
                                        )}
                                    </article>
                                );
                            })
                        ) : history.length ? (
                            <p role="status">No matching results.</p>
                        ) : progress ? null : (
                            <section className="empty">
                                <History size={32} />
                                <h2>No updates recorded</h2>
                                <p>
                                    Results will appear here after you run an
                                    update.
                                </p>
                            </section>
                        )}
                    </>
                ) : extra ? (
                    <>
                        {extra === "Drivers" && (
                            <WindowsSearch search={windowsSearch} />
                        )}
                        {extra === "Gaming" &&
                            p.source !== "Demo" &&
                            "__TAURI__" in window && (
                                <GameProviders
                                    lock={setGameBusy}
                                    record={record}
                                />
                            )}
                        <InventoryPanel
                            key={extra + generation.current}
                            section={extra}
                            report={
                                reports[
                                    extra === "Gaming" ? "libraries" : "devices"
                                ]
                            }
                            demo={p.source === "Demo"}
                        />
                    </>
                ) : (
                    <>
                        {page === "Overview" && (
                            <section className="summary">
                                <header>
                                    <h2>
                                        {time ? (
                                            <UpdateMessage
                                                count={updates.length}
                                            />
                                        ) : scanning ? (
                                            "Scanning applications…"
                                        ) : (
                                            "Inventory unavailable"
                                        )}
                                    </h2>
                                    {updateButton}
                                </header>
                                <div className="meter" aria-hidden="true">
                                    {counts
                                        .slice(1)
                                        .map(
                                            (count, i) =>
                                                count > 0 && (
                                                    <i
                                                        key={i}
                                                        className={
                                                            "tone-" + (i + 1)
                                                        }
                                                        style={{ flex: count }}
                                                    />
                                                ),
                                        )}
                                </div>
                                <div className="legend">
                                    {overview.map((title, i) => (
                                        <button
                                            key={title}
                                            aria-pressed={filter === i}
                                            onClick={() =>
                                                select(filter === i ? 0 : i)
                                            }
                                        >
                                            {i !== 0 && (
                                                <i className={"tone-" + i} />
                                            )}
                                            <b>{time ? counts[i] : "—"}</b>
                                            {title}
                                        </button>
                                    ))}
                                </div>
                                <div className="priorities">
                                    <details>
                                        <summary>
                                            <ShieldCheck size={16} />
                                            Windows security updates
                                            <ChevronDown size={14} />
                                        </summary>
                                        <WindowsSearch
                                            overview
                                            search={windowsSearch}
                                        />
                                    </details>
                                    <label title="Sort by the date Pulse first detected a pending update">
                                        <input
                                            type="checkbox"
                                            aria-describedby="pending-help"
                                            checked={oldest}
                                            onChange={(e) =>
                                                sortOldest(e.target.checked)
                                            }
                                        />{" "}
                                        Oldest pending first
                                        <span
                                            className="sr-only"
                                            id="pending-help"
                                        >
                                            Sort by the date Pulse first
                                            detected a pending update.
                                        </span>
                                    </label>
                                </div>
                            </section>
                        )}
                        <div className="toolbar">
                            <h2>
                                Applications{" "}
                                <small>{time ? visible.length : "—"}</small>
                            </h2>
                            <label className="search">
                                <Search size={16} />
                                <input
                                    type="search"
                                    placeholder="Search applications"
                                    aria-label="Search applications"
                                    value={search}
                                    onChange={(e) => find(e.target.value)}
                                />
                            </label>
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
                            {page !== "Overview" && updateButton}
                        </div>
                        {visible.length > 0 && (
                            <div className="columns gridrow" aria-hidden="true">
                                <span>Application</span>
                                <span>Installed version</span>
                                <span>Latest known</span>
                                <span>Status &amp; actions</span>
                            </div>
                        )}
                        {!!time && !visible.length && !busy && !error && (
                            <p>
                                {page === "Updates" && !updates.length
                                    ? "No available updates reported. Unknown versions are not counted as current."
                                    : "No matching applications."}
                            </p>
                        )}
                        {visible.map((r, i) => {
                            const blocked = exclusions.has(r.id);
                            return (
                                <article
                                    className="gridrow package"
                                    key={r.id + i}
                                >
                                    <Identity
                                        item={r}
                                        demo={p.source === "Demo"}
                                    />
                                    <span className="version">
                                        <span className="sr-only">
                                            Installed version{" "}
                                        </span>
                                        {r.version || "Unknown"}
                                        {page === "Overview" &&
                                            oldest &&
                                            r.since && (
                                                <small
                                                    style={{ display: "block" }}
                                                >
                                                    Pending{" "}
                                                    {Math.floor(
                                                        (Date.now() - r.since) /
                                                            86400000,
                                                    )}{" "}
                                                    d
                                                </small>
                                            )}
                                    </span>
                                    <span
                                        className={
                                            "version " +
                                            (r.target ? "newer" : "")
                                        }
                                    >
                                        <span className="sr-only">
                                            Latest known version{" "}
                                        </span>
                                        {r.target ||
                                            (r.current ? r.version : "—")}
                                    </span>
                                    {r.target ? (
                                        <PackageActions
                                            name={r.name || r.id}
                                            disabled={busy || !!error}
                                            excluded={blocked}
                                            onUpdate={() => open([r])}
                                            onToggle={() =>
                                                exclude(
                                                    blocked
                                                        ? excluded.filter(
                                                              (x) => x !== r.id,
                                                          )
                                                        : [...excluded, r.id],
                                                )
                                            }
                                        />
                                    ) : (
                                        <small
                                            className={
                                                r.current ? "current" : ""
                                            }
                                        >
                                            {r.current && (
                                                <CircleCheck size={15} />
                                            )}
                                            {status(r)}
                                        </small>
                                    )}
                                </article>
                            );
                        })}
                    </>
                )}
            </main>
        </div>
    );
}
createRoot(document.getElementById("root")!).render(<App />);
