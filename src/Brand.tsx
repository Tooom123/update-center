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
            <g stroke="currentColor" strokeWidth="1.25">
                <path d="M-20 142 30 59H89L47 129H-12M-12 142 34 66H76L42 122H-12" />
                <path d="M82 149 148 39H235 M99 149 159 50H235 M116 149 169 61H235" />
                <path d="M134 149 170 89H230M151 149 181 100H230" />
            </g>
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
