import { defineConfig, devices } from "@playwright/test";

const externalBaseURL = process.env.PLAYWRIGHT_TEST_BASE_URL;
const localPort = Number(process.env.PLAYWRIGHT_TEST_PORT ?? 3100);
const localBaseURL = `http://127.0.0.1:${localPort}`;
const chromiumChannel = process.env.PLAYWRIGHT_CHROMIUM_CHANNEL;
const mobileChrome = process.env.PLAYWRIGHT_MOBILE_CHROME === "1";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [["list"], ["html", { open: "never" }]],
  webServer: externalBaseURL ? undefined : {
    command: `node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port ${localPort}`,
    url: localBaseURL,
    timeout: 120_000,
    env: {
      NEXT_PUBLIC_SUPABASE_URL: "https://placeholder.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "placeholder-anon-key",
    },
  },
  use: {
    baseURL: externalBaseURL || localBaseURL,
    storageState: process.env.PLAYWRIGHT_STORAGE_STATE,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "Desktop Chrome",
      use: { ...devices["Desktop Chrome"], channel: chromiumChannel },
    },
    {
      name: mobileChrome ? "Mobile Chrome" : "Mobile Safari",
      use: mobileChrome
        ? { ...devices["Pixel 7"], channel: chromiumChannel }
        : { ...devices["iPhone 14"] },
    },
  ],
});
