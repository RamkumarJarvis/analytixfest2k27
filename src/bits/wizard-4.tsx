"use client";
import { useState, useRef } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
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
import { TeamForm, CollegeFields } from "./forms-14";
import Checkout from "../Checkout";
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
}: {
  initial: string | null;
  ready: boolean;
}) {
  const [selected, setSelected] = useState<number[]>(() =>
    events.flatMap((_, i) => (String(i) === initial ? [i] : [])),
  );
  const [step, setStep] = useState(0);
  const [sizes, setSizes] = useState(() => events.map((e) => e.minimum));
  const [entry, setEntry] = useState<Entry | null>(null);
  const [emails, setEmails] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [locked, setLocked] = useState(false);
  const [paid, setPaid] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  function move(next: number) {
    setStep(next);
    setError("");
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
      <div className="reg-heading introReg">
        <div>
          <p className="eyebrow">AnalytixFest 2K27</p>
          <h1>Event registration</h1>
        </div>
        {!paid && <Progress step={step} />}
      </div>
      {!ready && (
        <div className="preview-note">
          <Info size={17} />
          <span>
            <strong>Preview only.</strong> You can review your team and fees.
            Submissions and payments are closed.
          </span>
        </div>
      )}
      <div className="reg-layout" hidden={paid}>
        <form
          id="entry"
          onSubmit={next}
          onInput={(e) => {
            const input = e.target as HTMLInputElement;
            if (input.type === "email")
              setEmails((prev) => ({ ...prev, [input.name]: input.value }));
            setError("");
          }}
        >
          <h2 ref={heading} tabIndex={-1}>
            {["Choose your events", "Team details", "Review your entry"][step]}
          </h2>
          <section hidden={step !== 0}>
            <p className="hint">
              Pair one technical event with one non-technical event, or choose a
              standalone event on its own.
            </p>
            <div role="group" aria-label="Events" className="event-options">
              {events.map((event, i) => {
                const on = selected.includes(i);
                const conflict = selected.find(
                  (j) =>
                    events[j].standalone ||
                    event.standalone ||
                    events[j].category === event.category,
                );
                const disabled = !on && conflict !== undefined;
                return (
                  <label
                    key={i}
                    className={cx("choice", on && "picked")}
                    title={
                      disabled
                        ? "Deselect " +
                          events[conflict!].activity +
                          " to choose this event"
                        : undefined
                    }
                  >
                    <img src={"/events/" + i + ".jpg"} alt="" />
                    <span className="choice-text">
                      <b>{event.activity}</b>
                      <small>
                        {event.standalone
                          ? "Standalone"
                          : event.category === "TECHNICAL"
                            ? "Technical"
                            : "Non-technical"}
                        <i />
                        <Users size={13} />
                        {event.minimum}
                        {event.maximum !== event.minimum
                          ? "–" + event.maximum
                          : ""}
                      </small>
                    </span>
                    <span className="box">
                      <input
                        aria-label={event.activity}
                        type="checkbox"
                        checked={on}
                        disabled={disabled}
                        onChange={() => toggle(i)}
                      />
                      <Check size={14} aria-hidden />
                    </span>
                  </label>
                );
              })}
            </div>
            {selected.length > 0 && (
              <p className="hint selection-help">
                Deselect an event to unlock other choices.
              </p>
            )}
          </section>
          <fieldset hidden={step !== 1} disabled={step !== 1}>
            <p className="hint">
              Enter a contact number for your group. Use the same name and email
              across events to count a participant only once.
            </p>
            <CollegeFields />
            {events.map((event, i) => (
              <fieldset
                key={i}
                hidden={!selected.includes(i)}
                disabled={!selected.includes(i)}
              >
                <TeamForm
                  id={i}
                  n={sizes[i]}
                  change={(delta) => {
                    setSizes((prev) =>
                      prev.map((v, k) => (k === i ? v + delta : v)),
                    );
                    setError("");
                  }}
                />
              </fieldset>
            ))}
            {error && (
              <p role="alert" id="roster-error">
                {error}
              </p>
            )}
          </fieldset>
          {step === 2 && entry && (
            <section id="review">
              <div className="review-group">
                <h3>{entry.college}</h3>
                <p>{entry.phone}</p>
              </div>
              {entry.teams.map(({ id, people }) => (
                <div key={id} className="review-group">
                  <h3>{events[id].activity}</h3>
                  <p>
                    {events[id].time} · {events[id].venue}
                  </p>
                  {people.map((p) => (
                    <div key={p.email} className="person">
                      <strong>{p.name}</strong>
                      <span>{p.email}</span>
                    </div>
                  ))}
                </div>
              ))}
              <div className="person">
                <b>Total fee</b>
                <b>₹{amount}</b>
              </div>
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
              <img alt="" src="/students.webp" />
              <span>
                AnalytixFest <em>2K27</em>
              </span>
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
                  {step === 0 ? "Based on minimum team sizes. " : ""}Includes ID
                  pass, lunch and refreshments.
                </small>
              </div>
              {!ready && step === 2 && (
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
                <small>{step === 0 ? "Estimated fee" : "Team fee"}</small>₹
                {amount}
              </span>
              <button
                form="entry"
                className="btn next"
                type="submit"
                disabled={!selected.length}
              >
                {step === 0 ? "Continue" : "Review registration"} <ArrowRight />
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
