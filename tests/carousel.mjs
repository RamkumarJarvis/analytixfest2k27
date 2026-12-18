import { chromium } from "playwright";
import assert from "node:assert/strict";
for (const fallback of [false, true]) {
  const b = await chromium.launch({
    channel: "chrome",
    args: fallback ? ["--disable-webgl"] : [],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
    p.setDefaultTimeout(4500);
    p.on("pageerror", (e) => console.log(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(-250));
    });
    await p.goto("http://localhost:4321/");
    const stage = p.locator(".studio-stack");
    await stage.scrollIntoViewIfNeeded();
    await p.waitForTimeout(1300);
    if (fallback) {
      await p.waitForSelector(".studio-stack");
      await p.getByLabel("Next event").click();
    } else {
      const { x, y, width, height } = await stage.boundingBox();
      await p.mouse.move(x + width * 0.73, y + height / 2);
      await p.mouse.down();
      await p.mouse.move(x + width * 0.24, y + height / 2, { steps: 25 });
      await p.waitForTimeout(250);
      await p.mouse.up();
      await p.waitForTimeout(1200);
    }
    await p.waitForSelector('.event-copy a[href="/register?event=1"]');
    assert.equal(
      await p.locator(".event-copy h3").innerText(),
      "Paper Presentation",
    );
    console.log(fallback ? "Without WebGL passed" : "Drag passed");
  } finally {
    await b.close();
  }
}
