import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";

const url = "http://127.0.0.1:3117";
const installedChrome = process.platform === "win32" &&
  existsSync("C:/Program Files/Google/Chrome/Application/chrome.exe");

export default defineConfig({
  testDir: "e2e",
  workers: 1,
  timeout: 120000,
  use: {
    baseURL: url,
    navigationTimeout: 90000,
    channel: installedChrome ? "chrome" : undefined,
    screenshot: "only-on-failure",
  },
  webServer: {
    // Override .env.local even on shells that drop empty variables. providers() trims these.
    env: { GROQ_API_KEY: " ", OPENROUTER_API_KEY: " ", OPENROUTER_MODEL: " ", LLM_CACHE: "0" },
    command: "npm run start -- --hostname 127.0.0.1 --port 3117",
    url,
    reuseExistingServer: false,
  },
});
