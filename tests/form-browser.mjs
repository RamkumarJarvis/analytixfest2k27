import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";
import { chromium } from "playwright";
const server = spawn(process.execPath, ["dist/server/entry.mjs"], {
  env: {
    ...process.env,
    HOST: "127.0.0.1",
    PORT: "4577",
    FORM_SECRET: "x".repeat(48),
    FORM_WEB_APP: "https://script.google.com/macros/s/TEST/exec",
    RAZORPAY_KEY_SECRET: "",
    RAZORPAY_KEY_ID: "",
  },
});
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(6000);
  let attempts = 0;
  await p.route("**/api/enrol", (route) => {
    attempts++;
    const entry = route.request().postDataJSON();
    assert.equal(entry.teams[0].id, 1);
    return route.fulfill({
      status: attempts === 1 ? 502 : 200,
      json: attempts === 1 ? {} : { reference: "AF27-" + "A".repeat(24) },
    });
  });
  await p.goto("http://127.0.0.1:4577/register?event=1");
  await p.locator(".next").click();
  for (const [key, value] of Object.entries({
    college: "Test College",
    phone: "9000000000",
    "1name0": "Test Student",
    "1email0": "test@example.org",
  }))
    await p.fill('[name="' + key + '"]', value);
  await p.click(".next");
  assert.equal(attempts, 0);
  await p.getByText("Submit registration", { exact: true }).click();
  await p.getByText("Retry submission", { exact: true }).click();
  await p.getByText(/Registration recorded/).waitFor();
  assert.equal(attempts, 2);
  assert.equal(await p.locator("h1").innerText(), "Registration recorded");
  assert.equal(await p.locator(".payment-due strong").innerText(), "₹250");
  assert.equal(await p.locator(".progress").count(), 0);
  for (const width of [320, 390, 768, 1440]) {
    await p.setViewportSize({ width, height: 900 });
    await p.emulateMedia({
      colorScheme: width === 390 || width === 768 ? "light" : "dark",
    });
    await p.evaluate(() => document.fonts.ready);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    assert(
      await p
        .locator(".reference-row code")
        .evaluate(
          (el) =>
            el.offsetHeight < 2 * parseFloat(getComputedStyle(el).lineHeight),
        ),
    );
    if (process.env.REVIEW_SHOTS)
      await p
        .locator(".registration")
        .screenshot({ path: "/tmp/af-review-" + width + ".png" });
  }
  await p.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await p.getByRole("button", { name: "Copy registration reference" }).click();
  assert.equal(
    await p.evaluate(() => navigator.clipboard.readText()),
    "AF27-" + "A".repeat(24),
  );
  assert(
    !(await p.evaluate(() => JSON.stringify(localStorage))).includes(
      "test@example.org",
    ),
  );
  assert.equal(await p.locator("#edit").count(), 0);
  assert.equal(await p.locator("#checkout").count(), 0);
  console.log("Form review, retry, receipt and local privacy checks passed");
} finally {
  await browser.close();
  server.kill();
  if (server.exitCode == null && server.signalCode == null)
    await once(server, "exit");
}
