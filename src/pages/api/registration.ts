import type { APIRoute } from "astro";
import { mkdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { price } from "../../registration";
// With no body, the static Vercel build writes no file for this route.
export const GET: APIRoute = () => new Response(null, { status: 404 });
export const POST: APIRoute = async ({ request }) => {
  const key = process.env.RAZORPAY_KEY_ID,
    secret = process.env.RAZORPAY_KEY_SECRET;
  const reply = (body: object, status = 200) =>
    Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
  if (!key || !secret)
    return reply({ error: "Checkout is not open yet." }, 503);
  if (
    request.headers.get("content-type") !== "application/json" ||
    Number(request.headers.get("content-length")) > 16000
  )
    return reply({ error: "Invalid request." }, 400);
  const body = await request.json().catch(() => null);
  if (!body || JSON.stringify(body).length > 12000)
    return reply({ error: "Invalid details." }, 400);
  const api = async (path: string, data?: object) => {
    const res = await fetch("https://api.razorpay.com/v1/orders" + path, {
      headers: {
        Authorization:
          "Basic " + Buffer.from(key + ":" + secret).toString("base64"),
        "Content-Type": "application/json",
      },
      method: data ? "POST" : "GET",
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) throw Error("Gateway unavailable");
    return res.json();
  };
  mkdirSync("data", { recursive: true, mode: 0o700 });
  const db = new DatabaseSync("data/entries.sqlite");
  try {
    db.exec(
      "CREATE TABLE IF NOT EXISTS entries (ref TEXT PRIMARY KEY, payload TEXT, amount INTEGER, gateway TEXT UNIQUE, paid TEXT UNIQUE)",
    );
    if (body.ref) {
      const row = db.prepare("SELECT * FROM entries WHERE ref=?").get(body.ref);
      if (!row) return reply({ error: "Reference not found." }, 404);
      // Never use browser-reported payment status. Look up this order directly.
      const paid =
        row.paid ||
        (await api("/" + row.gateway + "/payments")).items.find(
          (p: any) =>
            p.order_id === row.gateway &&
            p.status === "captured" &&
            p.currency === "INR" &&
            p.amount === row.amount,
        )?.id;
      if (paid && !row.paid)
        db.prepare(
          "UPDATE entries SET paid=? WHERE ref=? AND paid IS NULL",
        ).run(paid, body.ref);
      return reply({
        paid: paid || null,
        amount: Number(row.amount) / 100,
        order: row.gateway,
        key,
      });
    }
    let amount;
    try {
      amount = price(body) * 100;
    } catch {
      return reply({ error: "Invalid roster." }, 400);
    }
    const ref = crypto.randomUUID(),
      order = await api("", { amount, currency: "INR", receipt: ref });
    db.prepare("INSERT INTO entries VALUES(?,?,?,?,NULL)").run(
      ref,
      JSON.stringify(body),
      amount,
      order.id,
    );
    return reply({ ref, order: order.id, key, amount: amount / 100 });
  } catch {
    return reply(
      {
        error: "Unable to reach checkout. Retry with your existing reference.",
      },
      502,
    );
  } finally {
    db.close();
  }
};
