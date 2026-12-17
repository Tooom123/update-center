import { defineConfig } from "@playwright/test";
export default defineConfig({
    testDir: "tests",
    workers: 1,
    timeout: 15000,
    use: {
        baseURL: "https://desktop.test",
        channel: process.env.CI ? "msedge" : undefined,
        viewport: { width: 1080, height: 740 },
        launchOptions: { executablePath: process.env.CHROMIUM_PATH },
    },
});
