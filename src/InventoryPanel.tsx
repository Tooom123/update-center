import {
    Cpu,
    Gamepad2,
    Monitor,
    Microchip,
    Database,
    Search,
    ScanLine,
    AppWindow,
} from "lucide-react";
import { GameTransfer } from "./GameTransfer";
import { useState, useRef, useEffect } from "react";
import {
    destination,
    Entry,
    native,
    Report,
    Section,
    summarize,
} from "./inventory";

const notes = {
    Gaming: "Choose Update in Steam to open the game and confirm there. Epic checks for updates in its launcher. Local records may include tools and demos.",
    Registry:
        "Uninstall records may overlap with WinGet. These entries are excluded from dashboard counts.",
    Drivers:
        "Installed hardware and OS versions. Check Windows Update or the manufacturer for newer versions.",
};
function WindowsSearch({
    demo,
    open,
}: {
    demo: boolean;
    open: (key: string) => Promise<void>;
}) {
    const [pending, setPending] = useState(false);
    const [titles, setTitles] = useState<string[]>();
    const [error, setError] = useState("");
    async function check() {
        setPending(true);
        setError("");
        setTitles(undefined);
        try {
            setTitles(
                demo
                    ? ["Demo quality update"]
                    : await native<string[]>("windows_updates"),
            );
        } catch (e) {
            setError(String(e));
        } finally {
            setPending(false);
        }
    }
    return (
        <section className="windows">
            <h2>
                <ScanLine size={19} />
                Windows Update
            </h2>
            <p>
                Search your configured Windows update service for applicable
                updates. Review and install in Windows Settings.
            </p>
            <header>
                <button className="primary" disabled={pending} onClick={check}>
                    {pending ? "Searching…" : "Check Windows updates"}
                </button>
                {titles && (
                    <small role="status">
                        {titles.length} applicable{" "}
                        {titles.length === 1 ? "update" : "updates"}
                    </small>
                )}
                {!demo && (
                    <button onClick={() => open("Windows")}>
                        Open Windows Update
                    </button>
                )}
            </header>
            {error && <p role="alert">{error}</p>}
            {titles && (
                <>
                    <ul>
                        {titles.map((title, i) => (
                            <li key={i}>{title}</li>
                        ))}
                    </ul>
                </>
            )}
        </section>
    );
}

