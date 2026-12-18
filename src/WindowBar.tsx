import { Minus, Square, X } from "lucide-react";

export function WindowBar() {
    const current = (window as any).__TAURI__?.window?.getCurrentWindow();
    if (!current) return null;
    return (
        <div className="window-bar">
            <div className="drag-area" data-tauri-drag-region />
            <button aria-label="Minimize" onClick={() => current.minimize()}>
                <Minus size={15} />
            </button>
            <button
                aria-label="Maximize or restore"
                onClick={() => current.toggleMaximize()}
            >
                <Square size={12} />
            </button>
            <button aria-label="Close window" onClick={() => current.close()}>
                <X size={16} />
            </button>
        </div>
    );
}
