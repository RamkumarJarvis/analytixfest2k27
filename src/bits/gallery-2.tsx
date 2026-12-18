"use client";
import { useId, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import ParallaxCarousel, {
  type ParallaxCarouselRef,
} from "./parallax-carousel";
import { events } from "../../events.json";
const EASE = [0.22, 1, 0.36, 1] as const;
const images = events.map((_, i) => "/events/" + i + ".jpg");
const titles = events.map((e) => e.activity);
const frames = events.map((e, i) => ({ title: e.activity, photo: images[i] }));
const controlButton =
  "inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-950 transition-[background-color,opacity] duration-200 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 aria-disabled:cursor-default aria-disabled:opacity-35 aria-disabled:hover:bg-white dark:border-neutral-800 dark:bg-neutral-950 dark:text-white dark:hover:bg-neutral-900 dark:focus-visible:ring-white dark:focus-visible:ring-offset-neutral-950 dark:aria-disabled:hover:bg-neutral-950";

export default function Gallery2() {
  const id = useId(),
    stripId = id + "-strip";
  const reduce = useReducedMotion();
  const [current, setCurrent] = useState(0);
  const [fallback, setFallback] = useState(false);
  const carousel = useRef<ParallaxCarouselRef>(null);
  const event = events[current];
  function glideTo(index: number) {
    const target = (index + events.length) % events.length;
    if (fallback) setCurrent(target);
    else carousel.current?.scrollToIndex(target);
  }
  const step = (dir: number) => glideTo(current + dir);
  return (
    <section
      aria-labelledby={id}
      className="festival px-4 sm:px-6 lg:px-8 overflow-hidden"
    >
      <motion.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={{ duration: reduce ? 0 : 0.6, ease: EASE }}
        className="mx-auto w-full max-w-[1400px]"
      >
        <div className="max-w-3xl">
          <h2
            id={id}
            className="text-3xl font-medium leading-[1.08] tracking-tight text-neutral-950 sm:text-4xl lg:text-5xl dark:text-white"
          >
            Nine ways to compete.
          </h2>
          <p className="mt-5 max-w-2xl text-pretty text-base leading-relaxed text-neutral-600 sm:text-lg dark:text-neutral-400">
            Swipe or use the arrows to explore each event, its rules and team
            size.
          </p>
        </div>
      </motion.div>

      <div className="mt-5">
        <div id={stripId} className="event-stage">
          {fallback ? (
            <div
              role="region"
              aria-label="Festival competitions"
              tabIndex={0}
              className="event-static"
              onKeyDown={(e) => {
                if (e.key === "ArrowRight") step(1);
                if (e.key === "ArrowLeft") step(-1);
                if (e.key === "Home" || e.key === "End") {
                  e.preventDefault();
                  glideTo(e.key === "Home" ? 0 : events.length - 1);
                }
              }}
            >
              <img src={images[current]} alt={event.activity} />
            </div>
          ) : (
            <ParallaxCarousel
              ref={carousel}
              images={images}
              alts={titles}
              ariaLabel="Festival competitions"
              imageWidth={760}
              imageHeight={450}
              gap={28}
              borderRadius={26}
              snap
              loop
              showProgress={false}
              wheelSensitivity={1}
              hoverLean={0.32}
              parallaxIntensity={0.24}
              onIndexChange={setCurrent}
              onUnavailable={() => setFallback(true)}
              onImageClick={() =>
                document
                  .getElementById(id + "-details")
                  ?.scrollIntoView({ block: "center" })
              }
            />
          )}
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
            {frames.map((frame, i) => (
              <button
                key={frame.photo}
                className="event-marker"
                type="button"
                aria-current={i === current ? "true" : undefined}
                aria-label={
                  frame.title + ", event " + (i + 1) + " of " + frames.length
                }
                title={frame.title}
                onClick={() => glideTo(i)}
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
        <article
          id={id + "-details"}
          key={current}
          className="event-copy mx-auto max-w-[1400px]"
        >
          <div>
            <p className="eyebrow">
              {event.category.replace("-", " ")}{" "}
              {event.standalone ? " · standalone" : ""}
            </p>
            <h3>{event.activity}</h3>
            <p>
              {event.time} · {event.venue}
            </p>
            <p>
              {event.minimum === event.maximum
                ? event.minimum
                : event.minimum + "–" + event.maximum}{" "}
              participants
            </p>
          </div>
          <div>
            <p>{event.summary}</p>
            <div className="coordinators">
              {event.coordinators.map((c) => (
                <a key={c.phone} href={"tel:" + c.phone}>
                  {c.name} ↗
                </a>
              ))}
            </div>
            <a className="btn" href={"/register?event=" + current}>
              Register for {event.activity} ↗
            </a>
          </div>
        </article>
        <p className="sr-only" aria-live="polite" aria-atomic="true">
          Event {current + 1} of {frames.length}: {frames[current].title}
        </p>
      </div>
    </section>
  );
}
