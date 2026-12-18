import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { createServer } from "vite";
const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
});
const realFetch = globalThis.fetch;
try {
  const { record } = await vite.ssrLoadModule("/src/form-record.ts");
  delete process.env.FORM_SECRET;
  delete process.env.FORM_DIRECT;
  const entry = {
    college: "Test College",
    phone: "9000000000",
    teams: [
      {
        id: 1,
        people: [{ name: "Student One", email: "student@example.org" }],
      },
      {
        id: 6,
        people: [{ name: "Student One", email: "student@example.org" }],
      },
    ],
  };
  const send = (body = entry) =>
    record(
      new Request("http://localhost/api/enrol", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    );
  assert.equal((await send()).status, 503);
  process.env.FORM_SECRET = "x".repeat(48);
  process.env.FORM_WEB_APP = "https://script.google.com/macros/s/TEST/exec";
  const saved = [],
    items = [];
  const form = {
    getItems: () => items,
    getResponses: () => saved,
    createResponse() {
      const answers = [];
      return {
        withItemResponse: (v) => answers.push(v),
        submit: () => {
          saved.push({
            answers,
            getResponseForItem: () => ({ getResponse: () => answers[0] }),
          });
          return { getId: () => "test-id" };
        },
      };
    },
  };
  const script = vm.createContext({
    PropertiesService: {
      getScriptProperties: () => ({ getProperty: (k) => process.env[k] }),
    },
    LockService: {
      getScriptLock: () => ({
        waitLock() {},
        hasLock: () => true,
        releaseLock() {},
      }),
    },
    FormApp: { openById: () => form },
    ContentService: {
      MimeType: { JSON: "json" },
      createTextOutput: (text) => ({ setMimeType: () => text }),
    },
  });
  vm.runInContext(readFileSync("integrations/Registration.gs", "utf8"), script);
  for (const title of vm.runInContext("columns", script)) {
    const question = { createResponse: (value) => value };
    items.push({
      getTitle: () => title,
      asTextItem: () => question,
      asParagraphTextItem: () => question,
    });
  }
  let first = true;
  globalThis.fetch = async (url, { body }) => {
    assert.equal(url, process.env.FORM_WEB_APP);
    const result = script.doPost({ postData: { contents: body } });
    if (first) {
      first = false;
      throw Error("lost response");
    }
    return new Response(result);
  };
  assert.equal(
    (
      await send({
        ...entry,
        teams: [entry.teams[0], { ...entry.teams[1], id: 5 }],
      })
    ).status,
    400,
  );
  assert.equal((await send()).status, 502);
  const result = await (await send()).json();
  assert.match(result.reference, /^AF27-[A-F0-9]{24}$/);
  assert.equal(saved.length, 1);
  assert.deepEqual(saved[0].answers.slice(-3), ["1", "250", "Unpaid"]);
  assert.equal(saved[0].answers[3], "Paper Presentation + Corporate Walk");
  console.log(
    "Form validation, matching reference, lost reply, duplicate retry and unpaid total passed",
  );
  process.env.FORM_DIRECT = "true";
  delete process.env.FORM_WEB_APP;
  const confirmation = "AnalytixFest 2K27 response received.";
  let page = "<script>" + confirmation + "</script>";
  let posted;
  globalThis.fetch = async (url, init) => {
    posted = { url, ...init };
    return new Response(page);
  };
  assert.equal((await send()).status, 502);
  assert.match(
    posted.url,
    /^https:\/\/docs.google.com\/forms\/d\/e\/[^/]+\/formResponse$/,
  );
  assert.equal(posted.method, "POST");
  assert.equal(posted.redirect, "error");
  assert.deepEqual([...posted.body.values()], saved[0].answers);
  assert.equal(posted.body.get("entry.2143557731"), saved[0].answers[4]);
  assert.equal(posted.body.get("entry.233672030"), "Unpaid");
  page = "<form>" + confirmation + "</form>";
  assert.equal((await send()).status, 502);
  page = "<div>" + confirmation + "</div>";
  assert.deepEqual(await (await send()).json(), result);
  console.log("Direct form mapping and confirmation checks passed");
} finally {
  globalThis.fetch = realFetch;
  await vite.close();
}
