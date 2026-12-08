/**
 * Re-renders public/stills/{id}-{side}-{view}.webp from the live 3D belt.
 * Run with the site up (npm run dev), then: npm run stills [-- http://localhost:3000]
 * Needs Chromium once: npx playwright install chromium
 */
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";

const url = process.argv[2] ?? "http://localhost:3000";
const browser = await chromium.launch();
// 1440 x 1000 at 1.5x fills the desktop stage (340 px tall) -> 2160 x 510 stills.
// Reduced motion makes FLIP instant, so every frame is a resting state.
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1.5, reducedMotion: "reduce" });
await page.goto(`${url}/?capture`);
await page.waitForSelector(".gl.on", { timeout: 60000 });

const settle = () => page.waitForFunction(() => window.__belt && !window.__belt.isAnimating);
const grab = () =>
  page.evaluate(() => {
    window.__belt.renderNow();
    return document.querySelector(".stage canvas").toDataURL("image/webp", 0.9);
  });

const swatches = page.locator(".cws button");
const n = await swatches.count();
let saved = 0;
for (let i = 0; i < n; i++) {
  const id = (await swatches.nth(i).innerText()).trim().slice(0, 2);
  for (const view of ["closed", "flat"]) {
    await swatches.nth(i).click(); // resets to side A
    await page.getByRole("button", { name: view.toUpperCase(), exact: true }).click();
    for (const side of ["a", "b"]) {
      if (side === "b") await page.locator(".flip").click();
      await settle();
      await page.waitForTimeout(150);
      const data = await grab();
      if (!data.startsWith("data:image/webp")) throw new Error("browser could not encode WebP");
      writeFileSync(`public/stills/${id}-${side}-${view}.webp`, Buffer.from(data.split(",")[1], "base64"));
      saved++;
      console.log(`public/stills/${id}-${side}-${view}.webp`);
    }
  }
}
await browser.close();
if (saved !== n * 4) throw new Error(`expected ${n * 4} stills, saved ${saved}`);
