"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import {
  Calendar,
  Trophy,
  GraduationCap,
  MapPin,
  Phone,
  Landmark,
  Menu,
  X,
  ArrowUpRight,
  ChevronDown,
} from "lucide-react";

const about = {
  icon: GraduationCap,
  title: "About",
  description: "The festival and its hosts",
  href: "/#about",
};
const contact = {
  icon: Phone,
  title: "Contact",
  description: "Speak to the student organisers",
  href: "#contact",
};
const visit = [
  {
    icon: MapPin,
    title: "Get directions",
    description: "Puthur, Tiruchirappalli",
    href: "https://www.google.com/maps/search/?api=1&query=Bishop+Heber+College+Tiruchirappalli",
  },
  {
    icon: Landmark,
    title: "College website",
    description: "Bishop Heber College",
    href: "https://bhc.edu.in/",
  },
];
const programme = [
  {
    icon: Trophy,
    title: "Events",
    description: "Explore all nine competitions",
    href: "/#events",
  },
  {
    icon: Calendar,
    title: "Schedule",
    description: "Plan your day on campus",
    href: "/#schedule",
  },
];
const floatingShadow =
  "shadow-[0_1px_2px_rgba(0,0,0,0.04),0_12px_32px_-12px_rgba(0,0,0,0.25)]";

export default function Navigation2({ home }: { home: boolean }) {
  const [activeMenu, setActiveMenu] = useState<"festival" | "mobile" | null>(
    null,
  );
  const root = useRef<HTMLElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!home) return;
    const sync = () =>
      veil.current?.toggleAttribute("data-scrolled", window.scrollY > 40);
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    return () => window.removeEventListener("scroll", sync);
  }, [home]);
  const reduce = useReducedMotion();
  const transition = {
    duration: reduce ? 0 : 0.3,
    ease: [0.22, 1, 0.36, 1] as const,
  };
  const close = () => setActiveMenu(null);
  useEffect(() => {
    if (!activeMenu) return;
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) close();
    };
    const wide = matchMedia("(min-width: 64rem)");
    wide.addEventListener("change", close);
    document.addEventListener("pointerdown", outside);
    return () => {
      wide.removeEventListener("change", close);
      document.removeEventListener("pointerdown", outside);
    };
  }, [activeMenu]);
  const action = (
    <a className="btn compact" href={home ? "/register" : "/"}>
      {home ? "Register now" : "Home"} <ArrowUpRight />
    </a>
  );
  return (
    <header className="mast">
      {home && (
        <div ref={veil} className="nav-veil" aria-hidden="true">
          {[0.5, 1, 2, 4, 8, 16].map((radius, i) => {
            const stop = (n: number) => ((i + n) * 100) / 7 + "%";
            const mask = `linear-gradient(to top,transparent ${stop(0)},black ${stop(1)},black ${stop(2)},transparent ${stop(3)})`;
            return (
              <div
                key={radius}
                style={{
                  maskImage: mask,
                  WebkitMaskImage: mask,
                  backdropFilter: `blur(${radius}px)`,
                  WebkitBackdropFilter: `blur(${radius}px)`,
                }}
              />
            );
          })}
        </div>
      )}
      {activeMenu === "mobile" && (
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-dvh bg-black/40 lg:hidden"
        />
      )}
      <nav
        ref={root}
        aria-label="Primary"
        className="relative mx-auto w-[92%] max-w-[880px]"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) close();
        }}
        onClick={(e) => {
          if ((e.target as Element).closest("a")) close();
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape" && activeMenu) {
            root.current
              ?.querySelector<HTMLButtonElement>('[aria-expanded="true"]')
              ?.focus();
            close();
          }
        }}
      >
        <motion.div
          initial={false}
          animate={{ borderRadius: activeMenu ? 24 : 36 }}
          transition={transition}
          style={{ borderRadius: 36 }}
          className={`nav-shell overflow-hidden border border-[var(--line)] bg-[var(--paper)] ${floatingShadow}`}
        >
          <div className="mastline">
            <a href="/" className="brand">
              <img src="/crest.png" alt="" />
              <span>
                Bishop Heber College<small>Autonomous · Tiruchirappalli</small>
              </span>
            </a>
            <button
              type="button"
              className="nav-focus hidden lg:flex items-center gap-1"
              onClick={() => setActiveMenu(activeMenu ? null : "festival")}
              aria-expanded={activeMenu === "festival"}
              aria-controls="festival-links"
            >
              Festival{" "}
              <ChevronDown
                size={15}
                className={activeMenu === "festival" ? "rotate-180" : ""}
              />
            </button>
            {[...programme, contact].map((item) => (
              <a
                key={item.title}
                href={item.href}
                className="nav-focus hidden lg:block"
              >
                {item.title}
              </a>
            ))}
            {action}
            <button
              type="button"
              className="lg:hidden grid place-items-center rounded-full bg-[var(--ink)] text-white size-11"
              onClick={() => setActiveMenu(activeMenu ? null : "mobile")}
              aria-label={activeMenu === "mobile" ? "Close menu" : "Open menu"}
              aria-expanded={activeMenu === "mobile"}
              aria-controls="festival-links"
            >
              {activeMenu === "mobile" ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
          <AnimatePresence>
            {activeMenu && (
              <motion.div
                id="festival-links"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={transition}
                className="overflow-hidden"
              >
                <div
                  data-lenis-prevent
                  className="grid max-h-[calc(100dvh-108px)] overflow-y-auto overscroll-contain sm:grid-cols-2 gap-2 p-2 pt-0"
                >
                  {(activeMenu === "mobile"
                    ? [about, ...programme, contact, ...visit]
                    : [about, contact, ...visit]
                  ).map(({ icon: Icon, ...item }, index) => (
                    <motion.a
                      key={item.title}
                      href={item.href}
                      initial={{ opacity: 0, y: reduce ? 0 : 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        ...transition,
                        delay: reduce ? 0 : index * 0.035,
                      }}
                      className="flex items-center gap-3 rounded-2xl bg-[#eeeee5] p-3 lg:p-4 transition-colors hover:bg-[#e1e5d7]"
                    >
                      <span className="rounded-[10px] bg-[var(--paper)] p-2 text-[var(--clay)]">
                        <Icon size={18} strokeWidth={1.75} />
                      </span>
                      <span className="text-sm font-semibold">
                        {item.title}
                        <span className="block text-[13px] font-normal text-[#535d52]">
                          {item.description}
                        </span>
                      </span>
                    </motion.a>
                  ))}
                  {activeMenu === "mobile" && (
                    <div className="menu-action">{action}</div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </nav>
    </header>
  );
}
