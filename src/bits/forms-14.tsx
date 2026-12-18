import { Minus, Plus } from "lucide-react";
import { events } from "../../events.json";
import { programme } from "../programme";
type Feedback = { invalid: string; error: string };
function feedback(field: string, invalid: string) {
  return field === invalid
    ? { "aria-invalid": true, "aria-describedby": "field-error" }
    : {};
}
function Problem({ error }: { error: string }) {
  return (
    <span role="alert" id="field-error">
      {error}
    </span>
  );
}
export function CollegeFields({ invalid, error }: Feedback) {
  return (
    <fieldset className="fields">
      <legend>College &amp; team contact</legend>
      <label>
        College name
        <input
          name="college"
          {...feedback("college", invalid)}
          required
          autoComplete="organization"
          minLength={2}
          maxLength={150}
          placeholder="Your college"
        />
        {invalid === "college" && <Problem error={error} />}
      </label>
      <label>
        Mobile number (10 digits)
        <input
          name="phone"
          {...feedback("phone", invalid)}
          required
          type="tel"
          autoComplete="tel-national"
          inputMode="numeric"
          pattern="[0-9]{10}"
          placeholder="10-digit mobile number"
        />
        {invalid === "phone" && <Problem error={error} />}
      </label>
    </fieldset>
  );
}
export function TeamForm({
  id,
  n,
  change,
  invalid,
  error,
}: Feedback & {
  id: number;
  n: number;
  change: (delta: number) => void;
}) {
  const event = events[id];
  return (
    <article className="roster">
      <div className="roster-line">
        <h3>{event.activity}</h3>
        {event.minimum !== event.maximum && (
          <div
            role="group"
            aria-label={`${event.activity} team size`}
            className="quantity"
          >
            <button
              type="button"
              aria-label={`Remove one ${event.activity}`}
              disabled={n <= event.minimum}
              onClick={() => change(-1)}
              className="size-control"
            >
              <Minus size={16} />
            </button>
            <output aria-live="polite" className="w-8 text-center tabular-nums">
              {n}
            </output>
            <button
              type="button"
              aria-label={`Add one ${event.activity}`}
              disabled={n >= event.maximum}
              onClick={() => change(1)}
              className="size-control"
            >
              <Plus size={16} />
            </button>
          </div>
        )}
      </div>
      <p>
        {programme[id].team} · {event.time} IST · {event.venue}
      </p>
      {event.notice && <p className="notice">{event.notice}</p>}
      {Array.from({ length: event.maximum }, (_, j) => (
        <fieldset className="fields" key={j} hidden={j >= n} disabled={j >= n}>
          <legend>Participant {j + 1}</legend>
          <label>
            Full name
            <input
              required
              minLength={2}
              maxLength={100}
              name={id + "name" + j}
              {...feedback(id + "name" + j, invalid)}
              autoComplete="off"
              placeholder="Full name"
            />
            {invalid === id + "name" + j && <Problem error={error} />}
          </label>
          <label>
            Email address
            <input
              required
              type="email"
              maxLength={150}
              name={id + "email" + j}
              {...feedback(id + "email" + j, invalid)}
              autoComplete="off"
              placeholder="name@example.com"
            />
            {invalid === id + "email" + j && <Problem error={error} />}
          </label>
        </fieldset>
      ))}
    </article>
  );
}
