import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  for (const [width, height] of [
    [320, 568],
    [390, 844],
  ]) {
    const p = await b.newPage({
      colorScheme: "dark",
      viewport: { width, height },
      hasTouch: true,
      isMobile: true,
    });
    const session = await p.context().newCDPSession(p);
    const wait = (ms) => p.waitForTimeout(ms);
    const capture = async (name) => {
      await wait(450);
      await p.screenshot({ path: "/tmp/touch-" + width + "-" + name + ".png" });
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth === innerWidth,
        ),
      );
    };
    const swipe = async (dx, dy) => {
      const box = await p.locator(".studio-stack").boundingBox();
      const x = box.x + box.width * 0.7,
        y = box.y + box.height * 0.6;
      for (let i = 0; i <= 10; i++) {
        await session.send("Input.dispatchTouchEvent", {
          type: i ? "touchMove" : "touchStart",
          touchPoints: [{ x: x + (dx * i) / 10, y: y + (dy * i) / 10 }],
        });
        await wait(24);
      }
      await wait(100);
      await session.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      await wait(700);
    };
    await p.goto("http://localhost:4321/");
    await wait(1600);
    await capture("hero");
    await p.locator(".theme-key").tap();
    await wait(850);
    await capture("day");
    await p.evaluate(() => scrollTo(0, 280));
    await wait(350);
    assert(
      await p
        .locator(".hero-photo")
        .evaluate((e) => parseFloat(getComputedStyle(e).filter.slice(5)) > 0),
    );
    await p.evaluate(() => scrollTo(0, 0));
    await wait(250);
    await p.locator(".explore").tap();
    await wait(950);
    await p.locator('.guide a[href="#studio"]').tap();
    await wait(950);
    console.log(width, "studio", (await p.locator("#studio").boundingBox()).y);
    assert(Math.abs((await p.locator("#studio").boundingBox()).y) < 4);
    await swipe(-90, 0);
    assert.equal(
      await p.locator(".event-copy h3").innerText(),
      "Paper Presentation",
    );
    await capture("deck");
    const y = await p.evaluate(() => scrollY);
    await swipe(0, -165);
    console.log("scrolled", (await p.evaluate(() => scrollY)) - y);
    assert((await p.evaluate(() => scrollY)) - y > 100);
    assert.equal(
      await p.locator(".event-copy h3").innerText(),
      "Paper Presentation",
    );
    await p.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await wait(450);
    await capture("footerday");
    const footer = await p.evaluate(() => [
      document.querySelector("footer").offsetHeight,
      getComputedStyle(document.querySelector(".footer-mark")).filter,
    ]);
    console.log(footer);
    assert.equal(footer[1], "blur(0px)");
    await p.locator(".theme-key").tap();
    await wait(850);
    await capture("footer");
    await p.emulateMedia({ reducedMotion: "reduce" });
    await wait(250);
    assert(
      await p.evaluate(
        () =>
          !document.documentElement.classList.contains("lenis") &&
          getComputedStyle(document.querySelector(".hero-photo")).filter ===
            "none",
      ),
    );
    await p.close();
  }
} finally {
  await b.close();
}
