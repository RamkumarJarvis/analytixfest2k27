import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({
  viewport: { width: 390, height: 850 },
  reducedMotion: "reduce",
});
p.setDefaultTimeout(4500);
p.on("pageerror", (e) => console.log(e.message));
try {
  await p.route("https://checkout.razorpay.com/v1/checkout.js", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: "window.Razorpay=class {constructor(options){this.options=options} open(){setTimeout(this.options.handler,80)}}",
    }),
  );
  await p.goto("http://127.0.0.1:4578/register?event=1");
  await p.waitForTimeout(700);
  await p.screenshot({ path: "/tmp/regmobile.png" });
  await p.click(".next");
  await p.fill("[name=college]", "BHC");
  await p.fill("[name=phone]", "9000000000");
  await p.fill('[name="1name0"]', "Test Student");
  await p.fill('[name="1email0"]', "test@example.org");
  await p.getByLabel("Add one Paper Presentation").click();
  assert.equal(await p.innerText(".fee-line strong"), "₹500");
  await p.fill('[name="1name1"]', "Another Student");
  await p.fill('[name="1email1"]', "test@example.org");
  await p.click(".next");
  await p.waitForSelector("#field-error");
  assert.match(await p.innerText("#field-error"), /already on this team/);
  await p.getByLabel("Remove one Paper Presentation").click();
  await p.click(".next");
  await p.waitForSelector("#review");
  await p.click(".next");
  await p.waitForSelector("text=Print receipt");
  assert.match(await p.innerText("#status"), /₹250 paid/);
  console.log("duplicate, size and mock checkout passed");
} finally {
  await b.close();
}
