import { Minus, Plus } from "lucide-react";
import { events } from "../../events.json";
export function CollegeFields() {
  return (
    <fieldset className="fields">
      <legend>College &amp; team contact</legend>
      <label>
        College name
        <input
          name="college"
          required
          autoComplete="organization"
          minLength={2}
          maxLength={150}
          placeholder="Your college"
        />
      </label>
      <label>
        Mobile number
        <input
          name="phone"
          required
          type="tel"
          autoComplete="tel-national"
          inputMode="numeric"
          pattern="[0-9]{10}"
          placeholder="10-digit mobile number"
        />
      </label>
    </fieldset>
  );
}
export function TeamForm({
  id,
  n,
  change,
}: {
  id: number;
  n: number;
  change: (delta: number) => void;
}) {
  const event = events[id];
  return (
    <article className="roster">
      <div className="roster-line">
        <h3>{event.activity}</h3>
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
      </div>
      <p>
        {event.time} · {event.venue}
      </p>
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
              autoComplete="off"
              placeholder="Full name"
            />
          </label>
          <label>
            Email address
            <input
              required
              type="email"
              maxLength={150}
              name={id + "email" + j}
              autoComplete="off"
              placeholder="name@example.com"
            />
          </label>
        </fieldset>
      ))}
    </article>
  );
}
