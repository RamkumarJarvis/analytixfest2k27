import { chromium } from "playwright";
import assert from "node:assert/strict";
const base = process.env.FEST_URL || "http://localhost:4321";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [390, 320, 1440]) {
    const page = await browser.newPage({
      colorScheme: "dark",
      viewport: { width, height: 844 },
      hasTouch: width < 600,
      isMobile: width < 600,
      reducedMotion: "reduce",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(6500);
    const shot = async (name) => {
      await page.screenshot({
        path: "/tmp/afshell-" + width + "-" + name + ".png",
      });
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name,
      );
    };
    const sizes = () =>
      page.evaluate(() =>
        [".mast nav", ".footer-content", ".footer-mark"].map((s) => {
          const r = document.querySelector(s).getBoundingClientRect();
          return [r.x, r.width];
        }),
      );
    let resume;
    const loaded = new Promise((resolve) => {
      resume = resolve;
    });
    if (width === 390) {
      await page.route("**/wizard-4.*.js", async (route) => {
        await loaded;
        await route.continue();
      });
    }
    await page.goto(base + "/");
    await page.locator(".theme-key").waitFor();
    await page.evaluate(() => document.fonts.ready);
    const home = await sizes();
    await page.evaluate(() => {
      window.tracks = [];
      document.addEventListener("animationstart", (e) => {
        if (["arrive", "depart", "shutter"].includes(e.animationName))
          window.tracks.push(e.animationName);
      });
    });
    await page.locator('.hero-actions a[href="/register"]').first().click();
    await page.waitForURL("**/register");
    await page.locator(".fee-guide").waitFor();
    if (width === 390) {
      assert(await page.locator(".choice input").first().isDisabled());
      assert(await page.locator(".next").isDisabled());
    }
    resume();
    await page.locator(".choice input:enabled").first().waitFor();
    assert.deepEqual(await page.evaluate(() => window.tracks), []);
    await page.locator(".theme-key").waitFor();
    await page.evaluate(() => document.fonts.ready);
    assert.deepEqual(await sizes(), home);
    await shot("dark");
    await page.locator(".theme-key").click();
    await shot("light");
    const trigger = page.locator("header button:visible");
    await trigger.click();
    await page.locator("#festival-links").waitFor();
    await shot("menu");
    await page.keyboard.press("Escape");
    await page.locator(".fee-guide summary").click();
    assert(await page.locator(".fee-guide p").first().isVisible());
    await page.getByLabel("Paper Presentation", { exact: true }).check();
    await shot("picked");
    await page.locator(".next").click();
    await page.waitForTimeout(500);
    await shot("team");
    await page.locator("footer").evaluate((el) => el.scrollIntoView());
    await page.waitForTimeout(400);
    await shot("footer");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.locator('footer nav a[href="/"]').click();
    await page.waitForURL(base + "/");
    await page.waitForTimeout(800);
    await page.locator('.hero-actions a[href="/register"]').first().click();
    await page.waitForURL("**/register");
    await page.waitForTimeout(800);
    assert.deepEqual(await page.evaluate(() => window.tracks.sort()), [
      "arrive",
      "arrive",
      "depart",
      "depart",
    ]);
    assert.equal(
      await page.locator(".theme-key").getAttribute("aria-pressed"),
      "true",
    );
    assert.deepEqual(errors, []);
    console.log(width, "passed", home);
    await page.close();
  }
} finally {
  await browser.close();
}
