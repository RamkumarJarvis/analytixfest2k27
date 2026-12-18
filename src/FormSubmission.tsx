import { useState } from "react";
import { Check, Copy } from "lucide-react";
import type { Entry } from "./registration";
export default function FormSubmission({
  entry,
  lock,
  onRecorded,
}: {
  entry: Entry;
  onRecorded: (reference: string) => void;
  lock: (busy: boolean) => void;
}) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  async function submit() {
    if (pending) return;
    setFailed(false);
    setPending(true);
    lock(true);
    try {
      const response = await fetch("/api/enrol", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(entry),
        signal: AbortSignal.timeout(23000),
      });
      const result = await response.json();
      if (!response.ok || !/^AF27-[A-F0-9]{24}$/.test(result.reference))
        throw Error();
      onRecorded(result.reference);
    } catch {
      setFailed(true);
      lock(false);
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="form-submit" aria-live="polite">
      <p className="hint">
        Submitting sends your college, contact number, team names and email
        addresses to the organisers’ Google Form. Check that everyone agrees to
        share their details. No payment will be taken.
      </p>
      {failed && (
        <p role="alert">
          We couldn’t verify the submission. Retry with the same details to keep
          the same registration reference.
        </p>
      )}
      <button type="button" className="btn" disabled={pending} onClick={submit}>
        {pending
          ? "Recording…"
          : failed
            ? "Retry submission"
            : "Submit registration"}
      </button>
    </div>
  );
}

export function RegistrationReference({
  reference,
  amount,
}: {
  reference: string;
  amount: number;
}) {
  const [status, setStatus] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(reference);
      setStatus("Copied");
    } catch {
      setStatus("Select the reference above to copy it manually.");
    }
  }
  return (
    <section className="recorded">
      <h2>Registration reference</h2>
      <div className="reference-row">
        <code>{reference}</code>
        <button
          type="button"
          onClick={copy}
          aria-label="Copy registration reference"
        >
          {status === "Copied" ? <Check size={17} /> : <Copy size={17} />}
          {status === "Copied" ? "Copied" : "Copy"}
        </button>
      </div>
      <span
        role="status"
        className={status === "Copied" ? "sr-only" : undefined}
      >
        {status}
      </span>
      <p className="hint">Save this reference for your records.</p>
      <div className="payment-due">
        <span>Payment due</span>
        <strong>₹{amount}</strong>
      </div>
    </section>
  );
}
