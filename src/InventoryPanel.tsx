import { useState } from "react";
import { destination, native, Report, Section, summarize } from "./inventory";

const notes = {
    Gaming: "Local library entries may include tools and demos. Check each launcher for updates.",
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
        <section>
            <h2>Windows Update</h2>
            <p>
                Search your configured Windows update service for applicable
                updates. Review and install in Windows Settings.
            </p>
            <header className="flex-wrap">
                <button disabled={pending} onClick={check}>
                    {pending ? "Searching…" : "Check Windows updates"}
                </button>
                {!demo && (
                    <button onClick={() => open("Windows")}>
                        Open Windows Update
                    </button>
                )}
            </header>
            {error && <p role="alert">{error}</p>}
            {titles && (
                <>
                    <p role="status">
                        {titles.length} applicable updates reported
                    </p>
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
            <p>{notes[section]}</p>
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
            {report.warnings.map((w, i) => (
                <p role="status" key={i}>
                    {w}
                </p>
            ))}
            {error && <p role="alert">{error}</p>}
            <header className="flex-wrap">
                <input
                    type="search"
                    aria-label="Search inventory"
                    placeholder="Search inventory"
                    value={query}
                    onChange={(e) => search(e.target.value)}
                />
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
                <small>{visible.length} entries</small>
            </header>
            {!visible.length && <p>No matching entries.</p>}
            {visible.map((row, index) => {
                const key = destination(row);
                return (
                    <article key={index}>
                        <div className="flex-1 min-w-0">
                            {row.name}
                            <small className="block">
                                {row.source}{" "}
                                {row.version && " · " + row.version}
                            </small>
                        </div>
                        <small>Update status unknown</small>
                        {key && key !== "Windows" && !demo && (
                            <button onClick={() => open(key)}>
                                {key + " guide ↗"}
                            </button>
                        )}
                    </article>
                );
            })}
        </>
    );
}
