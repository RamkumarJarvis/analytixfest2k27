"use client";
import { useState, useRef, useEffect } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Clock,
  Check,
  Info,
  MapPin,
  Users,
  Ticket,
  Pencil,
} from "lucide-react";
import {
  events,
  advertisedFeeINRPerParticipant as fee,
} from "../../events.json";
import { price, type Entry } from "../registration";
import { groups, programme } from "../programme";
import { TeamForm, CollegeFields } from "./forms-14";
import Checkout from "../Checkout";
import FormSubmission, { RegistrationReference } from "../FormSubmission";
const cx = (...c: (string | false | null | undefined)[]) =>
  c.filter(Boolean).join(" ");

const text1 = "text-neutral-900 dark:text-neutral-100";

const text3 = "text-neutral-900/66 dark:text-neutral-100/66";
const typeLabel = "text-[14px]/[16px] font-[450]";
const stepIndicator =
  "grid size-6 shrink-0 place-items-center rounded-[var(--rb-r-sm,6px)] border text-[12px]/[16px] font-[450] tabular-nums";
const stepDone =
  "border-neutral-900/12 bg-white dark:bg-neutral-900 text-neutral-900/80 dark:text-neutral-100/80 dark:border-neutral-100/14";
const stepCurrent =
  "border-neutral-900 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 dark:border-neutral-100";
const stepUpcoming =
  "border-neutral-900/12 bg-white dark:bg-neutral-900 text-neutral-900/66 dark:text-neutral-100/66 dark:border-neutral-100/14";
const stepConnector =
  "h-px min-w-4 flex-1 bg-neutral-900/8 dark:bg-neutral-100/8";
const stepConnectorDone =
  "h-px min-w-4 flex-1 bg-neutral-900 dark:bg-neutral-100";

