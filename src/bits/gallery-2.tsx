"use client";

import { useEffect, useId, useRef, useState } from "react";
import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from "react";
import {
  animate,
  motion,
  useReducedMotion,
  type AnimationPlaybackControls,
} from "motion/react";
import { ArrowLeft, ArrowRight } from "lucide-react";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const GLIDE: [number, number, number, number] = [0.32, 0.72, 0, 1];

type Frame = {
  title: string;
  meta: string;
  photo: string;
  width: number;
  height: number;
  alt: string;
  focus?: string;
};

import { events } from "../../events.json";
const frames: Frame[] = events.map((e, i) => ({
  title: e.activity,
  meta: e.time,
  photo: String(i),
  alt: "",
  width: 1000,
  height: 670,
}));
const lastIndex = frames.length - 1;

const clampIndex = (value: number) => Math.min(Math.max(value, 0), lastIndex);

const photoUrl = (id: string) => "/events/" + id + ".jpg";
const paintThumb = (node: HTMLElement | null, progress: number) => {
  node?.style.setProperty("--g2-p", progress.toFixed(4));
};

const controlButton =
  "inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-950 transition-[background-color,opacity] duration-200 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 aria-disabled:cursor-default aria-disabled:opacity-35 aria-disabled:hover:bg-white dark:border-neutral-800 dark:bg-neutral-950 dark:text-white dark:hover:bg-neutral-900 dark:focus-visible:ring-white dark:focus-visible:ring-offset-neutral-950 dark:aria-disabled:hover:bg-neutral-950";

const strip = [
  "group/strip relative flex select-none overflow-x-auto overscroll-x-contain snap-x snap-mandatory data-[free]:snap-none focus-visible:outline-none md:cursor-grab md:active:cursor-grabbing [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
  "[--g2-pad:1rem] sm:[--g2-pad:1.5rem] lg:[--g2-pad:2rem]",
  "[--g2-gap:1rem] sm:[--g2-gap:1.5rem]",
  "[--g2-share:0.84] sm:[--g2-share:0.62] lg:[--g2-share:0.49] xl:[--g2-share:0.45]",
  "[--g2-content:min(100cqw_-_2_*_var(--g2-pad),1400px)]",
  "[--g2-gutter:calc((100cqw_-_var(--g2-content))_/_2)]",
  "[--g2-slide:calc(var(--g2-content)_*_var(--g2-share))]",
  "-mt-1.5 ml-[calc(var(--g2-gutter)_-_0.375rem)] gap-[var(--g2-gap)] pl-1.5 pt-1.5 scroll-pl-1.5",
  "after:block after:shrink-0 after:w-[calc(100cqw_-_var(--g2-gutter)_-_var(--g2-slide)_-_var(--g2-gap))]",
].join(" ");

type Drag = {
  id: number;
  startX: number;
  startLeft: number;
  lastX: number;
  lastT: number;
  velocity: number;
  active: boolean;
};

