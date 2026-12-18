import assert from "node:assert/strict";
import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome" });
const start = Date.parse("2027-01-19T08:30:00+05:30");
const end = Date.parse("2027-01-19T17:45:00+05:30");
try {
  for (const width of [1440, 820, 390, 320]) {
    const p = await browser.newPage({
      viewport: { width, height: 840 },
      timezoneId: "America/New_York",
      colorScheme: width === 1440 || width === 320 ? "light" : "dark",
      reducedMotion: width < 500 ? "reduce" : "no-preference",
    });
    p.setDefaultTimeout(5000);
    await p.clock.setFixedTime(new Date(start - 500));
    await p.goto((process.env.BASE_URL || "http://localhost:4321") + "/");
    const timer = p.locator(".timer");
    const clock = timer.getByRole("timer");
    await clock.waitFor();
    assert.deepEqual(await clock.locator("b").allTextContents(), [
      "00",
      "00",
      "00",
      "01",
    ]);
    const check = async () => {
      assert(
        await timer.evaluate(
          (el) =>
            el.scrollWidth <= el.clientWidth + 1 &&
            el.getBoundingClientRect().right <= innerWidth,
        ),
      );
    };
    await check();
    await p.clock.setFixedTime(new Date(start));
    const live = timer.locator('a[href="#schedule"]');
    await live.waitFor();
    const burst = timer.locator(".festival-confetti");
    assert.equal(await burst.count(), width < 500 ? 0 : 1);
    assert(!(await clock.isVisible()));
    await check();
    if (width < 500)
      assert.equal(
        await live
          .locator(".staggered-text span")
          .first()
          .evaluate((el) => getComputedStyle(el).animationName),
        "none",
      );
    const checkLabel = async (link, phrase) => {
      const label = link.locator(".festival-label > [aria-hidden]");
      assert.equal(await label.textContent(), phrase);
      await p.waitForFunction(
        (el) => getComputedStyle(el).opacity === "1",
        await label.elementHandle(),
      );
    };
    await live.hover();
    await checkLabel(live, "Let’s go, Heber!");
    await burst.waitFor({ state: "detached" });
    await p.mouse.move(0, 0);
    await p.clock.setFixedTime(new Date(end - 1));
    await p.evaluate(() =>
      document.dispatchEvent(new Event("visibilitychange")),
    );
    assert(await live.isVisible());
    await live.focus();
    await p.clock.setFixedTime(new Date(end));
    const ended = timer.locator('a[href="#contact"]');
    await ended.waitFor();
    assert.equal(await burst.count(), width < 500 ? 0 : 1);
    assert(!(await live.isVisible()));
    await check();
    assert(await ended.evaluate((el) => el === document.activeElement));
    await checkLabel(ended, "That’s a wrap!");
    await burst.waitFor({ state: "detached" });
    console.log(width, "check-in, closing, focus and fit passed");
    await p.close();
  }
} finally {
  await browser.close();
}
