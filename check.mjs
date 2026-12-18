import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" }),
  p = await b.newPage();
p.setDefaultTimeout(5500);
p.on("pageerror", (e) => console.log(e.message));
try {
  for (const width of [1440, 390, 320]) {
    await p.setViewportSize({ width, height: 840 });
    await p.goto("http://localhost:4321/");
    await p.waitForTimeout(750);
    const overflow = async () =>
      console.log(
        width,
        await p.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
      );
    await overflow();
    await p.locator(".explore").click();
    await p.waitForTimeout(1250);
    assert(await p.evaluate(() => scrollY > 450));
    assert.equal(await p.locator(".festival .event-marker").count(), 9);
    await p.getByRole("button", { name: "Next event" }).click();
    await p.waitForTimeout(950);
    assert.match(
      await p.locator(".event-copy h3").innerText(),
      /Paper Presentation/,
    );
    await p.locator(".event-copy .btn").click();
    await p.waitForURL("**/register?event=1");
    await p.waitForTimeout(550);
    await overflow();
    const choices = p.locator(".choice input");
    assert(await choices.nth(1).isChecked());
    assert(await choices.nth(0).isDisabled());
    await choices.nth(6).check();
    await p.getByRole("button", { name: "Continue", exact: true }).click();
    await p.fill("[name=college]", "BHC");
    await p.fill("[name=phone]", "9000000000");
    for (let i of [1, 6]) {
      await p.fill('[name="' + i + 'name0"]', "Test Student");
      await p.fill('[name="' + i + 'email0"]', "test@example.org");
    }
    await p.click(".next");
    await p.waitForSelector("#review");
    assert.match(await p.innerText("#review"), /₹250/);
    await p.click("#edit");
    console.log("review passed");
  }
} finally {
  await b.close();
}
