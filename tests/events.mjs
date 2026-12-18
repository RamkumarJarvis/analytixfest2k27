import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const base = process.env.FEST_URL || "http://localhost:4321";
const { events } = JSON.parse(readFileSync("events.json"));
const slug = (e) => e.activity.toLowerCase().replaceAll(" ", "-");
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1440, 390, 320]) {
    const p = await browser.newPage({
      colorScheme: "dark",
      viewport: { width, height: width === 320 ? 650 : 860 },
      isMobile: width < 600,
      hasTouch: width < 600,
      reducedMotion: width === 390 ? "no-preference" : "reduce",
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(7000);
    await p.goto(base + "/");
    await p.locator(".theme-key").waitFor();
    if (width === 320) await p.locator(".theme-key").click();
    assert.equal(await p.locator(".competition .read-event").count(), 9);
    await p.locator("#event-0 .print").click();
    const shot = async (name) =>
      p.screenshot({ path: "/tmp/rules-" + width + "-" + name + ".png" });
    for (const [id, event] of events.entries()) {
      await p.waitForURL((u) =>
        u.pathname.replace(/\/$/, "").endsWith("/events/" + slug(event)),
      );
      await p.locator(".folio-cover img").evaluate((el) => el.decode());
      await p.waitForTimeout(width === 390 ? 850 : 180);
      assert.equal(await p.locator("h1").innerText(), event.activity);
      assert(
        (await p.locator(".folio-facts").innerText()).includes(event.venue),
      );
      assert.equal(
        await p.locator(".folio-intro .btn").getAttribute("href"),
        "/register?event=" + id,
      );
      assert((await p.locator(".rule").count()) >= 4);
      assert.equal(
        await p.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
        0,
      );
      assert(
        await p.evaluate(() =>
          [
            ...document.querySelectorAll(
              ".folio h1,.folio-next strong,.folio .btn",
            ),
          ].every((el) => el.scrollWidth <= el.clientWidth + 2),
        ),
        event.activity,
      );
      if ([0, 1, 4, 6, 8].includes(id)) await shot("top" + id);
      if (id === 1) {
        if (width > 960) await p.locator(".folio-index a").nth(1).click();
        else await p.locator("#rule-2").evaluate((el) => el.scrollIntoView());
        await p.waitForTimeout(800);
        await shot("reading");
      }
      await p.locator(".folio-next").scrollIntoViewIfNeeded();
      await p.locator(".folio-next img").evaluate((el) => el.decode());
      if (id === 3) {
        await p.waitForTimeout(700);
        await shot("next");
      }
      await p.locator(".folio-next").click();
    }
    await p.waitForURL(/events\/buildathon/);
    await p.locator(".folio-intro .btn").click();
    await p.waitForURL(/register.*event=0/);
    await p.locator(".choice.picked").waitFor();
    assert(await p.getByLabel("Buildathon", { exact: true }).isChecked());
    assert.deepEqual(errors, []);
    console.log(width, "nine covers, rules, next loop and registration passed");
    await p.close();
  }
} finally {
  await browser.close();
}