export function InventoryPanel({
    section,
    report,
    demo,
}: {
    section: Section;
    report?: Report;
    demo: boolean;
}) {
    const [query, search] = useState("");
    const [source, filter] = useState("");
    const [error, setError] = useState("");
    const [tracked, track] = useState<Entry>();
    const [notice, setNotice] = useState("");
    const [sending, send] = useState(false);
    const panel = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (tracked || notice || error)
            panel.current?.scrollIntoView({ block: "nearest" });
    }, [tracked, notice, error]);
    async function request(game: Entry) {
        setNotice("");
        setError("");
        if (demo) {
            track(game);
            return;
        }
        send(true);
        try {
            await native("game_action", { source: game.source, id: game.id });
            if (game.source === "Steam") track(game);
            else
                setNotice(
                    "Update check requested for " +
                        game.name +
                        ". Review the result in Epic Games Launcher. Open Library if the launcher does not respond.",
                );
        } catch (e) {
            setError(String(e));
        } finally {
            send(false);
        }
    }
    if (!report) return <p role="status">Reading inventory…</p>;
    const rows = summarize(report, section);
    const visible = rows.filter(
        (r) =>
            (!source || source === r.source) &&
            r.name.toLowerCase().includes(query.toLowerCase()),
    );
    async function open(key: string) {
        setError("");
        try {
            await native("destination", { key });
        } catch (e) {
            setError(String(e));
        }
    }
    return (
        <>
            {section === "Drivers" && <WindowsSearch demo={demo} open={open} />}

            {section === "Gaming" && !demo && (
                <div className="toolbar">
                    {rows.some((r) => r.source === "Steam") && (
                        <button onClick={() => open("SteamDownloads")}>
                            Open Steam downloads
                        </button>
                    )}
                    {rows.some((r) => r.source === "Epic Games") && (
                        <button onClick={() => open("EpicLauncher")}>
                            Open Epic Games Launcher
                        </button>
                    )}
                </div>
            )}
            <div ref={panel}>
                {tracked && (
                    <GameTransfer
                        key={tracked.id}
                        game={tracked}
                        demo={demo}
                        close={() => track(undefined)}
                    />
                )}
                {notice && <p role="status">{notice}</p>}
                {report.warnings.map((w, i) => (
                    <p role="status" key={i}>
                        {w}
                    </p>
                ))}
                {error && <p role="alert">{error}</p>}
            </div>
            <div className="toolbar inventory">
                <h2>
                    {section === "Gaming"
                        ? "Library"
                        : section === "Registry"
                          ? "Uninstall records"
                          : "Devices"}{" "}
                    <small>{visible.length}</small>
                </h2>
                <label className="search">
                    <Search size={16} />
                    <input
                        type="search"
                        aria-label="Search inventory"
                        placeholder="Search inventory"
                        value={query}
                        onChange={(e) => search(e.target.value)}
                    />
                </label>
                <select
                    aria-label="Provider"
                    value={source}
                    onChange={(e) => filter(e.target.value)}
                >
                    <option value="">All providers</option>
                    {[...new Set(rows.map((r) => r.source))].map((s) => (
                        <option key={s}>{s}</option>
                    ))}
                </select>
            </div>
            {!visible.length && <p>No matching entries.</p>}
            {visible.map((row, index) => {
                const tracking =
                    tracked?.id === row.id && row.source === "Steam";
                const key = destination(row);
                const Icon =
                    section === "Gaming"
                        ? Gamepad2
                        : section === "Registry"
                          ? Database
                          : row.source === "Windows"
                            ? AppWindow
                            : row.source === "GPU"
                              ? Monitor
                              : row.source === "CPU"
                                ? Cpu
                                : Microchip;
                return (
                    <article key={index}>
                        <span className="glyph">
                            <Icon size={19} />
                        </span>
                        <div className="flex-1 min-w-0">
                            <strong>{row.name}</strong>
                            <small className="block">
                                {row.source}{" "}
                                {row.version && " · " + row.version}
                            </small>
                        </div>
                        <small>
                            {tracking
                                ? "Tracking"
                                : row.transfer?.phase &&
                                    row.transfer.phase !== "Unknown"
                                  ? row.transfer.phase
                                  : "Status unknown"}
                        </small>
                        {section === "Gaming" && !(demo && tracking) && (
                            <div className="game-tools">
                                {demo &&
                                    !tracking &&
                                    row.source === "Steam" && (
                                        <button
                                            className="primary"
                                            onClick={() => request(row)}
                                        >
                                            Simulate update
                                        </button>
                                    )}
                                {!demo && row.actionable && (
                                    <>
                                        {row.source === "Steam" && (
                                            <button
                                                disabled={
                                                    tracked?.id === row.id
                                                }
                                                onClick={() => {
                                                    track(row);
                                                    setNotice("");
                                                }}
                                            >
                                                Track
                                            </button>
                                        )}
                                        <button
                                            className="primary"
                                            disabled={sending}
                                            onClick={() => request(row)}
                                        >
                                            {row.source === "Steam"
                                                ? "Update in Steam ↗"
                                                : "Check in Epic ↗"}
                                        </button>
                                    </>
                                )}
                            </div>
                        )}
                        {key &&
                            key !== "Windows" &&
                            !demo &&
                            (section !== "Gaming" || !row.actionable) && (
                                <button onClick={() => open(key)}>
                                    {key + " guide ↗"}
                                </button>
                            )}
                    </article>
                );
            })}
            <p className="note">{notes[section]}</p>
        </>
    );
}
