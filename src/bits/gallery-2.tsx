"use client";
import gsap from "gsap";
import { useId, useLayoutEffect, useRef, useState } from "react";

import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  MapPin,
  Users,
  Clock3,
  Phone,
} from "lucide-react";
import StudioDeck, { type StackControl } from "./studio-deck";
import StaggeredText from "./staggered-text";
import { programme } from "../programme";
import { events } from "../../events.json";

const images = events.map((_, i) => "/events/" + i + ".jpg");
const frames = events.map((e, i) => ({ title: e.activity, photo: images[i] }));
const controlButton =
  "inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-950 transition-[background-color,opacity] duration-200 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 aria-disabled:cursor-default aria-disabled:opacity-35 aria-disabled:hover:bg-white dark:border-neutral-800 dark:bg-neutral-950 dark:text-white dark:hover:bg-neutral-900 dark:focus-visible:ring-white dark:focus-visible:ring-offset-neutral-950 dark:aria-disabled:hover:bg-neutral-950";

export default function Gallery2() {
  const id = useId(),
    stripId = id + "-strip";

  const [current, setCurrent] = useState(0);

  const carousel = useRef<StackControl>(null);
  const event = events[current];
  const copy = useRef<HTMLElement>(null);
  const previous = useRef(0);
  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = current;
    if (
      !copy.current ||
      before === current ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const ctx = gsap.context(() => {
      gsap.from("h3 > span,.rules,.facts", {
        y: 7,
        filter: "blur(3px)",
        opacity: 0.5,
        stagger: 0.025,
        duration: 0.32,
        ease: "power2.out",
        clearProps: "transform,filter,opacity",
      });
    }, copy);
    return () => ctx.revert();
  }, [current]);
  const step = (dir: 1 | -1) => carousel.current?.step(dir);
  return (
    <section className="festival" aria-labelledby={id}>
      <div className="wrap">
        <div className="event-visual">
          <div id={stripId} className="event-stage">
            <h2 className="deck-title" id={id}>
              <span>Nine events,</span> <span>one day.</span>
            </h2>
            <StudioDeck ref={carousel} onChange={setCurrent} />
          </div>
          <div className="event-selector">
            <button
              type="button"
              className={controlButton}
              aria-label="Previous event"
              aria-controls={stripId}
              onClick={() => step(-1)}
            >
              <ArrowLeft size={19} />
            </button>
            <div role="group" aria-label="Choose an event">
              <span
                aria-hidden="true"
                className="marker-track"
                style={{
                  transform: "translateX(" + current * 100 + "%)",
                  width: 100 / events.length + "%",
                }}
              />
              {frames.map((frame, i) => (
                <button
                  key={frame.photo}
                  className="event-marker"
                  type="button"
                  aria-current={i === current ? "true" : undefined}
                  aria-label={
                    frame.title + ", event " + (i + 1) + " of " + frames.length
                  }
                  data-title={frame.title}
                  onClick={() => carousel.current?.select(i)}
                />
              ))}
            </div>
            <button
              type="button"
              className={controlButton}
              aria-label="Next event"
              aria-controls={stripId}
              onClick={() => step(1)}
            >
              <ArrowRight size={19} />
            </button>
          </div>
        </div>
        <article className="event-copy" ref={copy}>
          <p className="eyebrow">
            {String(current + 1).padStart(2, "0")} / 09 ·{" "}
            {programme[current].group}
            {event.notice && (
              <span className="deck-note">
                {" "}
                · {current === 0 ? "Confirm time" : "Confirm room"}
              </span>
            )}
          </p>
          <StaggeredText external as="h3" text={event.activity} />
          <p className="rules">{programme[current].purpose}</p>
          <div className="facts">
            <span>
              <Clock3 />
              {event.time} IST
            </span>
            <span>
              <Users />
              {programme[current].team}
            </span>
            <span>
              <MapPin />
              {event.venue}
            </span>
          </div>
          <div className="deck-actions">
            <a
              className="btn"
              href={"/register?event=" + current}
              aria-label={"Register for " + event.activity}
            >
              Register <ArrowRight size={17} />
            </a>
            <a href="#schedule" className="textlink">
              Schedule <ArrowDown size={16} />
            </a>
          </div>
          <details key={current}>
            <summary>Rules &amp; contacts</summary>
            {event.notice && <p className="notice">{event.notice}</p>}
            <p>{event.summary}</p>
            <div className="coordinators" aria-label="Event coordinators">
              {event.coordinators.map((c) => (
                <a key={c.phone} href={"tel:" + c.phone}>
                  <Phone size={13} />
                  {c.name}
                </a>
              ))}
            </div>
          </details>
        </article>
        <p className="sr-only" aria-live="polite" aria-atomic="true">
          Event {current + 1} of {frames.length}: {frames[current].title}
        </p>
      </div>
    </section>
  );
}
