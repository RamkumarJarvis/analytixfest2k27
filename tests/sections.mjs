import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const mobile of [false, true]) {
    const p = await browser.newPage({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1440, height: 850 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (e) => {
      if (e.type() === "error") errors.push(e.text().slice(-220));
    });
    p.setDefaultTimeout(5000);
    await p.goto("http://localhost:4321/");
    await p.waitForTimeout(1000);
    await p.locator(".explore").click();
    await p.waitForURL("**/#events");
    assert.equal(await p.locator(".listing").count(), 9);
    await p.locator('.guide a[href="#studio"]').click();
    await p.waitForTimeout(1300);
    const stage = p.locator(".event-stage");
    const box = await stage.boundingBox();
    const x = box.x + box.width * 0.57,
      y = box.y + box.height * 0.62;
    assert.ok(
      (await p.locator(".event-copy h3").boundingBox()).y <
        p.viewportSize().height,
    );

    assert.ok(Math.abs((await p.locator("#studio").boundingBox()).y) < 4);
    const next = p.getByLabel("Next event");
    await next.click();
    await next.click();
    await next.click();
    await p.waitForTimeout(1250);
    assert.equal(
      await p.locator(".event-copy h3").innerText(),
      "Data Investigation",
    );
    assert.equal(
      await p.locator(".event-copy .btn").getAttribute("href"),
      "/register?event=3",
    );
    const start = await p.evaluate(() => scrollY);
    if (mobile) {
      const cdp = await p.context().newCDPSession(p);
      const touch = (type, d) =>
        cdp.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: type === "touchEnd" ? [] : [{ x, y: y - d }],
        });
      await touch("touchStart", 0);
      for (let i = 1; i <= 12; i++) {
        await touch("touchMove", i * 19);
        await p.waitForTimeout(26);
      }
      await touch("touchEnd", 0);
    } else {
      await p.mouse.move(x, y);
      await p.mouse.wheel(0, 430);
    }
    await p.waitForTimeout(1200);
    const moved = (await p.evaluate(() => scrollY)) - start;
    console.log("vertical distance", moved);
    assert(moved > 140);
    assert.equal(
      await p.locator(".event-copy h3").innerText(),
      "Data Investigation",
    );
    await p.locator(".event-copy .textlink").click();
    await p.waitForTimeout(1300);
    assert.ok(Math.abs((await p.locator("#schedule").boundingBox()).y) < 5);
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
