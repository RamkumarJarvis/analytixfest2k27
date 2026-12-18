import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const mobile of [true, false]) {
    const page = await browser.newPage({
      colorScheme: "dark",
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1280, height: 800 },
      hasTouch: mobile,
      isMobile: mobile,
    });
    page.setDefaultTimeout(13000);
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    // Observe actual pointer uniforms sent to each WebGL canvas, not just DOM events.
    await page.addInitScript(() => {
      const prototype = WebGL2RenderingContext.prototype;
      const lookup = prototype.getUniformLocation,
        send = prototype.uniform1f;
      const uniforms = new WeakMap();
      prototype.getUniformLocation = function (program, name) {
        const location = lookup.call(this, program, name);
        if (location) uniforms.set(location, name);
        return location;
      };
      prototype.uniform1f = function (location, value) {
        if (uniforms.get(location) === "uPointerActive" && value > 0.2)
          this.canvas.dataset.responded = "yes";
        return send.call(this, location, value);
      };
    });
    await page.goto("http://localhost:4321/");
    const wait = (t) => page.waitForTimeout(t);
    const shot = (name) =>
      page.screenshot({
        path:
          "/tmp/focus-" + (mobile ? "phone" : "desktop") + "-" + name + ".png",
      });
    const toggle = async () => {
      await page.locator(".theme-key").click();
      await page.waitForSelector("html:not([data-switching])");
      await wait(950);
    };
    async function field(selector) {
      const canvas = page.locator(selector + " canvas");
      await canvas.waitFor();
      await page.waitForFunction(
        (s) => document.querySelector(s + " canvas")?.style.opacity === "1",
        selector,
      );
      const { x, y, width, height } = await canvas.boundingBox();
      const cx = x + width * 0.57,
        cy = y + height * 0.55;
      if (mobile) await page.touchscreen.tap(cx, cy);
      else {
        await page.mouse.move(cx - 120, cy);
        await page.mouse.move(cx, cy + 20, { steps: 6 });
      }
      await page.waitForSelector(selector + " canvas[data-responded]");
      console.log(mobile ? "touch" : "mouse", selector, "responded");
    }
    await wait(2400);
    await field(".hero-photo");
    await shot("hero");
    for (const selector of [
      "#about",
      "#events",
      "#technical",
      "#studio",
      "#schedule",
      ".closing",
      "#contact",
    ]) {
      await page.locator(selector).evaluate((e) => e.scrollIntoView());
      await wait(850);
      const result = await page.evaluate((selector) => {
        const target = document.querySelector(selector);
        const el = target.querySelector(
          ".event-stage,h2,h3:not(.eyebrow),.footer-mark",
        );
        const style = getComputedStyle(el);
        const layers = document.querySelector(".nav-veil");
        return [
          style.filter,
          style.opacity,
          getComputedStyle(layers).opacity,
          ...Array.from(
            layers.children,
            (x) => getComputedStyle(x).backdropFilter,
          ),
        ];
      }, selector);
      assert(
        ["blur(0px)", "none"].includes(result[0]) && result[1] === "1",
        selector + JSON.stringify(result),
      );
      assert.deepEqual(result.slice(2), [
        "1",
        "blur(0.5px)",
        "blur(1px)",
        "blur(2px)",
        "blur(4px)",
        "blur(8px)",
        "blur(16px)",
      ]);
      if (selector === "#studio") {
        await shot("studio");
        if (!mobile) {
          const deck = page.locator(".studio-stack");
          await deck.hover();
          await wait(350);
          assert.equal(
            await page
              .locator(".drag-cue")
              .evaluate((e) => getComputedStyle(e).opacity),
            "1",
          );
          const box = await deck.boundingBox();
          await page.mouse.down();
          await page.mouse.move(box.x - 30, box.y + box.height * 0.5, {
            steps: 12,
          });
          await shot("drag");
          await page.mouse.up();
          await wait(1100);
          assert.equal(
            await page.locator(".event-copy h3").innerText(),
            "Paper Presentation",
          );
          await deck.press("ArrowLeft");
          await wait(1000);
          assert.equal(
            await page.locator(".event-copy h3").innerText(),
            "Buildathon",
          );
        }
        await toggle();
        await shot("light");
      }
      if (selector === ".closing") {
        await field(".closing-photo");
        await shot("closing");
      }
      if (selector === "#contact") {
        await shot("footer");
        await toggle();
        await shot("footer-dark");
      }
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.waitForSelector("canvas", { state: "detached" });
    assert.equal(await page.locator(".lenis").count(), 0);
    assert.deepEqual(errors, []);
    console.log("resolved headings, veil, controls and reduced motion", mobile);
    await page.close();
  }
} finally {
  await browser.close();
}
