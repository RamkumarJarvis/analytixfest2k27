import gsap from "gsap";
import { animate } from "motion";
import {
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type Ref,
  type PointerEvent,
} from "react";
import { programme } from "../programme";

// Slot interpolation from the supplied Softfocus Astro showcase.
interface Pose {
  x: number;
  y: number;
  rotate: number;
  scale: number;
  opacity: number;
  dim: number;
  z: number;
}

const POSES: Pose[] = [
  { x: 0, y: 0, rotate: 0, scale: 1, opacity: 1, dim: 0, z: 0 },
  { x: 0.1, y: 0.03, rotate: 8, scale: 0.94, opacity: 1, dim: 0.3, z: 0 },
  { x: -0.09, y: 0.05, rotate: -9, scale: 0.88, opacity: 1, dim: 0.5, z: 0 },
  { x: -0.05, y: 0.06, rotate: -5, scale: 0.8, opacity: 0, dim: 0.6, z: 0 },
];

const OUT: Pose = {
  x: -1.22,
  y: -0.04,
  rotate: -16,
  scale: 0.95,
  opacity: 1,
  dim: 0,
  z: 0,
};

function wave(t: number): number {
  return 0.5 - 0.5 * Math.cos(Math.PI * Math.min(Math.max(t, 0), 1));
}

function mix(a: Pose, b: Pose, t: number, z: number): Pose {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    rotate: a.rotate + (b.rotate - a.rotate) * t,
    scale: a.scale + (b.scale - a.scale) * t,
    opacity: a.opacity + (b.opacity - a.opacity) * t,
    dim: a.dim + (b.dim - a.dim) * t,
    z,
  };
}

function wrap(value: number, n: number): number {
  return ((value % n) + n) % n;
}

function poseAt(s: number, n: number): Pose {
  const front = POSES[0] as Pose;
  const hidden = POSES[3] as Pose;
  if (s > n - 1) {
    const u = n - s;
    return u <= 0.5
      ? mix(front, OUT, wave(u / 0.5), 200)
      : mix(OUT, hidden, wave((u - 0.5) / 0.5), 0);
  }
  const i = Math.floor(s);
  const a = POSES[Math.min(i, 3)] as Pose;
  const b = POSES[Math.min(i + 1, 3)] as Pose;
  return mix(a, b, s - i, Math.round(100 - s * 10));
}

export type StackControl = {
  step: (dir: 1 | -1) => void;
  select: (index: number) => void;
};
const count = programme.length;

