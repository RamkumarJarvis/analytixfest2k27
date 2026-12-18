import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1280, 390, 320]) {
    const page = await browser.newPage({
      viewport: { width, height: width === 320 ? 568 : 844 },
      isMobile: width < 500,
      hasTouch: width < 500,
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => {
      window.entrances = [];
      document.addEventListener("animationstart", (e) => {
        if (e.animationName === "focus-in")
          window.entrances.push(e.target.tagName);
      });
      window.words = [];
      const animate = Element.prototype.animate;
      Element.prototype.animate = function (frames, options) {
        if (this.matches(".about h2 .staggered-text > span"))
          window.words.push([
            this.textContent,
            frames[0].filter,
            options.delay,
          ]);
        return animate.call(this, frames, options);
      };
    });
    const wait = (ms) => page.waitForTimeout(ms);
    const shot = async (label) => {
      await page.screenshot({
        path: "/tmp/appear-" + width + "-" + label + ".png",
      });
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
        0,
      );
    };
    await page.goto(process.env.FEST_URL || "http://localhost:4321/");
    await wait(2700);
    await shot("hero");
    assert(await page.evaluate(() => window.entrances.length >= 17));
    for (const selector of [
      "#about",
      "#events",
      "#technical",
      "#schedule",
      ".closing",
      "#contact",
    ]) {
      await page.locator(selector).evaluate((el) => el.scrollIntoView());
      await wait(1650);
      await shot(selector.slice(1));
      const hidden = await page
        .locator(selector + " .staggered-text > span")
        .evaluateAll(
          (words) =>
            words.filter(
              (w) =>
                w.getBoundingClientRect().top < innerHeight &&
                w.getBoundingClientRect().bottom > 0 &&
                (getComputedStyle(w).filter !== "none" ||
                  getComputedStyle(w).opacity !== "1"),
            ).length,
        );
      assert.equal(hidden, 0, selector);
    }
    const words = await page.evaluate(() => window.words);
    assert(
      words.length === 15 && words[0][1] === "blur(10px)" && words[1][2] === 35,
      JSON.stringify(words),
    );
    await page.locator("#about").evaluate((el) => el.scrollIntoView());
    await wait(350);
    assert.equal(await page.evaluate(() => window.words.length), 15);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(process.env.FEST_URL || "http://localhost:4321/");
    await page.locator("#about").evaluate((el) => el.scrollIntoView());
    await wait(450);
    assert(
      await page.evaluate(
        () => window.entrances.length === 0 && window.words.length === 0,
      ),
    );
    assert.deepEqual(errors, []);
    console.log(width, "entrance, word timing, scroll, reduced motion passed");
    await page.close();
  }
} finally {
  await browser.close();
}
