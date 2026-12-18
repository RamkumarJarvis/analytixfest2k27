import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
const failures = [];
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [320, 568],
    [375, 667],
    [1280, 720],
    [820, 760],
    [844, 390],
  ]) {
    const mobile = width < 760 || height < 500;
    const p = await b.newPage({
      viewport: { width, height },
      isMobile: mobile,
      hasTouch: mobile,
    });
    p.setDefaultTimeout(5500);
    p.on("pageerror", (e) => {
      console.error(e);
      failures.push(e.message);
    });
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 200));
    });
    await p.addInitScript(() => {
      window.animations = [];
      document.addEventListener("animationstart", (e) =>
        window.animations.push(e.animationName),
      );
    });
    const shot = async (name) =>
      p.screenshot({ path: "/tmp/af-" + width + "-" + name + ".png" });
    await p.goto("http://localhost:4321/");
    await p.waitForTimeout(950);
    if (width === 1440) {
      console.log(
        "start",
        await p.evaluate(() => [
          window.animations,
          document.documentElement.className,
          !!document.querySelector("canvas"),
        ]),
      );
      await p.mouse.move(610, 380);
      await p.mouse.move(850, 420, { steps: 14 });
      await p.waitForTimeout(90);
      assert.equal(
        await p
          .locator(".hero-photo canvas")
          .evaluate((el) => el.style.opacity),
        "1",
      );
      assert(
        await p.evaluate(
          () =>
            window.animations.includes("shutter") &&
            window.animations.includes("crest"),
        ),
      );
      await shot("pointer");
      await p.mouse.wheel(0, 330);
      await p.waitForTimeout(800);
      assert(
        await p
          .locator(".hero-photo")
          .evaluate(
            (el) => parseFloat(getComputedStyle(el).filter.slice(5)) > 0,
          ),
      );
      await shot("scroll");
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(300);
    }
    if (width <= 390 || width === 1440) await shot("hero");
    await p.locator(".explore").click();
    await p.waitForURL("**/#events");
    await p.waitForTimeout(580);
    if (width === 390) await shot("guide");
    await p.locator('.guide a[href="#studio"]').click();
    await p.waitForTimeout(720);
    await shot("deck");
    const read = () =>
      p.evaluate(() => [
        document.querySelector(".festival").offsetHeight,
        Math.round(
          document.querySelector(".event-copy summary").getBoundingClientRect()
            .bottom -
            document.querySelector("#studio").getBoundingClientRect().top,
        ),
        document.documentElement.scrollWidth - innerWidth,
        document.querySelector(".studio-stack").offsetWidth,
      ]);
    console.log(width, "active", await read());
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.waitForTimeout(180);
    if (
      await p.evaluate(
        () =>
          document.documentElement.classList.contains("lenis") ||
          !!document.querySelector(".hero-photo canvas"),
      )
    )
      failures.push("reduce " + width);
    const sizes = [];
    for (let i = 0; i < 9; i++) {
      await p.locator(".event-marker").nth(i).click();
      const size = await read();
      sizes.push(size);
      if (size[1] > height + 1 || size[2] !== 0 || size[3] === 0)
        failures.push({ width, i, size });
      if (i === 1 && width < 400) await shot("paper");
    }
    console.log(
      width,
      "max",
      Math.max(...sizes.map((r) => r[0])),
      Math.max(...sizes.map((r) => r[1])),
    );
    if (width === 1440 || width === 390) {
      await p.emulateMedia({ reducedMotion: "no-preference" });
      await p.locator(".event-copy .btn").click();
      await p.waitForURL("**/register?event=8");
      await p.waitForTimeout(750);
      console.log("transitions", await p.evaluate(() => window.animations));
      assert(
        await p.evaluate(
          () =>
            window.animations.includes("arrive") &&
            window.animations.includes("depart") &&
            window.animations.filter((n) => n === "shutter").length === 1,
        ),
      );
      await shot("register");
    }
    await p.close();
  }
} finally {
  await b.close();
}
assert.deepEqual(failures, []);
