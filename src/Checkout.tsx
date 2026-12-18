import { useState, useEffect, useRef } from "react";
import type { Entry } from "./registration";
export default function Checkout({
  entry,
  locked,
  setLocked,
  setPaid,
}: {
  entry: Entry | null;
  locked: boolean;
  setLocked: (v: boolean) => void;
  setPaid: (v: boolean) => void;
}) {
  const [ref, setRef] = useState("");
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);
  const [receipt, setReceipt] = useState(false);
  const [busy, setBusy] = useState(false);
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    try {
      setRef(localStorage.getItem("af-reference") || "");
    } catch {}
  }, []);
  async function checkout(
    create = false,
    resume = false,
    reference = ref.trim(),
  ) {
    if (busy || (create && (!entry || locked))) return;
    if (!create && !reference) {
      setStatus("Enter your registration reference.");
      return;
    }
    if (create) setLocked(true);
    setBusy(true);
    setPending(false);
    setStatus("Checking order…");
    panel.current?.scrollIntoView({ block: "center" });
    let created = false;
    try {
      const response = await fetch("/api/registration", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(create ? entry : { ref: reference }),
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error);
      if (create) {
        created = true;
        reference = result.ref;
        setRef(reference);
        try {
          localStorage.setItem("af-reference", reference);
        } catch {}
      }
      if (result.paid) {
        setPaid(true);
        setReceipt(true);
        setStatus(
          "AnalytixFest 2K27 · Payment receipt\nRegistration confirmed · ₹" +
            result.amount +
            " paid\nReference " +
            reference +
            "\nPayment " +
            result.paid,
        );
        requestAnimationFrame(() =>
          panel.current?.scrollIntoView({ block: "center" }),
        );
        return;
      }
      setStatus(
        "Payment pending. Save your reference " +
          reference +
          ". If debited, check status again before retrying.",
      );
      setPending(true);
      if (!create && !resume) return;
      if (!(window as any).Razorpay)
        await new Promise((ok, fail) => {
          const s = document.createElement("script");
          s.src = "https://checkout.razorpay.com/v1/checkout.js";
          s.onload = ok;
          s.onerror = () =>
            fail(Error("Checkout unavailable. Use Resume checkout."));
          document.head.append(s);
        });
      new (window as any).Razorpay({
        key: result.key,
        order_id: result.order,
        name: "AnalytixFest 2K27",
        handler: () => checkout(false, false, reference),
        theme: { color: "#233128" },
      }).open();
    } catch (err) {
      if (create && !created) setLocked(false);
      setStatus((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section ref={panel} id="lookup">
      <form
        id="checkout"
        onSubmit={(e) => {
          e.preventDefault();
          checkout(true);
        }}
      />
      <p role="status" id="status">
        {status}
      </p>
      {receipt ? (
        <button className="btn" onClick={() => window.print()}>
          Print receipt
        </button>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            checkout();
          }}
        >
          <h3>Check an existing payment</h3>
          <label>
            Registration reference
            <input
              value={ref}
              readOnly={locked || busy}
              maxLength={36}
              onChange={(e) => {
                setRef(e.target.value);
                setPending(false);
                setStatus("");
              }}
            />
          </label>
          <button className="btn" disabled={busy}>
            Check status
          </button>
          {pending && (
            <button
              className="edit-link"
              type="button"
              disabled={busy}
              onClick={() => checkout(false, true)}
            >
              Resume checkout
            </button>
          )}
        </form>
      )}
    </section>
  );
}
