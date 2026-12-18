import { useRef, useState } from "react";
import { Ellipsis, ListMinus, ListPlus } from "lucide-react";

export function PackageActions({
    name,
    excluded,
    disabled,
    onToggle,
    onUpdate,
}: {
    name: string;
    excluded: boolean;
    disabled: boolean;
    onToggle: () => void;
    onUpdate: () => void;
}) {
    const trigger = useRef<HTMLButtonElement>(null);
    const [open, setOpen] = useState(false);
    const Icon = excluded ? ListPlus : ListMinus;
    function close() {
        setOpen(false);
        trigger.current?.focus();
    }
    return (
        <div className="actions">
            {excluded ? (
                <small>Excluded</small>
            ) : (
                <button
                    aria-label={"Update " + name}
                    disabled={disabled}
                    onClick={onUpdate}
                >
                    Update
                </button>
            )}
            <div
                className="options"
                onBlur={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget))
                        setOpen(false);
                }}
                onKeyDown={(e) => {
                    if (e.key === "Escape") close();
                }}
            >
                <button
                    ref={trigger}
                    className="more"
                    aria-label={"Options for " + name}
                    aria-expanded={open}
                    onClick={() => setOpen(!open)}
                >
                    <Ellipsis size={19} />
                </button>
                {open && (
                    <button
                        className="option"
                        onClick={() => {
                            close();
                            onToggle();
                        }}
                    >
                        <Icon size={16} />
                        {excluded
                            ? "Include in updates"
                            : "Exclude from updates"}
                    </button>
                )}
            </div>
        </div>
    );
}
