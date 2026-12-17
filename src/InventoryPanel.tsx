import { useState } from "react";
import { destination, native, Report, Section, summarize } from "./inventory";

const notes = {
    Gaming: "Local library entries may include tools and demos. Check each launcher for updates.",
    Registry:
        "Uninstall records may overlap with WinGet. These entries are excluded from dashboard counts.",
    Drivers:
        "Installed hardware and OS versions. Check Windows Update or the manufacturer for newer versions.",
};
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
            <p>{notes[section]}</p>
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
                        {key && !demo && (
                            <button onClick={() => open(key)}>
                                {key === "Windows"
                                    ? "Open Windows Update"
                                    : key + " guide ↗"}
                            </button>
                        )}
                    </article>
                );
            })}
        </>
    );
}
