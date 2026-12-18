import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const { events } = JSON.parse(readFileSync("events.json", "utf8"));
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1440, 390, 320, 820]) {
    const p = await browser.newPage({
      viewport: { width, height: 860 },
      reducedMotion: width < 400 ? "reduce" : "no-preference",
      hasTouch: width < 500,
      isMobile: width < 500,
    });
    p.setDefaultTimeout(5000);
    const errors = [];
    await p.route("**/api/registration", (route) => {
      errors.push("Unexpected API call");
      return route.abort();
    });
    p.on("pageerror", (e) => errors.push(e.message));
    const shot = async (name) => {
      await p.waitForTimeout(300);
      await p.screenshot({ path: "/tmp/guide-" + width + "-" + name + ".png" });
      assert.equal(
        await p.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
        0,
        name + " overflow at " + width,
      );
    };
    await p.goto("http://localhost:4321/");
    await shot("hero");
    await p.locator(".explore").click();
    await p.waitForURL("**/#events");
    await shot("events");
    for (const [id, e] of events.entries()) {
      const row = p.locator("#event-" + id);
      assert((await row.innerText()).includes(e.activity));
      assert.equal(
        await row.locator('a[href^="/register?"]').getAttribute("href"),
        "/register?event=" + id,
      );
      await row.locator("summary").focus();
      await p.keyboard.press("Enter");
      assert((await row.innerText()).includes(e.summary));
      await p.keyboard.press("Enter");
    }
    await p.locator('#event-2 .listing a[href^="/register?"]').click();
    await p.waitForURL("**/register?event=2");
    await shot("register");
    const box = (name) => p.getByRole("checkbox", { name, exact: true });
    assert(await box("Bug Flayer").isChecked());
    assert(await box("Prompt Engineering").isDisabled());
    assert(await box("IPL Auction").isDisabled());
    await box("Bug Flayer").uncheck();
    await box("IPL Auction").check();
    assert.equal(await p.locator(".choice input:disabled").count(), 8);
    await box("IPL Auction").uncheck();
    await box("Bug Flayer").check();
    await box("Corporate Walk").check();
    const next = p.locator(".next");
    await next.click();
    await shot("team");
    await next.click();
    assert.equal(await p.locator(":focus").getAttribute("name"), "college");
    const fill = (name, value) =>
      p.locator('[name="' + name + '"]').fill(value);
    await fill("college", "Test College");
    await fill("phone", "123");
    await next.click();
    assert.equal(await p.locator(":focus").getAttribute("name"), "phone");
    await fill("phone", "9000000000");
    await p.getByRole("button", { name: "Add one Bug Flayer" }).click();
    for (const key of ["2", "6"]) {
      await fill(key + "name0", "Student One");
      await fill(key + "email0", "a@example.org");
    }
    await fill("2name1", "Student Two");
    await fill("2email1", "A@example.org");
    await next.click();
    assert.match(await p.innerText("#field-error"), /already/);
    await fill("2email1", "b@example.org");
    await fill("6name0", "Different Name");
    await next.click();
    assert.match(await p.innerText("#field-error"), /same name/);
    await fill("6name0", "Student One");
    await next.click();
    assert.match(await p.innerText("#review"), /₹500/);
    await shot("review");
    await p.locator("#edit").click();
    assert.equal(await p.inputValue('[name="2email1"]'), "b@example.org");
    assert.deepEqual(errors, []);
    console.log(width, "guide, validation, review and edit passed");
    await p.close();
  }
} finally {
  await browser.close();
}
