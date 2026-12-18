declare const process: { env: Record<string, string | undefined> };
import festival from "../events.json" with { type: "json" };
const { events, advertisedFeeINRPerParticipant: fee } = festival;
import { price, type Entry } from "./registration.js";

// This question order and confirmation message belong to the college form.
const endpoint =
  "https://docs.google.com/forms/d/e/1FAIpQLScUHKEIzkWLqt6I98s2zgXJlaCyWu5NGGQ5FV76T01JFZwPxw/formResponse";
const fields = [
  162866023, 1555325437, 1236490230, 237592744, 2143557731, 682098522,
  1994861533, 233672030,
];
const confirmation = "AnalytixFest 2K27 response received.";

async function submitDirect(values: string[]) {
  const body = new URLSearchParams();
  fields.forEach((field, i) => body.set("entry." + field, values[i]));
  const response = await fetch(endpoint, {
    method: "POST",
    body,
    redirect: "error",
    signal: AbortSignal.timeout(18000),
  });
  if (!response.ok) return false;
  // Google also embeds the confirmation copy in the unanswered form's scripts.
  const page = (await response.text()).replace(
    /<script\b[^>]*>[\s\S]*?<\/script>/gi,
    "",
  );
  return !/<form\b/i.test(page) && page.includes(confirmation);
}

export function formEnabled() {
  return Boolean(
    process.env.FORM_SECRET &&
    process.env.FORM_SECRET.length >= 32 &&
    (process.env.FORM_DIRECT === "true" ||
      /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(
        process.env.FORM_WEB_APP ?? "",
      )),
  );
}

export async function record(request: Request) {
  const respond = (status: number, data: object) =>
    Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
  if (request.method !== "POST") return respond(405, {});
  if (!formEnabled()) return respond(503, {});
  if (
    request.headers.get("content-type")?.split(";")[0] !== "application/json" ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return respond(403, {});
  if (Number(request.headers.get("content-length")) > 16000)
    return respond(413, {});
  const secret = process.env.FORM_SECRET!;
  let values: string[];
  try {
    const raw = await request.text();
    if (raw.length > 16000) return respond(413, {});
    const entry: Entry = JSON.parse(raw);
    const amount = price(entry);
    const clean = (s: string) => {
      if (typeof s !== "string" || /[\u0000-\u001f]/.test(s)) throw Error();
      const value = s.trim();
      return /^[=+@-]/.test(value) ? "'" + value : value;
    };
    const teams = entry.teams.slice().sort((a, b) => a.id - b.id);
    const names = teams.map((t) => events[t.id].activity);
    const roster = teams
      .map(
        ({ people }, i) =>
          names[i] +
          "\n" +
          people
            .map(
              (p) => clean(p.name) + " <" + clean(p.email).toLowerCase() + ">",
            )
            .join("\n"),
      )
      .join("\n\n");
    values = [
      clean(entry.college),
      clean(entry.phone),
      names.join(" + "),
      roster,
      String(amount / fee),
      String(amount),
      "Unpaid",
    ];
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const digest = await crypto.subtle.sign(
      "HMAC",
      key,
      encoder.encode(JSON.stringify(values)),
    );
    const ref = Array.from(new Uint8Array(digest, 0, 12), (n) =>
      n.toString(16).padStart(2, "0"),
    )
      .join("")
      .toUpperCase();
    values.unshift("AF27-" + ref);
  } catch {
    return respond(400, {});
  }
  try {
    if (process.env.FORM_DIRECT === "true") {
      return (await submitDirect(values))
        ? respond(200, { reference: values[0] })
        : respond(502, {});
    }
    const res = await fetch(process.env.FORM_WEB_APP!, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret, values }),
      signal: AbortSignal.timeout(18000),
    });
    const result = await res.json();
    if (res.ok && result.ok === true && result.reference === values[0])
      return respond(200, { reference: values[0] });
  } catch {}
  return respond(502, {});
}
