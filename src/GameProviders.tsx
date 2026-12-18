import { useState } from "react";
import { native, type Entry } from "./inventory";

type Game = Pick<Entry, "name" | "id" | "version">;

export function GameProviders({
    lock,
    record,
}: {
    lock: (busy: boolean) => void;
    record: (text: string) => void;
}) {
    const [games, setGames] = useState<Game[]>([]);
    const [selected, select] = useState<Game>();
    const [message, show] = useState("");
    const [busy, setBusy] = useState(false);
    const [query, search] = useState("");
    async function run(
        action: "steam_background" | "legendary_games" | "legendary_update",
    ) {
        if (busy) return;
        setBusy(true);
        lock(true);
        select(undefined);
        const update = action === "legendary_update" && selected;
        show(
            update
                ? "Checking and updating " + update.name + "… Keep Relève open."
                : "Checking provider…",
        );
        try {
            if (action === "legendary_games") {
                setGames([]);
                const result = await native<Game[]>(action);
                setGames(result);
                search("");
                show(
                    result.length
                        ? result.length + " managed by Legendary"
                        : "No verified Windows games managed by Legendary.",
                );
            } else {
                const result = await native<string>(
                    action,
                    update ? { id: update.id } : undefined,
                );
                show(result);
                if (update)
                    record("Legendary · " + update.name + " · " + result);
            }
        } catch (e) {
            show(String(e));
            if (update)
                record("Legendary · " + update.name + " · " + String(e));
        } finally {
            if (update) setGames([]);
            setBusy(false);
            lock(false);
        }
    }
    return (
        <details className="game-providers">
            <summary>Game updates</summary>
            <p>
                Steam can run minimized and use its own download schedule.
                Sign-in may appear. This does not start a specific game.
            </p>
            <button disabled={busy} onClick={() => run("steam_background")}>
                Start Steam minimized
            </button>
            <p>
                Legendary can update games it already manages. See Settings for
                setup. Official launcher installations are never imported
                automatically.
            </p>
            <button disabled={busy} onClick={() => run("legendary_games")}>
                Load Legendary games
            </button>
            {message && <p role="status">{message}</p>}
            {busy && <progress aria-label="Game provider activity" />}
            {selected ? (
                <section>
                    <h2>{selected.name}</h2>
                    <p>
                        Installed version {selected.version}. Check for an
                        update and apply it if available? Close the game and
                        other launchers first. Download size and target version
                        are unknown.
                    </p>
                    <button onClick={() => select(undefined)}>Cancel</button>{" "}
                    <button
                        className="primary"
                        onClick={() => run("legendary_update")}
                    >
                        Confirm game update
                    </button>
                </section>
            ) : (
                !busy &&
                games.length > 0 && (
                    <>
                        <input
                            type="search"
                            aria-label="Search Legendary games"
                            placeholder="Search Legendary games"
                            value={query}
                            onChange={(e) => search(e.target.value)}
                        />
                        {games
                            .filter((g) =>
                                g.name
                                    .toLowerCase()
                                    .includes(query.trim().toLowerCase()),
                            )
                            .map((g) => (
                                <article key={g.id}>
                                    <div className="flex-1 min-w-0">
                                        <strong>{g.name}</strong>
                                        <small className="block">
                                            Legendary · {g.version}
                                        </small>
                                    </div>
                                    <button onClick={() => select(g)}>
                                        Check and update
                                    </button>
                                </article>
                            ))}
                    </>
                )
            )}
        </details>
    );
}