const STEPS = ["Events", "Team details", "Review"];
function Progress({ step }: { step: number }) {
  return (
    <ol className="progress" aria-label="Registration progress">
      {STEPS.map((label, i) => {
        const done = i < step;
        const active = i === step;

        return (
          <li
            key={label}
            className={cx(
              "flex min-w-0 items-center gap-3",
              i < STEPS.length - 1 && "flex-1",
            )}
          >
            <span
              aria-current={active ? "step" : undefined}
              className="flex min-w-0 items-center gap-2"
            >
              <span
                aria-hidden="true"
                className={cx(
                  stepIndicator,
                  done ? stepDone : active ? stepCurrent : stepUpcoming,
                )}
              >
                {done ? <Check size={15} /> : <bdi>{i + 1}</bdi>}
              </span>
              <span
                dir="auto"
                className={cx(
                  typeLabel,
                  active || done ? text1 : text3,
                  "truncate",
                )}
              >
                {label}
                <span className="sr-only">
                  {done ? ", done" : active ? ", current" : ""}
                </span>
              </span>
            </span>

            {i < STEPS.length - 1 && (
              <span
                aria-hidden="true"
                className={done ? stepConnectorDone : stepConnector}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
export default function Wizard4({
  initial,
  ready,
  collect,
}: {
  initial: string | null;
  ready: boolean;
  collect: boolean;
}) {
  const [selected, setSelected] = useState<number[]>(() =>
    events.flatMap((_, i) => (String(i) === initial ? [i] : [])),
  );
  const [interactive, setInteractive] = useState(false);
  // A static page is built without its query string, so read ?event= here.
  useEffect(() => {
    setInteractive(true);
    if (initial !== null) return;
    const wanted = new URLSearchParams(location.search).get("event");
    const id = events.findIndex((_, i) => String(i) === wanted);
    if (id >= 0) setSelected([id]);
  }, [initial]);
  const [step, setStep] = useState(0);
  const [sizes, setSizes] = useState(() => events.map((e) => e.minimum));
  const [entry, setEntry] = useState<Entry | null>(null);
  const [emails, setEmails] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [invalid, setInvalid] = useState("");
  function report(field: HTMLInputElement, message: string) {
    setInvalid(field.name);
    setError(message);
    field.focus({ preventScroll: true });
    requestAnimationFrame(() => field.scrollIntoView({ block: "center" }));
  }
  const [locked, setLocked] = useState(false);
  const [reference, setReference] = useState("");
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (reference) {
      title.current?.focus({ preventScroll: true });
      title.current?.scrollIntoView({ block: "start" });
    }
  }, [reference]);
  const [paid, setPaid] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  function move(next: number) {
    setStep(next);
    setError("");
    setInvalid("");
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "start" });
    });
  }
  const toggle = (id: number) =>
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id],
    );
  const slots = selected.flatMap((i) =>
    Array.from(
      { length: sizes[i] },
      (_, j) => emails[i + "email" + j]?.trim().toLowerCase() || Symbol(),
    ),
  );
  const count = new Set(slots).size;
  const amount = step === 2 && entry ? price(entry) : count * fee;
  function next(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (step === 0) {
      if (selected.length) move(1);
      return;
    }
    if (step !== 1) return;
    const form = e.currentTarget;
    const participants = new Map<string, string>();
    const teamEmails = new Set<string>();
    for (const field of form.querySelectorAll<HTMLInputElement>(
      "input[required]:enabled",
    )) {
      const value = field.value.trim();
      const label =
        field.labels?.[0]?.firstChild?.textContent?.trim() || "This field";
      if (!value) return report(field, label + " is required.");
      if (field.type === "tel" && !field.validity.valid)
        return report(
          field,
          "Enter 10 digits without a country code or spaces.",
        );
      if (field.minLength === 2 && value.length < 2)
        return report(field, label + " must contain at least two characters.");
      if (field.type !== "email") continue;
      const email = value.toLowerCase();
      if (!field.validity.valid || !/^\S+@[^@\s]+\.\S+$/.test(email))
        return report(
          field,
          "Enter a complete email address, such as name@example.org.",
        );
      const name = (
        form.elements.namedItem(
          field.name.replace("email", "name"),
        ) as HTMLInputElement
      ).value
        .trim()
        .toLowerCase();
      const teamKey = field.name.split("email")[0] + ":" + email;
      if (teamEmails.has(teamKey))
        return report(
          field,
          "This email is already on this team. Enter a different email for each person.",
        );
      if (participants.has(email) && participants.get(email) !== name)
        return report(
          field,
          "This email appears on the other team. Use the same name for a returning participant or correct the email.",
        );
      teamEmails.add(teamKey);
      participants.set(email, name);
    }
    const data = new FormData(e.currentTarget);
    const field = (k: string) => String(data.get(k) ?? "").trim();
    const draft = {
      college: field("college"),
      phone: field("phone"),
      teams: selected.map((id) => ({
        id,
        people: Array.from({ length: sizes[id] }, (_, j) => ({
          name: field(id + "name" + j),
          email: field(id + "email" + j),
        })),
      })),
    };
    try {
      price(draft);
      setEntry(draft);
      move(2);
    } catch (err) {
      setError((err as Error).message);
      requestAnimationFrame(() =>
        document
          .getElementById("roster-error")
          ?.scrollIntoView({ block: "center" }),
      );
    }
  }
  return (
    <div className="wrap registration">
      <div className="reg-heading">
        <div>
          <p className="eyebrow">AnalytixFest 2K27</p>
          <h1 ref={title} tabIndex={-1}>
            {reference ? "Registration recorded" : "Event registration"}
          </h1>
        </div>
        {!paid && !reference && <Progress step={step} />}
      </div>
      {!ready && !collect && (
        <div className="preview-note">
          <Info size={17} />
          <span>
            <strong>Preview only.</strong> Registration and payments are closed.
          </span>
        </div>
      )}
      <div className="reg-layout" hidden={paid}>
        <form
          id="entry"
          noValidate
          onSubmit={next}
          onInput={(e) => {
            const input = e.target as HTMLInputElement;
            if (input.type === "email")
              setEmails((prev) => ({ ...prev, [input.name]: input.value }));
            setError("");
            setInvalid("");
          }}
        >
          {reference ? (
            <RegistrationReference reference={reference} amount={amount} />
          ) : (
            <>
              <p className="step-count" aria-live="polite">
                Step {step + 1} of 3
              </p>
              <h2 ref={heading} tabIndex={-1}>
                {
                  ["Choose your events", "Team details", "Review your entry"][
                    step
                  ]
                }
              </h2>
            </>
          )}
          <section hidden={step !== 0}>
            <p className="hint">
              Enter one event or pair a technical event with a non-technical
              one. Enter Buildathon or IPL Auction on its own.
            </p>
            <details className="fee-guide">
              <summary>₹{fee} per person · Rules &amp; fees</summary>
              <p className="hint">
                For example, you can pair Bug Flayer with Ad-Zap.
              </p>
              <p className="hint">
                The estimate counts each email once across events. Confirm
                repeat-entry charges with the <a href="#contact">organisers</a>.
              </p>
            </details>
            <p role="status" className="selection-help">
              {selected.length > 0 &&
                selected.map((i) => events[i].activity).join(" + ") +
                  " selected. Uncheck to change."}
            </p>
            <div role="group" aria-label="Events" className="event-options">
              {groups.map((group) => (
                <fieldset
                  key={group}
                  className="choice-group"
                  disabled={!interactive}
                >
                  <legend>{group}</legend>
                  {programme
                    .filter((event) => event.group === group)
                    .map((event) => {
                      const i = event.id;
                      const on = selected.includes(i);
                      const conflict = selected.find(
                        (j) =>
                          events[j].standalone ||
                          event.standalone ||
                          events[j].category === event.category,
                      );
                      const disabled = !on && conflict !== undefined;
                      const reason = disabled
                        ? event.standalone
                          ? "Clear your selection to enter this event alone."
                          : events[conflict!].standalone
                            ? events[conflict!].activity +
                              " must be entered alone."
                            : "Remove " +
                              events[conflict!].activity +
                              " to switch " +
                              group.toLowerCase() +
                              " events."
                        : "";
                      return (
                        <div className="option" key={i}>
                          <label className={cx("choice", on && "picked")}>
                            <img
                              loading="lazy"
                              src={"/events/" + i + ".jpg"}
                              alt=""
                            />
                            <span className="choice-text">
                              <b>{event.activity}</b>
                              <small id={"facts-" + i}>
                                {event.team} · {event.time} IST
                              </small>
                              {disabled && (
                                <small id={"reason-" + i} className="reason">
                                  {reason}
                                </small>
                              )}
                            </span>
                            <span className="box">
                              <input
                                aria-label={event.activity}
                                aria-describedby={
                                  "facts-" +
                                  i +
                                  (disabled ? " reason-" + i : "")
                                }
                                type="checkbox"
                                checked={on}
                                disabled={disabled}
                                onChange={() => toggle(i)}
                              />
                              <Check size={14} aria-hidden />
                            </span>
                          </label>
                          <details>
                            <summary>
                              Event details
                              <span className="sr-only">
                                {" "}
                                for {event.activity}
                              </span>
                            </summary>
                            <p>{event.venue}</p>
                            {event.notice && (
                              <p className="notice">{event.notice}</p>
                            )}
                            <p>{event.summary}</p>
                            <a
                              className="read-event"
                              href={"/events/" + event.slug}
                            >
                              Full rules for {event.activity} ↗
                            </a>
                          </details>
                        </div>
                      );
                    })}
                </fieldset>
              ))}
            </div>
          </section>
          <fieldset hidden={step !== 1} disabled={step !== 1}>
            <p className="hint">
              All fields are required. Enter a contact number for your group.
              Use the same name and email across events to count a participant
              only once.
            </p>
            <CollegeFields invalid={invalid} error={error} />
            {events.map((event, i) => (
              <fieldset
                key={i}
                hidden={!selected.includes(i)}
                disabled={!selected.includes(i)}
              >
                <TeamForm
                  invalid={invalid}
                  error={error}
                  id={i}
                  n={sizes[i]}
                  change={(delta) => {
                    setSizes((prev) =>
                      prev.map((v, k) => (k === i ? v + delta : v)),
                    );
                    setError("");
                    setInvalid("");
                  }}
                />
              </fieldset>
            ))}
            {error && !invalid && (
              <p role="alert" id="roster-error">
                {error}
              </p>
            )}
          </fieldset>
          {step === 2 && entry && (
            <section id="review">
              {!reference && (
                <p className="hint">
                  {collect
                    ? "Check the roster and fee estimate before submitting."
                    : locked
                      ? "Check payment status below before retrying."
                      : ready
                        ? "Check each roster and the total before opening Razorpay. Payment must be verified to confirm registration."
                        : "Preview only. No entry has been submitted and no payment has been taken."}
                </p>
              )}
              <div className="review-group">
                <p className="review-label">College &amp; contact</p>
                <h3>{entry.college}</h3>
                <p>{entry.phone}</p>
              </div>
              {entry.teams.map(({ id, people }) => (
                <div key={id} className="review-group">
                  <h3>{events[id].activity}</h3>
                  <p className="event-info">
                    <Clock size={16} />
                    {events[id].time} IST
                  </p>
                  <p className="event-info">
                    <MapPin size={16} />
                    {events[id].venue}
                  </p>
                  {events[id].notice && (
                    <p className="notice">{events[id].notice}</p>
                  )}
                  {people.map((p) => (
                    <div key={p.email} className="person">
                      <strong>{p.name}</strong>
                      <span>{p.email}</span>
                    </div>
                  ))}
                </div>
              ))}
              {!reference && (
                <>
                  {" "}
                  <div className="person">
                    <b>
                      ₹{fee} × {count} unique{" "}
                      {count === 1 ? "participant" : "participants"}
                    </b>
                    <b>₹{amount}</b>
                  </div>
                  <p className="hint">
                    Total based on distinct email addresses.{" "}
                    {entry.teams.length > 1 &&
                      "Confirm the fee for shared participants with the organisers."}
                  </p>
                  {collect && (
                    <FormSubmission
                      entry={entry}
                      lock={setLocked}
                      onRecorded={setReference}
                    />
                  )}
                </>
              )}
            </section>
          )}
          {!locked && step > 0 && (
            <button
              className="edit-link"
              type="button"
              id="edit"
              onClick={() => move(step - 1)}
            >
              {step === 2 ? <Pencil size={16} /> : <ArrowLeft size={17} />}
              {step === 2 ? "Edit details" : "Change events"}
            </button>
          )}
        </form>
        <aside className="pass" aria-label="Registration summary">
          <div className="pass-panel">
            <div className="pass-cover">
              <img alt="" src="/night.webp" />
              <span>AnalytixFest 2K27</span>
            </div>
            <div className="pass-body">
              <h3>Registration summary</h3>
              <p>
                <CalendarDays />
                19 January 2027 · 8:30 AM
              </p>
              <p>
                <MapPin />
                Bishop Heber College, Trichy
              </p>
              <div className="picks">
                {selected.length ? (
                  selected.map((id) => (
                    <div key={id}>
                      <b>{events[id].activity}</b>
                      <span>
                        <Users />
                        {sizes[id]}
                      </span>
                    </div>
                  ))
                ) : (
                  <span>No events selected</span>
                )}
              </div>
              <div aria-live="polite">
                <div className="fee-line">
                  <span>
                    ₹{fee} × {count}{" "}
                    {count === 1 ? "participant" : "participants"}
                  </span>
                  <strong>₹{amount}</strong>
                </div>
                <small>
                  {step === 0
                    ? "Estimate based on selected team sizes. "
                    : step === 1
                      ? "Estimate until all emails are entered. "
                      : "Each email is counted once. "}
                  Includes ID pass, lunch and refreshments.
                </small>
              </div>
              {!ready && !collect && step === 2 && (
                <p className="closed">
                  <Ticket />
                  Preview complete · No payment taken
                </p>
              )}
            </div>
          </div>
          {step < 2 && (
            <div className="next-row">
              <span>
                <small>Estimate</small>₹{amount}
              </span>
              <button
                form="entry"
                className="btn next"
                type="submit"
                disabled={!interactive || !selected.length}
              >
                {!interactive
                  ? "Loading…"
                  : step === 0
                    ? "Continue"
                    : "Review registration"}{" "}
                <ArrowRight />
              </button>
            </div>
          )}
          {ready && step === 2 && !locked && (
            <div className="next-row">
              <button className="btn next" type="submit" form="checkout">
                Pay ₹{amount}
                <ArrowRight />
              </button>
            </div>
          )}
        </aside>
      </div>
      {ready && (
        <Checkout
          entry={step === 2 ? entry : null}
          locked={locked}
          setLocked={setLocked}
          setPaid={setPaid}
        />
      )}
    </div>
  );
}
