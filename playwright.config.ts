import { defineConfig, devices } from "@playwright/test";

const PORT = 3200;

/** The AI is off, so tests cost nothing and always give the same result. Runs against the production build: `npm run build` first, with the database running and filled. */
export default defineConfig({
  testDir: "e2e",
  forbidOnly: Boolean(process.env.CI),
  use: { ...devices["Pixel 7"], baseURL: `http://localhost:${PORT}` },
  webServer: { command: `npm run start -- -p ${PORT}`, url: `http://localhost:${PORT}/robots.txt`, env: { ASK_DAILY_LIMIT: "0" } },
});
