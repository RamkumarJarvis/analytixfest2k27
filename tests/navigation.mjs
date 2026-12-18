import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1440, 390, 320]) {
    const mobile = width < 500;
    const p = await browser.newPage({
      viewport: { width, height: 800 },
      hasTouch: mobile,
      isMobile: mobile,
    });
    p.setDefaultTimeout(4500);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto("http://localhost:4321/");
    await p.waitForTimeout(900);
    const menu = p.locator("header button:visible");
    const open = async () => {
      if (mobile) await menu.tap();
      else {
        await menu.focus();
        await p.keyboard.press("Enter");
      }
      await p.waitForTimeout(550);
    };
    await p.screenshot({ path: "/tmp/nav" + width + ".png" });
    await open();
    await p.screenshot({ path: "/tmp/menu" + width + ".png" });
    await p.keyboard.press("Escape");
    await p.waitForTimeout(400);
    assert.equal(await menu.getAttribute("aria-expanded"), "false");
    await open();
    await p.locator('#festival-links a[href="/#about"]').click();
    await p.waitForTimeout(1250);
    assert(Math.abs((await p.locator("#about").boundingBox()).y) < 5);
    await p.locator('footer a[href="/register"]').click();
    await p.waitForURL("**/register");
    await p.waitForTimeout(850);
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      0,
    );
    await open();
    await p.locator('#festival-links a[href="/#about"]').click();
    await p.waitForURL("**/#about");
    await p.waitForTimeout(1300);
    console.log(width, await p.locator("#about").boundingBox(), errors);
    assert(Math.abs((await p.locator("#about").boundingBox()).y) < 5);
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
