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
            <img src="/pulse.svg" width="42" height="42" alt="" />
            Pulse
        </div>
    );
}

export function Waveform() {
    return (
        <svg
            className="waveform"
            aria-hidden="true"
            viewBox="0 0 220 132"
            fill="none"
        >
            {[0, 1, 2, 3, 4].map((i) => (
                <path
                    key={i}
                    d="M-5 60H50Q55 60 58 54L74 17Q76 12 78 19L100 105Q102 112 105 105L128 43Q130 37 134 43L143 57Q145 60 150 60H230"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    transform={`translate(0 ${i * 6})`}
                    opacity={1 - i * 0.16}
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
            <span aria-hidden="true" className="glyph">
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
