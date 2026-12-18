import { useEffect, useState } from "react";
import { Entry, native } from "./inventory";
import type { Transfer } from "./transfer";
import { TransferPanel } from "./TransferPanel";

function simulation(seconds: number): Transfer {
    if (seconds >= 27) return { phase: "Simulation complete" };
    if (seconds >= 22)
        return {
            phase: "Staging",
            done: Math.floor((seconds - 22) * 60) * 1048576,
            total: 300 * 1048576,
        };
    const fraction = Math.min(1, seconds / 22);
    return {
        phase: "Downloading",
        done: Math.floor(
            (fraction + 0.009 * Math.sin(seconds * 2)) * 420 * 1048576,
        ),
        total: 420 * 1048576,
    };
}
export function GameTransfer({
    game,
    demo,
    close,
}: {
    game: Entry;
    demo: boolean;
    close: () => void;
}) {
    const [value, setValue] = useState<Transfer>(
        game.transfer ?? { phase: "Waiting for Steam" },
    );
    const [error, setError] = useState(false);
    useEffect(() => {
        let stopped = false,
            timer: ReturnType<typeof setTimeout>;
        const start = performance.now();
        async function poll() {
            try {
                const next = demo
                    ? simulation((performance.now() - start) / 1000)
                    : await native<Transfer>("steam_status", {
                          id: Number(game.id),
                      });
                if (stopped) return;
                setError(false);
                if (next.phase === "Unknown") {
                    const changed =
                        next.build &&
                        game.transfer?.build &&
                        next.build !== game.transfer.build;
                    setValue({
                        phase: changed
                            ? "Installed build changed · rescan to refresh"
                            : "Waiting for Steam",
                    });
                    if (changed) return;
                } else if (next.phase === "Update required")
                    setValue({ phase: "Waiting for Steam" });
                else setValue(next);
                if (next.phase === "Simulation complete") return;
            } catch {
                if (stopped) return;
                setError(true);
                setValue({ phase: "Steam data unavailable" });
            }
            timer = setTimeout(poll, demo ? 750 : 2000);
        }
        void poll();
        return () => {
            stopped = true;
            clearTimeout(timer);
        };
    }, [game, demo]);
    return (
        <TransferPanel
            title={game.name}
            source={
                demo ? "Demo · Simulated transfer" : "Steam · Local manifest"
            }
            value={value}
        >
            <p>
                {demo
                    ? "Simulation only. No game files are changed."
                    : value.phase === "Waiting for Steam"
                      ? "Watching the local manifest. Steam controls when the download starts."
                      : error
                        ? "Try scanning the library again."
                        : "Measurements follow Steam’s saved counters and may lag. Estimates cover this phase only."}
            </p>
            <button onClick={close}>
                {demo ? "Close simulation" : "Stop tracking"}
            </button>
        </TransferPanel>
    );
}
