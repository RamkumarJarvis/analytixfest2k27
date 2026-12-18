import { chromium } from "playwright";
import assert from "node:assert/strict";
const base = process.env.FEST_URL || "http://localhost:4321";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    viewport: { width: 360, height: 740 },
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(6000);
  for (const [id, min, max] of [
    [1, 1, 3],
    [3, 2, 2],
    [7, 3, 6],
    [8, 2, 2],
  ]) {
    await p.goto(base + "/register?event=" + id);
    await p.locator(".choice.picked").waitFor();
    await p.locator(".next").click();
    const count = () =>
      p.locator(".roster:visible input[type=email]:visible").count();
    assert.equal(await count(), min);
    assert.equal(
      await p.locator(".fee-line strong").innerText(),
      "₹" + 250 * min,
    );
    if (min === max)
      assert.equal(await p.locator(".size-control:visible").count(), 0);
    else {
      const add = p.locator('.roster:visible button[aria-label^="Add one"]');
      for (let i = min; i < max; i++) await add.click();
      assert(await add.isDisabled());
      assert.equal(await count(), max);
      assert.equal(
        await p.locator(".fee-line strong").innerText(),
        "₹" + 250 * max,
      );
    }
    console.log(id, min, max, "passed");
  }
} finally {
  await browser.close();
}
