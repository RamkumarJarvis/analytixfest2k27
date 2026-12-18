import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1440, 390, 320]) {
    const mobile = width < 500;
    const page = await browser.newPage({
      colorScheme: "dark",
      viewport: { width, height: 820 },
      isMobile: mobile,
      hasTouch: mobile,
      reducedMotion: width === 320 ? "reduce" : "no-preference",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(12000);
    await page.addInitScript(() => {
      window.sweeps = [];
      document.addEventListener("animationstart", ({ animationName }) => {
        if (animationName.startsWith("arrow"))
          window.sweeps.push(animationName);
      });
    });
    await page.goto("http://localhost:4321/");
    const capture = async (name) => {
      await page.waitForTimeout(850);
      await page.screenshot({
        path: "/tmp/gate-" + width + "-" + name + ".png",
      });
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth === innerWidth,
        ),
      );
    };
    const theme = page.locator(".theme-key");
    await theme.waitFor();
    await page.waitForTimeout(1600);
    await capture("night");
    if (!mobile) {
      const links = page.locator(".nav-focus");
      await links.nth(1).hover();
      await page.waitForTimeout(600);
      const filters = await links.evaluateAll((els) =>
        els.map((e) => getComputedStyle(e).filter),
      );
      assert(filters[0].includes("blur") && filters[1] === "none");
      assert.equal(await links.first().getAttribute("aria-expanded"), "false");
    }
    await theme.click();
    await page.waitForSelector("html[data-theme=light]:not([data-switching])");
    await capture("day");
    for (const selector of ["#technical", "#studio", ".closing"]) {
      await page.locator(selector).evaluate((el) => el.scrollIntoView());
      await capture(selector.replace(/[.#]/, ""));
    }
    if (!mobile) await page.waitForSelector(".closing-photo canvas");
    await theme.click();
    await page.waitForSelector("html[data-theme=dark]:not([data-switching])");
    await capture("end");
    assert.deepEqual(
      await page.evaluate(() => window.sweeps),
      width === 320 ? [] : ["arrowSweep", "arrowReturn"],
    );
    assert(
      await page.evaluate(
        () =>
          document.querySelector("#farewell").getBoundingClientRect().top >=
          document.querySelector(".mast").getBoundingClientRect().bottom,
      ),
    );
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.waitForSelector(".closing-photo canvas", { state: "detached" });
    await theme.click();
    assert.equal(
      await page.locator("html").getAttribute("data-switching"),
      null,
    );
    await page.waitForSelector("html[data-theme=light]");
    await page.reload();
    await page.waitForSelector("html[data-theme=dark]");
    await page.emulateMedia({colorScheme:"light"});
    await page.waitForSelector("html[data-theme=light]");
    assert.deepEqual(errors, []);
    console.log("passed", width);
    await page.close();
  }
} finally {
  await browser.close();
}
