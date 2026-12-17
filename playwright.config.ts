import { defineConfig } from "@playwright/test";
export default defineConfig({
    testDir: "tests",
    workers: 1,
    timeout: process.env.CI ? 90000 : 15000,
    use: {
        baseURL: "https://desktop.test",
        channel: process.env.CI ? "msedge" : undefined,
        viewport: { width: 1080, height: 740 },
        launchOptions: {
            executablePath: process.env.CHROMIUM_PATH,
            timeout: process.env.CI ? 90000 : 30000,
        },
    },
});
