import { defineConfig } from "@playwright/test";

/** Smoke tests for the critical flow. Expects both servers running:
 *  backend on :8000 (MOCK_LLM=1 is fine) and frontend on :3000. */
export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  use: {
    baseURL: "http://localhost:3000",
  },
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
