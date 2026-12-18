import { chromium } from "playwright";
import assert from "node:assert/strict";
// Runs against the static Vercel build, served by `VERCEL=1 astro preview`.
const base = process.env.FEST_URL || "http://localhost:4579";
const b = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1440, 390, 320]) {
    const p = await b.newPage({ viewport: { width, height: 840 } });
    p.setDefaultTimeout(6000);
    const errors = [];
    const sent = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    p.on("request", (r) => {
      if (/\/api\/|razorpay/i.test(r.url()) || r.method() !== "GET")
        sent.push(r.method() + " " + r.url());
    });
    await p.goto(base + "/register?event=1");
    await p.locator(".preview-note").waitFor();
    await p.locator(".choice.picked").waitFor();
    assert(
      await p.getByLabel("Paper Presentation", { exact: true }).isChecked(),
    );
    await p.getByRole("button", { name: "Continue", exact: true }).click();
    await p.fill("[name=college]", "BHC");
    await p.fill("[name=phone]", "9000000000");
    await p.fill('[name="1name0"]', "Test Student");
    await p.fill('[name="1email0"]', "test@example.org");
    await p.click(".next");
    await p.waitForSelector("#review");
    assert.match(await p.innerText("#review"), /Preview only/);
    assert(await p.locator(".preview-note").isVisible());
    assert.equal(await p.locator("#checkout, #lookup").count(), 0);
    assert.equal(await p.getByRole("button", { name: /^Pay/ }).count(), 0);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );

    // A client-side navigation from the homepage keeps the chosen event.
    await p.goto(base + "/");
    await p.waitForTimeout(750);
    await p.locator(".explore").click();
    await p.locator('.guide a[href="#studio"]').click();
    await p.waitForTimeout(1250);
    await p.getByRole("button", { name: "Next event" }).click();
    await p.waitForTimeout(950);
    await p.locator(".event-copy .btn").click();
    await p.waitForURL("**/register?event=1");
    await p.locator(".choice.picked").waitFor();
    assert(
      await p.getByLabel("Paper Presentation", { exact: true }).isChecked(),
    );

    assert.deepEqual(sent, []);
    assert.deepEqual(errors, []);
    assert.equal(
      (await p.request.post(base + "/api/registration")).status(),
      404,
    );
    console.log(width, "static preview passed");
    await p.close();
  }
} finally {
  await b.close();
}
