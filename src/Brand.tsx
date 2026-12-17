import {
    Box,
    Aperture,
    Orbit,
    AudioLines,
    Map,
    ArrowUpRight,
} from "lucide-react";
import type { Item } from "./provider";

export function Brand() {
    return (
        <div className="brand">
            <img src="/releve.svg" width="42" height="42" alt="" />
            Relève
        </div>
    );
}

// The folds echo the rising stroke in the mark.
export function Folds() {
    return (
        <svg
            className="folds"
            aria-hidden="true"
            viewBox="0 0 220 166"
            fill="none"
        >
            {Array.from({ length: 18 }, (_, i) => (
                <path
                    key={i}
                    d={`M-8 ${65 + i * 5} L${41 + i * 2} ${115 + i * 2} Q${58 + i * 2} ${132 + i * 2} ${75 + i * 2} ${115 + i * 2} L240 ${-50 + i * 4}`}
                    stroke="currentColor"
                    strokeWidth="1"
                />
            ))}
        </svg>
    );
}

const symbols = {
    "Demo.Canvas": Aperture,
    "Demo.Orbit": Orbit,
    "Demo.Atlas": Map,
    "Demo.Studio": AudioLines,
};
export function Identity({ item, demo }: { item: Item; demo: boolean }) {
    const Symbol =
        demo && Object.hasOwn(symbols, item.id)
            ? symbols[item.id as keyof typeof symbols]
            : Box;
    return (
        <div className="identity">
            <span
                aria-hidden="true"
                className={"glyph " + (demo ? item.id.split(".")[1] : "")}
            >
                <Symbol size={20} strokeWidth={1.8} />
            </span>
            <div>
                <strong>{item.name || item.id}</strong>
                <small>{item.id}</small>
            </div>
        </div>
    );
}
export function UpdateMessage({ count }: { count: number }) {
    return (
        <span className="message">
            <ArrowUpRight size={22} />
            {count === 1 ? "1 update available" : count + " updates available"}
        </span>
    );
}