export default function StudioDeck({
  ref,
  onChange,
}: {
  ref: Ref<StackControl>;
  onChange: (index: number) => void;
}) {
  const deck = useRef<HTMLDivElement>(null);
  const spring = useRef<{ stop(): void } | null>(null);
  const cue = useRef<HTMLSpanElement>(null);
  function trackPointer(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse") return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - box.left;
    const y = e.clientY - box.top;
    cue.current!.style.transform = `translate(${x}px,${y}px)`;
    if (!reduced()) {
      deck.current!.style.setProperty(
        "--pitch",
        `${(0.5 - y / box.height) * 10}deg`,
      );
      deck.current!.style.setProperty(
        "--yaw",
        `${(x / box.width - 0.5) * 14}deg`,
      );
    }
  }
  function resetTilt() {
    deck.current?.style.removeProperty("--pitch");
    deck.current?.style.removeProperty("--yaw");
  }
  const state = useRef({ position: 0, target: 0 });
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    start: number;
    width: number;
    horizontal: boolean;
    last: number;
    time: number;
    velocity: number;
  } | null>(null);
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  function paint() {
    if (!deck.current) return;
    const cards = deck.current.children;
    for (let i = 0; i < count; i++) {
      const card = cards[i] as HTMLElement;
      const pose = poseAt(wrap(i - state.current.position, count), count);
      card.hidden = pose.opacity === 0;
      if (card.hidden) continue;
      card.style.transform =
        "translate3d(" +
        pose.x * 100 +
        "%," +
        pose.y * 100 +
        "%,0) rotate(" +
        pose.rotate +
        "deg) scale(" +
        pose.scale +
        ")";
      card.style.opacity = String(pose.opacity);
      card.style.zIndex = String(pose.z);
      card.style.setProperty("--shade", String(pose.dim));
    }
  }
  function settle(target: number) {
    const s = state.current;
    spring.current?.stop();
    s.target = target;
    onChange(wrap(target, count));
    if (reduced()) {
      s.position = target;
      paint();
      return;
    }
    spring.current = animate(s.position, target, {
      type: "spring",
      stiffness: 140,
      damping: 22,
      mass: 1,
      onUpdate(value) {
        s.position = value;
        paint();
      },
    });
  }
  useImperativeHandle(ref, () => ({
    step: (dir) => settle(state.current.target + dir),
    select: (index) => {
      const s = state.current;
      const distance = wrap(index - s.target, count);
      if (!distance) return;
      const delta = distance > count / 2 ? distance - count : distance;
      // A direct selection should throw one card, not race through every event.
      if (Math.abs(delta) > 1) {
        const target = s.target + delta;
        spring.current?.stop();
        s.position = s.target = target;
        paint();
        onChange(index);
        if (!reduced())
          gsap.fromTo(
            deck.current!.children[index],
            { clipPath: "inset(0 100% 0 0)" },
            {
              clipPath: "inset(0 0% 0 0)",
              duration: 0.32,
              clearProps: "clipPath",
              overwrite: true,
            },
          );
      } else settle(s.target + delta);
    },
  }));
  useLayoutEffect(() => {
    const s = state.current;
    const cards = Array.from(deck.current!.children);
    paint();
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    const reset = () => {
      resetTilt();
      drag.current = null;
      spring.current?.stop();
      gsap.killTweensOf(cards);
      cards.forEach((el) => ((el as HTMLElement).style.clipPath = ""));
      s.position = s.target;
      paint();
    };
    mq.addEventListener("change", reset);
    return () => {
      mq.removeEventListener("change", reset);
      spring.current?.stop();
      gsap.killTweensOf(cards);
    };
  }, []);
  function end(event: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || event.pointerId !== d.id) return;
    drag.current = null;
    const dx = event.clientX - d.x;
    if (event.type === "pointercancel") {
      if (d.horizontal) settle(state.current.target);
      return;
    }
    if (d.horizontal) {
      const fling =
        performance.now() - d.time < 120
          ? gsap.utils.clamp(-0.6, 0.6, -d.velocity * 0.35)
          : 0;
      const delta = gsap.utils.clamp(
        -1,
        1,
        Math.round(-dx / (d.width * 1.15) + fling),
      );
      const step =
        delta ||
        (Math.abs(dx) > Math.min(42, d.width * 0.18) ? -Math.sign(dx) : 0);
      settle(state.current.target + step);
    } else if (Math.hypot(dx, event.clientY - d.y) < 8)
      settle(state.current.target + 1);
  }
  return (
    <div
      className="studio-stack"
      role="region"
      aria-roledescription="carousel"
      aria-label="Festival competitions. Use left and right arrow keys to change events."
      tabIndex={0}
      onKeyDown={(e) => {
        if (
          e.key === "ArrowRight" ||
          e.key === "ArrowLeft" ||
          e.key === "Enter" ||
          e.key === " "
        ) {
          e.preventDefault();
          settle(state.current.target + (e.key === "ArrowLeft" ? -1 : 1));
        }
      }}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          start: state.current.target,
          width: e.currentTarget.offsetWidth,
          horizontal: false,
          last: e.clientX,
          time: performance.now(),
          velocity: 0,
        };
      }}
      onPointerEnter={trackPointer}
      onPointerLeave={resetTilt}
      onPointerMove={(e) => {
        trackPointer(e);
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        const dx = e.clientX - d.x;
        if (!d.horizontal) {
          if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(e.clientY - d.y))
            return;
          d.horizontal = true;
          spring.current?.stop();
          d.start = state.current.position;
        }
        const now = performance.now();
        d.velocity =
          (0.6 * (e.clientX - d.last)) / Math.max(1, now - d.time) +
          0.4 * d.velocity;
        d.last = e.clientX;
        d.time = now;
        if (!reduced()) {
          state.current.position =
            d.start - gsap.utils.clamp(-0.93, 0.93, dx / (d.width * 1.15));
          paint();
        }
      }}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div className="studio-planes" ref={deck}>
        {programme.map(({ id }) => (
          <div
            key={id}
            aria-hidden="true"
            className="studio-card"
            hidden={id > 2}
          >
            <img
              src={"/events/" + id + ".jpg"}
              draggable={false}
              alt=""
              loading="lazy"
              decoding="async"
            />
          </div>
        ))}
      </div>
      <span ref={cue} aria-hidden="true" className="drag-cue">
        Drag
      </span>
    </div>
  );
}
