import { RefreshCw } from "lucide-react";

const issues: Record<string, { title: string; details: string }> = {
    WINGET_ALIAS: {
        title: "WinGet could not start",
        details:
            "Install or update App Installer in Microsoft Store. If it is installed, search Windows Settings for App execution aliases and enable winget.exe. Then retry the scan.",
    },
    MODULE_MISSING: {
        title: "Relève is missing a component",
        details:
            "Run the Relève setup again and launch the app from Start. Moving releve.exe alone leaves the WinGet module behind.",
    },
    MODULE_LOAD: {
        title: "Windows could not load the bundled WinGet module",
        details:
            "Reinstall Relève from its setup file. On a managed PC, check PowerShell permissions with your administrator.",
    },
    WINGET_SOURCE: {
        title: "WinGet source not recognized",
        details:
            "Relève requires the official winget source. Check your source configuration with winget source list. No sources have been changed.",
    },
    WINGET_SCAN: {
        title: "WinGet could not scan applications",
        details:
            "Check your internet connection and App Installer version. Run winget list --source winget in Terminal to review any pending agreements.",
    },
};

export function ScanHelp({
    error,
    cached,
    retry,
}: {
    error: string;
    cached: boolean;
    retry: () => void;
}) {
    const issue = Object.hasOwn(issues, error) ? issues[error] : undefined;
    return (
        <section role="alert" className="scan-help">
            <h2>{issue?.title ?? "Application scan unavailable"}</h2>
            <p>{issue?.details ?? error}</p>
            {cached && <p>Showing saved results. Updates are disabled.</p>}
            <header>
                <button onClick={retry}>
                    <RefreshCw size={16} />
                    Retry scan
                </button>
            </header>
        </section>
    );
}
