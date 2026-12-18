import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" }),
  p = await b.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
p.on("pageerror", (e) => console.error(e.message));
p.setDefaultTimeout(4000);
try {
  await p.goto("http://localhost:4321");
  await p.waitForTimeout(1100);
  await p.getByLabel("Open menu").tap();
  await p.locator("#festival-links a").nth(1).tap();
  await p.locator('.guide a[href="#studio"]').tap();
  await p.waitForTimeout(1500);
  console.log(await p.evaluate(() => scrollY));
  await p.screenshot({ path: "/tmp/mgallery.png" });
  await p.locator(".event-stage [role=region]").focus();
  await p.keyboard.press("ArrowRight");
  await p.waitForTimeout(500);
  console.log(await p.locator(".event-copy h3").innerText());
  await p.getByLabel(/Treasure Hunt, event/).tap();
  await p.waitForTimeout(800);
  assert.match(await p.locator(".event-copy h3").innerText(), /Treasure Hunt/);
} finally {
  await b.close();
}
