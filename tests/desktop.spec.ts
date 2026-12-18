import { readFileSync } from "node:fs";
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
    await expect(
        page.locator("article").filter({ hasText: /Simulated success/ }),
    ).toContainText("Demo.Canvas");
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
    await page.getByRole("button", { name: "Options for Orbit" }).click();
    await page.getByText("Exclude from updates").click();
    await expect(
        page.locator("article").getByText("Excluded", { exact: true }),
    ).toBeVisible();
    await page.getByText("Settings", { exact: true }).click();
    await page.getByRole("radio", { name: "Dark" }).check();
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
test("Windows Update and game inventory stay inside Pulse", async ({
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
    await expect(page.getByText("Open Windows Update")).toHaveCount(0);
    await page.getByText("Gaming", { exact: true }).click();
    await expect(page.locator("article")).toHaveCount(2);
    await expect(page.locator("article button")).toHaveCount(0);
    const calls = await page.evaluate(() => (window as any).calls as string[]);
    expect(calls).toContain("windows_updates");
    expect(
        calls.some((s) => s.startsWith("destination") || s === "game_action"),
    ).toBe(false);
    expect(calls).not.toContain("upgrade");
});
test("compact desktop scrolls within the application list only", async ({
    page,
}) => {
    await page.setViewportSize({ width: 800, height: 540 });
    await page.goto("/?demo");
    await page.getByText("Update All (2)").waitFor();
    await page.getByText("Studio", { exact: true }).scrollIntoViewIfNeeded();
    await expect(page.getByText("Studio", { exact: true })).toBeInViewport({
        ratio: 1,
    });
    await expect(page.locator("aside")).toBeInViewport({ ratio: 1 });
    expect(
        await page.evaluate(() => document.documentElement.scrollHeight),
    ).toBe(540);
    await page.getByRole("button", { name: "Options for Canvas" }).click();
    await page.keyboard.press("Escape");
    await expect(page.getByText("Exclude from updates")).toHaveCount(0);
    await expect(
        page.getByRole("button", { name: "Options for Canvas" }),
    ).toBeFocused();
});
test("large catalogs wrap identifiers and keep the sidebar in view", async ({
    page,
}) => {
    await page.setViewportSize({ width: 800, height: 540 });
    await page.addInitScript(() => {
        Object.assign(window, {
            __TAURI__: {
                core: {
                    invoke: async (command: string) =>
                        command === "scan"
                            ? Array.from({ length: 60 }, (_, i) => ({
                                  id:
                                      "Publisher." +
                                      "DesktopApplication".repeat(3) +
                                      i,
                                  name: "Very long application name " + i,
                                  version: "2026.12.17.202612170001",
                                  target: "2027.02.23.202702230001",
                              }))
                            : { rows: [], warnings: [] },
                },
            },
        });
    });
    await page.goto("/");
    await page.locator("article").last().scrollIntoViewIfNeeded();
    await expect(page.locator("article").last()).toBeInViewport();
    await expect(page.locator("aside")).toBeInViewport({ ratio: 1 });
    expect(
        await page
            .locator("main")
            .evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBe(0);
    await page
        .getByRole("button", {
            name: "Options for Very long application name 59",
        })
        .click();
    await expect(page.getByText("Exclude from updates")).toBeInViewport({
        ratio: 1,
    });
});
test("missing WinGet offers inline setup instructions and a safe retry", async ({
    page,
}) => {
    await page.addInitScript(() => {
        let ready = false;
        Object.assign(window, {
            __TAURI__: {
                core: {
                    invoke: async (command: string, args?: { key: string }) => {
                        if (command === "scan") {
                            if (!ready) {
                                ready = true;
                                throw "WINGET_ALIAS";
                            }
                            return [
                                {
                                    name: "Sample",
                                    id: "Vendor.Sample",
                                    version: "1",
                                    target: "2",
                                },
                            ];
                        }
                        return { rows: [], warnings: [] };
                    },
                },
            },
        });
    });
    await page.goto("/");
    await expect(page.getByRole("alert")).toContainText(
        "WinGet could not start",
    );
    await expect(page.getByText("Update All (0)")).toBeDisabled();
    await expect(page.getByRole("alert")).toContainText("Microsoft Store");
    await page.getByText("Retry scan").click();
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(page.getByText("Update All (1)")).toBeEnabled();
});
test("only active Steam transfers can be tracked without opening an external app", async ({
    page,
}) => {
    await page.addInitScript(() => {
        const requests: unknown[] = [];
        Object.assign(window, {
            requests,
            __TAURI__: {
                core: {
                    invoke: async (command: string, args: any) => {
                        if (command === "scan") return [];
                        if (command === "devices")
                            return { rows: [], warnings: [] };
                        if (command === "libraries")
                            return {
                                warnings: [],
                                rows: ["Steam", "Epic Games"].map(
                                    (source, i) => ({
                                        name: "Title " + i,
                                        source,
                                        id: String(i + 1),
                                        version: "1",
                                        transfer:
                                            i === 0
                                                ? {
                                                      phase: "Downloading",
                                                      done: 100,
                                                      total: 1024,
                                                  }
                                                : null,
                                    }),
                                ),
                            };
                        if (command === "game_action") {
                            requests.push(args);
                            return;
                        }
                        if (command === "steam_status" && args.id === 1)
                            return {
                                phase: "Downloading",
                                done: 512,
                                total: 1024,
                            };
                        throw Error("Unexpected command");
                    },
                },
            },
        });
    });
    await page.goto("/");
    await page.getByText("Gaming", { exact: true }).click();
    await page.getByRole("button", { name: "Track transfer" }).click();
    await expect(page.getByRole("progressbar")).toHaveAttribute(
        "aria-valuenow",
        "50",
    );
    await page.getByText("Stop tracking").click();
    await expect(page.getByRole("progressbar")).toHaveCount(0);
    await expect(
        page
            .locator("article")
            .filter({ hasText: "Epic Games" })
            .getByRole("button"),
    ).toHaveCount(0);
    expect(await page.evaluate(() => (window as any).requests)).toEqual([]);
});
test("real queue accepts numeric transfer events without treating a transfer as an install result", async ({
    page,
}) => {
    await page.addInitScript(() => {
        class Channel {
            onmessage = (_v: number[]) => {};
        }
        Object.assign(window, {
            __TAURI__: {
                core: {
                    Channel,
                    invoke: async (command: string, args: any) => {
                        if (command === "scan")
                            return [
                                {
                                    name: "Editor",
                                    id: "Vendor.Editor",
                                    version: "1",
                                    target: "2",
                                },
                            ];
                        if (command === "upgrade") {
                            Object.assign(window, {
                                sample: args.samples.onmessage,
                            });
                            args.samples.onmessage([512, 1024]);
                            await new Promise((resolve) =>
                                Object.assign(window, { finish: resolve }),
                            );
                            return "WinGet succeeded";
                        }
                        return { rows: [], warnings: [] };
                    },
                },
            },
        });
    });
    await page.goto("/");
    await page.getByText("Update All (1)").click();
    await page.getByText("Confirm installation (1)").click();
    await expect(page.getByRole("progressbar")).toHaveAttribute(
        "aria-valuenow",
        "50",
    );
    await expect(page.getByText("WinGet succeeded")).toHaveCount(0);
    await page.waitForTimeout(1050);
    await page.evaluate(() => (window as any).sample([700, 1024]));
    await expect(page.getByText(/kbit\/s/)).toBeVisible();
    await page.evaluate(() => (window as any).sample([800, 1024]));
    await expect(page.locator(".speed-chart")).toBeVisible();
    await page.evaluate(() => (window as any).sample([42, 0]));
    await expect(page.getByRole("progressbar")).toHaveAttribute(
        "aria-valuenow",
        "42",
    );
    await expect(page.getByText(/kbit\/s/)).toHaveCount(0);
    await page.evaluate(() => (window as any).finish());
    await expect(page.getByText("WinGet succeeded")).toBeVisible();
});

test("overview shows rated updates and refreshes on restart", async ({
    page,
}) => {
    await page.goto("/?demo");
    await page.getByText("Windows security updates", { exact: true }).click();
    await page.getByText("Check Windows updates").click();
    await expect(page.getByText(/Critical/)).toBeVisible();
    await expect(page.getByText("Demo quality update")).toHaveCount(0);
    await page.getByText("Drivers", { exact: true }).click();
    await expect(page.getByText("Demo quality update")).toBeVisible();
    await page.evaluate(() => {
        const data = JSON.parse(localStorage.Demoinventory);
        data.rows[1].since = Date.now() - 35 * 86400000;
        data.rows[1].name = "Stale";
        localStorage.Demoinventory = JSON.stringify(data);
    });
    await page.reload();
    await page.getByLabel(/Oldest pending/).check();
    await expect(page.locator("article").first()).toContainText("Orbit");
    await expect(page.locator("article").first()).toContainText("Pending 35 d");
});

test("watching a pending game reads only the selected Steam manifest", async ({
    page,
}) => {
    await page.addInitScript(() => {
        Object.assign(window, {
            __TAURI__: {
                core: {
                    invoke: async (command: string, args: any) => {
                        if (command === "scan") return [];
                        if (command === "devices")
                            return { rows: [], warnings: [] };
                        if (command === "libraries")
                            return {
                                rows: [
                                    {
                                        source: "Steam",
                                        name: "Pending title",
                                        id: "42",
                                        version: "1",
                                        transfer: { phase: "Update required" },
                                    },
                                ],
                                warnings: [],
                            };
                        if (command === "steam_status" && args.id === 42)
                            return { phase: "Update required" };
                        throw Error("Unexpected command");
                    },
                },
            },
        });
    });
    await page.goto("/");
    await page.getByText("Gaming", { exact: true }).click();
    await page.getByText("Watch for download").click();
    await expect(page.getByText("Waiting for Steam")).toBeVisible();
    await expect(page.getByRole("progressbar")).not.toHaveAttribute(
        "aria-valuenow",
        /.+/,
    );
    await page.getByText("Stop tracking").click();
});

test("desktop window actions, version and game provider consent", async ({
    page,
}) => {
    await page.addInitScript(() => {
        const calls: string[] = [];
        Object.assign(window, {
            calls,
            __TAURI__: {
                window: {
                    getCurrentWindow: () => ({
                        minimize: () => calls.push("minimize"),
                        toggleMaximize: () => calls.push("maximize"),
                        close: () => calls.push("close"),
                    }),
                },
                core: {
                    invoke: async (command: string, args?: any) => {
                        calls.push(command + (args?.id ?? ""));
                        if (command === "scan") return [];
                        if (command === "legendary_games")
                            return [
                                { id: "test42", name: "Example", version: "1" },
                            ];
                        if (command === "legendary_update")
                            return "Installed version 2";
                        if (command === "steam_background")
                            return "Steam startup requested";
                        return { rows: [], warnings: [] };
                    },
                },
            },
        });
    });
    await page.setViewportSize({ width: 800, height: 540 });
    await page.goto("/");
    for (const name of ["Minimize", "Maximize or restore", "Close window"])
        await page.getByRole("button", { name }).click();
    await page.getByText("Settings", { exact: true }).click();
    await expect(page.locator(".build-version")).toContainText(
        "v" +
            JSON.parse(readFileSync("src-tauri/tauri.conf.json", "utf8"))
                .version,
    );
    await page.getByText("Gaming", { exact: true }).click();
    await page.getByText("Game updates", { exact: true }).click();
    await page.getByText("Start Steam minimized").click();
    await expect(page.getByText("Steam startup requested")).toBeVisible();
    await page.getByText("Load Legendary games").click();
    await page.getByText("Check and update").click();
    await page.getByText("Cancel", { exact: true }).click();
    expect(await page.evaluate(() => (window as any).calls)).not.toContain(
        "legendary_updatetest42",
    );
    await page.getByText("Check and update").click();
    await page.getByText("Confirm game update").click();
    await expect(page.getByText("Installed version 2")).toBeVisible();
    expect(await page.evaluate(() => (window as any).calls)).toEqual(
        expect.arrayContaining([
            "minimize",
            "maximize",
            "close",
            "legendary_updatetest42",
        ]),
    );
});

test("Pulse limits review to filtered updates and supports keyboard navigation", async ({
    page,
}) => {
    await page.goto("/?demo");
    await expect(page).toHaveTitle("Pulse");
    await expect(page.locator(".brand")).toHaveText("Pulse");
    await page.getByText("Update All (2)").click();
    await page.getByText("Deselect all").click();
    await expect(page.getByText("Confirm installation (0)")).toBeDisabled();
    await page.getByText("Select all", { exact: true }).click();
    await expect(page.getByText("Confirm installation (2)")).toBeEnabled();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+f");
    await expect(page.getByLabel("Search applications")).toBeFocused();
    await page.keyboard.type("Orbit");
    await page.getByText("Update visible (1)").click();
    await expect(page.locator(".review article")).toHaveCount(1);
    await expect(page.locator(".review")).not.toContainText("Canvas");
    await page.getByText("Confirm installation (1)").click();
    await expect(page.locator(".event")).toContainText("Demo.Orbit");
    await page.keyboard.press("Control+f");
    await expect(page.getByLabel("Search history")).toBeFocused();
    await page.keyboard.type("canvas");
    await expect(page.getByText("No matching results.")).toBeVisible();
    await page.getByLabel("Search history").fill("orbit");
    await expect(page.locator(".event")).toContainText("Demo.Orbit");
    await page.getByText("Overview", { exact: true }).click();
    await expect(page.getByText("Update All (1)")).toBeEnabled();
});

test("failed package does not block the rest and admin retry is explicit", async ({
    page,
}) => {
    await page.addInitScript(() => {
        const calls: unknown[] = [];
        Object.assign(window, {
            calls,
            __TAURI__: {
                core: {
                    Channel: class {},
                    invoke: async (command: string, args: any) => {
                        if (command === "scan")
                            return ["One", "Two"].map((name) => ({
                                name,
                                id: "Vendor." + name,
                                version: "1",
                                target: "2",
                            }));
                        if (command === "upgrade") {
                            calls.push([args.id, args.admin]);
                            if (args.id === "Vendor.One" && !args.admin)
                                return { failure: "Installer error 1603" };
                            return "WinGet succeeded";
                        }
                        return { rows: [], warnings: [] };
                    },
                },
            },
        });
    });
    await page.goto("/");
    await page.getByText("Update All (2)").click();
    await expect(page.getByLabel(/Request administrator/)).toHaveCount(0);
    await page.getByText("Confirm installation (2)").click();
    await expect(page.getByText(/1 succeeded · 1 failed/)).toBeVisible();
    await expect(page.getByText(/Installer error 1603/)).toBeVisible();
    await page.getByText("Review retry for One").click();
    await expect(page.getByLabel(/Request administrator/)).not.toBeChecked();
    await page.getByLabel(/Request administrator/).check();
    await page.getByText("Confirm installation (1)").click();
    await expect
        .poll(() => page.evaluate(() => (window as any).calls))
        .toEqual([
            ["Vendor.One", false],
            ["Vendor.Two", false],
            ["Vendor.One", true],
        ]);
});
