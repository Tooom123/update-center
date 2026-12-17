import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
    await page.route("https://desktop.test/**", (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path === "/") return route.fulfill({ path: "dist/index.html" });
        if (/^\/assets\/[\w.-]+$/.test(path))
            return route.fulfill({ path: "dist" + path });
        return route.abort();
    });
});

test("review, deselect and confirm one simulated update", async ({ page }) => {
    await page.goto("/?demo");
    await page.getByRole("button", { name: "Update All (2)" }).click();
    await page.getByLabel(/Orbit/).uncheck();
    await page
        .getByRole("button", { name: "Confirm installation (1)" })
        .click();
    await expect(page.getByText(/Simulated success/)).toContainText(
        "Demo.Canvas",
    );
    await page.getByRole("button", { name: "Overview" }).click();
    await expect(
        page.getByRole("button", { name: "Update All (1)" }),
    ).toBeEnabled();
    await page
        .getByLabel("Status", { exact: true })
        .selectOption({ label: "Up to date" });
    await expect(page.locator("article")).toHaveCount(2);
    await page.reload();
    await page.getByRole("button", { name: "History" }).click();
    await expect(page.locator("article")).toHaveCount(1);
});
test("cancel remaining work and persist preferences", async ({ page }) => {
    await page.goto("/?demo");
    await page.getByText("Update All (2)").click();
    await page.getByText("Confirm installation (2)").click();
    await page.getByText("Cancel remaining").click();
    await expect(page.getByText(/1 skipped/)).toBeVisible();
    await page.getByText("Installed", { exact: true }).click();
    await page.getByLabel("Exclude", { exact: true }).check();
    await page.getByText("Settings", { exact: true }).click();
    await page.getByLabel("Appearance").selectOption("Dark");
    await page.reload();
    await expect(page.locator("[data-theme]")).toHaveAttribute(
        "data-theme",
        "Dark",
    );
    await expect(page.getByText("Update All (1)")).toBeEnabled();
});
test("library and hardware tabs remain detection only", async ({ page }) => {
    await page.setViewportSize({ width: 800, height: 540 });
    await page.goto("/?demo");
    for (const title of ["Gaming", "Drivers", "Registry"]) {
        await page.getByText(title, { exact: true }).click();
        await expect(page.locator("article").first()).toBeVisible();
        await expect(
            page.getByRole("button", { name: "Update All" }),
        ).toHaveCount(0);
        expect(
            await page.evaluate(() => document.body.scrollWidth),
        ).toBeLessThanOrEqual(800);
    }
});
test("browser never falls back to demo", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("alert")).toContainText(
        "Windows desktop required",
    );
    await expect(page.getByText("Update All (0)")).toBeDisabled();
});
test("Windows Update and launcher actions stay outside the installation queue", async ({
    page,
}) => {
    await page.addInitScript(() => {
        const calls: string[] = [];
        Object.assign(window, {
            calls,
            __TAURI__: {
                core: {
                    invoke: async (command: string, args?: { key: string }) => {
                        calls.push(command + (args?.key || ""));
                        if (command === "scan") return [];
                        if (command === "devices")
                            return { rows: [], warnings: [] };
                        if (command === "windows_updates")
                            return ["Example patch"];
                        if (command === "libraries")
                            return {
                                rows: ["Steam", "Epic Games"].map((source) => ({
                                    source,
                                    name: "Game",
                                    version: "1",
                                    id: "1",
                                })),
                                warnings: [],
                            };
                    },
                },
            },
        });
    });
    await page.goto("/");
    await page.getByText("Drivers", { exact: true }).click();
    await page.getByText("Check Windows updates").click();
    await expect(page.getByText("Example patch")).toBeVisible();
    await page.getByText("Open Windows Update").click();
    await page.getByText("Gaming", { exact: true }).click();
    await page.getByText("Open Steam downloads").click();
    await page.getByText("Open Epic Games Launcher").click();
    const calls = await page.evaluate(() => (window as any).calls as string[]);
    expect(calls.slice(-4)).toEqual([
        "windows_updates",
        "destinationWindows",
        "destinationSteamDownloads",
        "destinationEpicLauncher",
    ]);
    expect(calls).not.toContain("upgrade");
});
