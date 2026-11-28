import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  timeout: 60_000,
  use: {
    baseURL: "http://localhost:3080",
    trace: "on-first-retry",
    screenshot: "on",
    // Opcional: si `npx playwright install chromium` no puede descargar el navegador
    // (red restringida), se puede usar un Chrome ya instalado: CHROME_PATH=/ruta/a/chrome
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  },
  reporter: [["list"], ["html", { open: "never" }]],
});
