"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type Variants,
} from "motion/react";
import { ArrowUpRight, Menu, X } from "lucide-react";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const links = ["About", "Events", "Schedule", "Contact"];

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-white dark:focus-visible:ring-offset-neutral-950";

export default function Navigation15({ home = true }: { home?: boolean }) {
  const [hovered, setHovered] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const shouldReduceMotion = useReducedMotion();
  const current = hovered ?? "";
  const headerRef = useRef<HTMLElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [bar, setBar] = useState({ left: 0, width: 0 });

  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const place = () => {
      const node = linkRefs.current[current];
      if (!node) {
        setBar({ left: 0, width: 0 });
        return;
      }
      setBar({ left: node.offsetLeft, width: node.offsetWidth });
    };
    place();
    const Observer =
      row.ownerDocument.defaultView?.ResizeObserver ?? ResizeObserver;
    const observer = new Observer(place);
    observer.observe(row);
    return () => observer.disconnect();
  }, [current]);

  useEffect(() => {
    if (!open) return;
    const doc = headerRef.current?.ownerDocument ?? document;
    const win = doc.defaultView ?? window;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const previousOverflow = doc.body.style.getPropertyValue("overflow");
    doc.body.style.setProperty("overflow", "hidden");
    win.addEventListener("keydown", onKey);
    return () => {
      doc.body.style.setProperty("overflow", previousOverflow);
      win.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    const win = headerRef.current?.ownerDocument.defaultView ?? window;
    const query = win.matchMedia("(min-width: 1024px)");
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) setOpen(false);
    };
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  const drawerStagger: Variants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: 0.06,
        delayChildren: shouldReduceMotion ? 0 : 0.2,
      },
    },
  };

  const drawerItem: Variants = {
    hidden: { opacity: 0, x: shouldReduceMotion ? 0 : 20 },
    visible: { opacity: 1, x: 0, transition: { duration: 0.45, ease: EASE } },
  };

  return (
    <header ref={headerRef} className="mast">
      <div className="w-full">
        <motion.nav initial={false} className="wrap" aria-label="Primary">
          <div className="mastline">
            <a href="/" className="brand">
              <img src="/crest.png" alt="" />
              <span>
                Bishop Heber College<small>Autonomous · Tiruchirappalli</small>
              </span>
            </a>
            <div
              ref={rowRef}
              className="relative hidden items-center gap-8 lg:flex"
              onMouseLeave={() => setHovered(null)}
            >
              {links.map((link) => (
                <a
                  key={link}
                  ref={(node) => {
                    linkRefs.current[link] = node;
                  }}
                  href={"/#" + link.toLowerCase()}
                  onMouseEnter={() => setHovered(link)}
                  onFocus={() => setHovered(link)}
                  onBlur={() => setHovered(null)}

                  className={`relative rounded-sm py-2 text-sm font-medium transition-colors duration-200 ${focusRing} ${
                    current === link
                      ? "text-neutral-950 dark:text-white"
                      : "text-neutral-500 dark:text-neutral-400"
                  }`}
                >
                  {link}
                </a>
              ))}
              <motion.span
                aria-hidden="true"
                initial={false}
                animate={{
                  x: bar.left,
                  width: bar.width,
                  opacity: bar.width ? 1 : 0,
                }}
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : { type: "spring", bounce: 0, duration: 0.35 }
                }
                className="pointer-events-none absolute bottom-0 left-0 h-px bg-neutral-950 dark:bg-white"
              />
            </div>

            <a className="btn compact" href={home ? "/register" : "/"}>
              {home ? "Register now" : "Festival home"}{" "}
              <ArrowUpRight size={17} />
            </a>
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-expanded={open}
              aria-controls="nav15-drawer"
              aria-label="Open menu"
              className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-neutral-200 text-neutral-950 transition-colors duration-200 hover:bg-neutral-50 dark:border-neutral-800 dark:text-white dark:hover:bg-neutral-900 lg:hidden ${focusRing}`}
            >
              <Menu className="h-5 w-5" strokeWidth={1.75} />
            </button>
          </div>
        </motion.nav>

        <AnimatePresence>
          {open && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25, ease: EASE }}
                className="fixed inset-0 z-40 bg-neutral-950/40 backdrop-blur-[2px] lg:hidden"
                onClick={() => setOpen(false)}
                aria-hidden="true"
              />
              <motion.aside
                id="nav15-drawer"
                role="dialog"
                aria-modal="true"
                aria-label="Menu"
                initial={shouldReduceMotion ? { opacity: 0 } : { x: "100%" }}
                animate={shouldReduceMotion ? { opacity: 1 } : { x: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { x: "100%" }}
                transition={{
                  duration: shouldReduceMotion ? 0.2 : 0.5,
                  ease: EASE,
                }}
                className="fixed inset-0 z-50 flex w-full flex-col overflow-y-auto bg-white px-6 pb-8 pt-5 dark:bg-neutral-950 lg:hidden"
              >
                <div className="-mx-6 flex items-center justify-between border-b border-neutral-200 px-6 pb-5 dark:border-neutral-800">
                  <span className="flex items-center gap-2.5 text-lg font-semibold tracking-tight text-neutral-950 dark:text-white">
                    AnalytixFest 2K27
                  </span>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close menu"
                    className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-neutral-200 text-neutral-950 transition-colors duration-200 hover:bg-neutral-50 dark:border-neutral-800 dark:text-white dark:hover:bg-neutral-900 ${focusRing}`}
                  >
                    <X className="h-5 w-5" strokeWidth={1.75} />
                  </button>
                </div>

                <motion.nav
                  initial="hidden"
                  animate="visible"
                  variants={drawerStagger}
                  className="-mx-6 mt-2 flex flex-col"
                  aria-label="Menu links"
                >
                  {links.map((link) => (
                    <motion.a
                      key={link}
                      href={"/#" + link.toLowerCase()}
                      variants={drawerItem}
                      onClick={() => setOpen(false)}
                      className="group flex items-center justify-between border-b border-neutral-200 px-6 py-4 focus-visible:bg-neutral-50 focus-visible:outline-none dark:border-neutral-800 dark:focus-visible:bg-neutral-900"
                    >
                      <span className="text-2xl font-medium tracking-tight text-neutral-950 transition-colors duration-200 group-hover:text-neutral-500 dark:text-white dark:group-hover:text-neutral-400">
                        {link}
                      </span>
                      <ArrowUpRight
                        className="h-5 w-5 text-neutral-400 transition-colors duration-200 group-hover:text-neutral-950 dark:text-neutral-500 dark:group-hover:text-white"
                        strokeWidth={1.75}
                      />
                    </motion.a>
                  ))}
                </motion.nav>

                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{
                    duration: 0.5,
                    delay: shouldReduceMotion ? 0.1 : 0.5,
                    ease: EASE,
                  }}
                  className="mt-auto pt-10"
                >
                  <a href={home ? "/register" : "/"} className="btn">
                    {home ? "Register now" : "Festival home"} <ArrowUpRight />
                  </a>
                </motion.div>
              </motion.aside>
            </>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
