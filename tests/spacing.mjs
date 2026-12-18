import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
const errors = [];
try {
  const p = await b.newPage({ colorScheme: "dark", reducedMotion: "reduce" });
  await p.goto("http://localhost:4321/#studio");
  await p.waitForSelector(".studio-planes");
  for (const [width, height] of [
    [1168, 730],
    [1440, 900],
    [1280, 720],
    [1024, 768],
    [820, 760],
    [390, 844],
    [375, 667],
    [360, 740],
    [320, 568],
    [844, 390],
    [568, 320],
    [1920, 1080],
    [768, 1024],
    [390, 756],
  ]) {
    await p.setViewportSize({ width, height });
    await p.locator("#studio").evaluate((e) => e.scrollIntoView());
    await p.waitForTimeout(120);
    const snapshot = async (name) =>
      p.screenshot({
        path: "/tmp/layout-" + width + "-" + height + "-" + name + ".png",
      });
    await p.locator(".event-marker").first().click();
    await p.locator(".studio-stack").hover();
    assert.equal(
      await p.locator(".drag-cue").evaluate((e) => getComputedStyle(e).opacity),
      "1",
    );
    await p.locator(".studio-stack").press("ArrowRight");
    assert.equal(
      await p.locator(".event-copy h3").innerText(),
      "Paper Presentation",
    );
    await p.locator(".studio-stack").press("ArrowLeft");
    assert.equal(await p.locator(".event-copy h3").innerText(), "Buildathon");
    await snapshot("deck");
    const sizes = await p.evaluate(() => {
      const box = (selector) =>
        document.querySelector(selector).getBoundingClientRect();
      const stack = box(".studio-stack"),
        card = box(".studio-planes"),
        controls = box(".event-selector");
      const metrics = [
        stack.width,
        stack.height,
        controls.top - card.bottom,
        innerWidth - document.documentElement.scrollWidth,
        box(".about").height,
        box("#contact .wrap").x,
      ];
      return metrics.map(Math.round);
    });
    const max = await p.evaluate(async () => {
      const bottom = [];
      for (const button of document.querySelectorAll(".event-marker")) {
        button.click();
        await new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        );
        const start = document
          .querySelector("#studio")
          .getBoundingClientRect().top;
        for (const el of document.querySelectorAll(
          ".event-copy summary,.deck-actions,.event-selector",
        )) {
          bottom.push(Math.round(el.getBoundingClientRect().bottom - start));
        }
      }
      return Math.max(...bottom);
    });
    console.log(width, height, sizes, max);
    if (max > height + 1 || sizes[2] < 0 || sizes[3] !== 0)
      errors.push([width, height, sizes, max]);
    if ([320, 390, 1024, 1440].includes(width)) {
      for (const selector of ["#about", "#contact", ".hero"]) {
        await p.locator(selector).evaluate((e) => e.scrollIntoView());
        await snapshot(selector.slice(1));
      }
      await p.locator(".theme-key").click();
      await snapshot("day");
      await p.locator(".theme-key").click();
    }
  }
} finally {
  await b.close();
}
assert.deepEqual(errors, []);
