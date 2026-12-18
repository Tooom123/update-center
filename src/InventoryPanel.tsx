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
import { Entry, native, Report, Section, summarize } from "./inventory";

const notes = {
    Gaming: "Only verified local installations appear here. Relève tracks Steam transfers without launching a client. Steam and Epic manage game patches separately.",
    Registry:
        "Uninstall records may overlap with WinGet. These entries are excluded from dashboard counts.",
    Drivers:
        "Installed hardware and OS versions. Check Windows Update or the manufacturer for newer versions.",
};
function WindowsSearch({ demo }: { demo: boolean }) {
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
    const [tracked, track] = useState<Entry>();
    const panel = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (tracked) panel.current?.scrollIntoView({ block: "nearest" });
    }, [tracked]);
    if (!report) return <p role="status">Reading inventory…</p>;
    const rows = summarize(report, section);
    const visible = rows.filter(
        (r) =>
            (!source || source === r.source) &&
            r.name.toLowerCase().includes(query.toLowerCase()),
    );
    return (
        <>
            {section === "Drivers" && <WindowsSearch demo={demo} />}
            <div ref={panel}>
                {tracked && (
                    <GameTransfer
                        key={tracked.id}
                        game={tracked}
                        demo={demo}
                        close={() => track(undefined)}
                    />
                )}
                {report.warnings.map((w, i) => (
                    <p role="status" key={i}>
                        {w}
                    </p>
                ))}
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
                const phase = row.transfer?.phase;
                const canTrack =
                    row.source === "Steam" &&
                    phase &&
                    phase !== "Unknown" &&
                    phase !== "Update required";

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
                                : section !== "Gaming"
                                  ? "Status unknown"
                                  : canTrack
                                    ? phase
                                    : "Installed"}
                        </small>
                        {!tracking &&
                            section === "Gaming" &&
                            row.source === "Steam" &&
                            (canTrack || demo) && (
                                <button onClick={() => track(row)}>
                                    {demo
                                        ? "Simulate update"
                                        : "Track transfer"}
                                </button>
                            )}
                    </article>
                );
            })}
            <p className="note">{notes[section]}</p>
        </>
    );
}