export default function Gallery2() {
  const id = useId();
  const stripId = `${id}-strip`;
  const reduce = useReducedMotion() ?? false;
  const scroller = useRef<HTMLUListElement>(null);
  const items = useRef<(HTMLLIElement | null)[]>([]);
  const thumb = useRef<HTMLSpanElement>(null);
  const geometry = useRef({ pitch: 0, scale: 1 });
  const glide = useRef<AnimationPlaybackControls | null>(null);
  const drag = useRef<Drag | null>(null);
  const dragged = useRef(false);
  const currentRef = useRef(0);
  const actions = useRef<{
    step: (direction: 1 | -1) => void;
    interrupt: () => void;
  } | null>(null);
  const [current, setCurrent] = useState(0);
  const event = events[current];

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const view = el.ownerDocument.defaultView ?? window;
    let lastWheel = -Infinity;
    let notching = false;

    const measure = () => {
      const first = items.current[0];
      const last = items.current[lastIndex];
      if (!first || !last || !el.offsetWidth) return;
      const scale = el.getBoundingClientRect().width / el.offsetWidth || 1;
      const span =
        last.getBoundingClientRect().left - first.getBoundingClientRect().left;
      geometry.current = {
        pitch: lastIndex > 0 ? span / scale / lastIndex : el.clientWidth,
        scale,
      };
    };

    const follow = () => {
      const { pitch } = geometry.current;
      if (pitch <= 0) return;
      const progress = el.scrollLeft / pitch;
      paintThumb(thumb.current, progress);
      if (glide.current) return;
      const index = clampIndex(Math.round(progress));
      if (index !== currentRef.current) {
        currentRef.current = index;
        setCurrent(index);
      }
    };

    const realign = () => {
      measure();
      if (!glide.current && !drag.current?.active) {
        el.scrollLeft = currentRef.current * geometry.current.pitch;
      }
      follow();
    };

    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      const unit =
        event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? el.clientWidth : 1;
      const delta = event.deltaX * unit;
      const gap = event.timeStamp - lastWheel;
      lastWheel = event.timeStamp;
      const notch = event.deltaMode !== 0 || Math.abs(delta) >= 50;
      const continuing = notching && gap < 200;
      if (!continuing && !(notch && gap > 120)) {
        notching = false;
        actions.current?.interrupt();
        return;
      }
      notching = true;
      event.preventDefault();
      if (notch && (!continuing || gap >= 40)) {
        actions.current?.step(delta > 0 ? 1 : -1);
      }
    };

    measure();
    follow();
    el.addEventListener("scroll", follow, { passive: true });
    el.addEventListener("wheel", onWheel, { passive: false });
    const Observer =
      (view as Window & typeof globalThis).ResizeObserver ?? ResizeObserver;
    const observer = new Observer(realign);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", follow);
      el.removeEventListener("wheel", onWheel);
      observer.disconnect();
      glide.current?.stop();
      glide.current = null;
    };
  }, []);

  const stopGlide = () => {
    glide.current?.stop();
    glide.current = null;
  };

  const glideTo = (target: number, duration?: number) => {
    const el = scroller.current;
    const { pitch } = geometry.current;
    if (!el || pitch <= 0) return;
    const index = clampIndex(target);
    const to = Math.min(index * pitch, el.scrollWidth - el.clientWidth);
    const from = el.scrollLeft;
    stopGlide();
    currentRef.current = index;
    setCurrent(index);
    if (reduce || Math.abs(to - from) < 1) {
      delete el.dataset.free;
      el.scrollLeft = to;
      paintThumb(thumb.current, to / pitch);
      return;
    }
    el.dataset.free = "";
    const distance = Math.abs(to - from) / pitch;
    const controls = animate(from, to, {
      duration: duration ?? Math.min(0.7 + 0.06 * (distance - 1), 1),
      ease: GLIDE,
      onUpdate: (value) => {
        el.scrollLeft = value;
        paintThumb(thumb.current, value / pitch);
      },
      onComplete: () => {
        if (glide.current !== controls) return;
        glide.current = null;
        el.scrollLeft = to;
        delete el.dataset.free;
      },
    });
    glide.current = controls;
  };

  const step = (direction: 1 | -1) => {
    const target = currentRef.current + direction;
    if (target >= 0 && target <= lastIndex) glideTo(target);
  };

  const interrupt = () => {
    const el = scroller.current;
    if (!glide.current || !el) return;
    stopGlide();
    delete el.dataset.free;
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const moves: Record<string, number> = {
      ArrowRight: currentRef.current + 1,
      ArrowLeft: currentRef.current - 1,
      Home: 0,
      End: lastIndex,
    };
    const target = moves[event.key];
    if (target === undefined) return;
    event.preventDefault();
    glideTo(target);
  };

  useEffect(() => {
    actions.current = { step, interrupt };
  });

  const onPointerDown = (event: ReactPointerEvent<HTMLUListElement>) => {
    dragged.current = false;
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    drag.current = {
      id: event.pointerId,
      startX: event.clientX,
      startLeft: scroller.current?.scrollLeft ?? 0,
      lastX: event.clientX,
      lastT: event.timeStamp,
      velocity: 0,
      active: false,
    };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLUListElement>) => {
    const state = drag.current;
    const el = scroller.current;
    if (!state || !el || event.pointerId !== state.id) return;
    if (!state.active) {
      if ((event.buttons & 1) === 0) {
        drag.current = null;
        return;
      }
      if (Math.abs(event.clientX - state.startX) < 5) return;
      stopGlide();
      state.active = true;
      state.startX = event.clientX;
      state.startLeft = el.scrollLeft;
      dragged.current = true;
      el.dataset.free = "";
      el.setPointerCapture(event.pointerId);
    }
    const elapsed = event.timeStamp - state.lastT;
    if (elapsed > 0) {
      state.velocity =
        ((event.clientX - state.lastX) / elapsed) * 0.7 + state.velocity * 0.3;
    }
    state.lastX = event.clientX;
    state.lastT = event.timeStamp;
    el.scrollLeft =
      state.startLeft - (event.clientX - state.startX) / geometry.current.scale;
  };

  const endDrag = (event: ReactPointerEvent<HTMLUListElement>) => {
    const state = drag.current;
    const el = scroller.current;
    if (!state || event.pointerId !== state.id) return;
    drag.current = null;
    if (!state.active || !el) return;
    if (el.hasPointerCapture(event.pointerId)) {
      el.releasePointerCapture(event.pointerId);
    }
    const { pitch } = geometry.current;
    if (pitch <= 0) {
      delete el.dataset.free;
      return;
    }
    const progress = el.scrollLeft / pitch;
    const fresh =
      event.type === "pointerup" && event.timeStamp - state.lastT < 90;
    const velocity = fresh ? state.velocity : 0;
    const travelled = el.scrollLeft - state.startLeft;
    let target = Math.round(progress);
    if (Math.abs(velocity) > 0.3) {
      target = velocity < 0 ? Math.ceil(progress) : Math.floor(progress);
    } else if (travelled !== 0) {
      const passed = travelled > 0 ? Math.floor(progress) : Math.ceil(progress);
      const into = Math.abs(progress - passed);
      target = into > 0.2 ? passed + Math.sign(travelled) : passed;
    }
    const remaining =
      Math.abs(clampIndex(target) * pitch - el.scrollLeft) / pitch;
    glideTo(target, 0.35 + 0.3 * Math.min(remaining, 1));
  };

  const onSlideClick = (index: number) => {
    if (dragged.current || index === currentRef.current) return;
    glideTo(index);
  };

  const atStart = current === 0;
  const atEnd = current === lastIndex;

  return (
    <section
      aria-labelledby={id}
      className="festival px-4 sm:px-6 lg:px-8 overflow-hidden"
    >
      <motion.div
        initial={{ opacity: 0, y: reduce ? 0 : 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={{ duration: 0.6, ease: EASE }}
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
            Choose an event to see the rules, team size and venue.
          </p>
        </div>
      </motion.div>

      <div
        role="region"
        aria-roledescription="carousel"
        aria-label="Festival competitions"
        onKeyDown={onKeyDown}
        className="mt-9"
      >
        <motion.div
          initial={{ opacity: 0, x: reduce ? 0 : 48 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.7, ease: EASE, delay: 0.08 }}
          className="@container -mx-4 sm:-mx-6 lg:-mx-8"
        >
          <ul
            id={stripId}
            ref={scroller}
            tabIndex={0}
            aria-label="Events"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onLostPointerCapture={endDrag}
            onTouchStart={interrupt}
            className={strip}
          >
            {frames.map((frame, index) => {
              const active = index === current;
              return (
                <li
                  key={frame.photo}
                  ref={(node) => {
                    items.current[index] = node;
                  }}
                  onClick={() => onSlideClick(index)}
                  className="w-[var(--g2-slide)] shrink-0 snap-start snap-always"
                >
                  <div
                    className={`relative aspect-[4/3] overflow-hidden rounded-2xl bg-neutral-100 outline-offset-2 sm:aspect-[3/2] dark:bg-neutral-800 ${
                      active
                        ? "group-focus-visible/strip:outline-2 group-focus-visible/strip:outline-neutral-950 dark:group-focus-visible/strip:outline-white"
                        : ""
                    }`}
                  >
                    <img
                      src={photoUrl(frame.photo)}
                      alt={frame.alt}
                      width={frame.width}
                      height={frame.height}
                      loading={
                        Math.abs(index - current) <= 2 ? "eager" : "lazy"
                      }
                      decoding="async"
                      draggable={false}
                      className={`absolute inset-0 h-full w-full object-cover dark:brightness-90 ${frame.focus ?? ""}`}
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-neutral-950/[0.06] dark:ring-white/[0.08]"
                    />
                  </div>
                  <div className="caption w-0 min-w-full">
                    <p
                      className={`mt-3 truncate text-sm font-medium transition-colors duration-300 sm:text-base ${
                        active
                          ? "text-neutral-950 dark:text-white"
                          : "text-neutral-500 dark:text-neutral-400"
                      }`}
                    >
                      {frame.title}
                    </p>
                    <p className="mt-0.5 truncate text-sm tabular-nums text-neutral-500 dark:text-neutral-400">
                      {frame.meta}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </motion.div>

        <div className="mx-auto mt-6 flex w-full max-w-[1400px] items-center gap-4 sm:mt-8 sm:gap-6">
          <div
            role="group"
            aria-label="Choose an event"
            className="relative flex min-w-0 flex-1 gap-1"
          >
            {frames.map((frame, index) => (
              <button
                key={frame.photo}
                type="button"
                onClick={() => glideTo(index)}
                aria-label={`${frame.title}, event ${index + 1} of ${frames.length}`}
                aria-current={index === current ? "true" : undefined}
                aria-controls={stripId}
                className="group/segment flex h-11 min-w-0 flex-1 basis-0 cursor-pointer items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 dark:focus-visible:ring-white"
              >
                <span className="block h-0.5 w-full rounded-full bg-neutral-300 transition-colors duration-200 group-hover/segment:bg-neutral-400 dark:bg-neutral-700 dark:group-hover/segment:bg-neutral-500" />
              </button>
            ))}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center gap-1"
            >
              {frames.map((frame, index) => (
                <span key={frame.photo} className="flex min-w-0 flex-1 basis-0">
                  {index === 0 && (
                    <span
                      ref={thumb}
                      className="block h-0.5 w-full translate-x-[calc(var(--g2-p,0)*(100%_+_0.25rem))] rounded-full bg-neutral-950 dark:bg-white"
                    />
                  )}
                </span>
              ))}
            </div>
          </div>
          <p
            aria-hidden="true"
            className="shrink-0 text-sm tabular-nums text-neutral-500 dark:text-neutral-400"
          >
            <span className="text-neutral-950 dark:text-white">
              {current + 1}
            </span>{" "}
            / {frames.length}
          </p>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => step(-1)}
              aria-disabled={atStart}
              aria-controls={stripId}
              aria-label="Previous event"
              className={controlButton}
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              aria-disabled={atEnd}
              aria-controls={stripId}
              aria-label="Next event"
              className={controlButton}
            >
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>
        <article key={current} className="event-copy mx-auto max-w-[1400px]">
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
