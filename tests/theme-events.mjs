import { chromium } from "playwright";
import assert from "node:assert/strict";
const base = process.env.FEST_URL || "http://localhost:4321";
const b = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1440, 390, 320]) {
    const p = await b.newPage({
      viewport: { width, height: 850 },
      colorScheme: "light",
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(5500);
    await p.goto(base + "/#flagship");
    await p.locator(".theme-key").waitFor();
    assert.equal(
      await p.locator(".event-group").first().getAttribute("id"),
      "flagship",
    );
    assert.equal(
      await p.locator("#non-technical #event-5 h4").innerText(),
      "IPL Auction",
    );
    await p.waitForTimeout(550);
    await p.screenshot({ path: "/tmp/main-event-" + width + ".png" });
    await p.locator('#event-4 .listing a[href^="/register"]').click();
    await p.locator(".choice.picked").waitFor();
    const detail = p.locator('.option:has([aria-label="Prompt Engineering"])');
    await detail.locator("summary").click();
    await detail.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await p.waitForTimeout(200);
    await p.screenshot({ path: "/tmp/contrast-" + width + ".png" });
    const check = async (theme) => {
      await p.waitForSelector("html[data-theme=" + theme + "]");
      const ratio = await detail
        .locator("details p")
        .first()
        .evaluate((el) => {
          const L = (c) =>
            c
              .match(/\d+/g)
              .slice(0, 3)
              .map((n) => n / 255)
              .reduce(
                (v, k, i) =>
                  v +
                  [0.2126, 0.7152, 0.0722][i] *
                    (k <= 0.04045 ? k / 12.92 : ((k + 0.055) / 1.055) ** 2.4),
                0,
              );
          const a = L(getComputedStyle(el).color),
            b = L(getComputedStyle(document.body).backgroundColor);
          return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        });
      console.log(width, theme, ratio.toFixed(2));
      assert(ratio >= 4.5);
    };
    await check("light");
    await p.emulateMedia({ colorScheme: "dark" });
    await check("dark");
    await p.emulateMedia({ colorScheme: "light" });
    await check("light");
    await p.locator(".theme-key").click();
    await check("dark");
    assert(await p.getByLabel("IPL Auction", { exact: true }).isDisabled());
    await p.getByLabel("Prompt Engineering", { exact: true }).uncheck();
    await p.getByLabel("IPL Auction", { exact: true }).check();
    assert.equal(await p.locator(".choice input:disabled").count(), 8);
    await p.close();
  }
} finally {
  await b.close();
}
