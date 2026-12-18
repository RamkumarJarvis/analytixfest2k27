import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { shapePath } from "./shape";

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

// A click overrides the theme for this visit, until the device switches again.
const systemTheme = matchMedia("(prefers-color-scheme: dark)");
function applyTheme(dark: boolean) {
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document
    .querySelector(".theme-key")
    ?.setAttribute("aria-pressed", String(!dark));
  document.dispatchEvent(new Event("festival-theme"));
}
systemTheme.addEventListener("change", (e) => applyTheme(e.matches));
let dispose: (() => void) | undefined;
export function installMotion() {
  dispose?.();
  const media = gsap.matchMedia();
  const hero = document.querySelector<HTMLElement>(".hero-photo");
  const root = document.documentElement;
  const key = document.querySelector<HTMLButtonElement>(".theme-key")!;
  const dark = () => root.dataset.theme !== "light";
  key.hidden = false;
  key.setAttribute("aria-pressed", String(!dark()));
  key.onclick = async () => {
    if (root.hasAttribute("data-switching")) return;
    const change = () => applyTheme(!dark());
    if (
      !document.startViewTransition ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return change();
    root.dataset.switching = dark() ? "day" : "night";
    try {
      await document.startViewTransition(change).finished;
    } finally {
      delete root.dataset.switching;
    }
  };
  media.add("(prefers-reduced-motion: no-preference)", () => {
    // A short footer cannot scroll all the way to a normal heading's endpoint.
    gsap.fromTo(
      ".footer-mark",
      { filter: "blur(6px)", opacity: 0.38, y: 16 },
      {
        filter: "blur(0px)",
        opacity: 1,
        y: 0,
        ease: "power1.out",
        scrollTrigger: {
          trigger: ".footer-mark",
          start: "top bottom",
          end: "clamp(top 74%)",
          scrub: true,
        },
      },
    );
  });
  if (!hero) {
    const activeSections: ScrollTrigger[] = [];
    if (document.querySelector(".folio")) {
      const links =
        document.querySelectorAll<HTMLAnchorElement>(".folio-index a");
      links.forEach((link) => {
        activeSections.push(
          ScrollTrigger.create({
            trigger: link.hash,
            start: "top 32%",
            end: "bottom 32%",
            onToggle: ({ isActive }) => {
              if (isActive) link.setAttribute("aria-current", "location");
              else link.removeAttribute("aria-current");
            },
          }),
        );
      });
      media.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.to(".folio-cover img", {
          scale: 1.07,
          yPercent: 3,
          ease: "none",
          scrollTrigger: {
            trigger: ".folio-cover",
            start: "top 15%",
            end: "bottom top",
            scrub: true,
          },
        });
        document.querySelectorAll(".rule h3, .folio-next").forEach((el) => {
          gsap.from(el, {
            y: 14,
            opacity: 0.4,
            filter: "blur(5px)",
            duration: 0.65,
            ease: "power3.out",
            clearProps: "filter,opacity,transform",
            scrollTrigger: { trigger: el, start: "top 94%", once: true },
          });
        });
      });
    }
    // Expanding draft notes and changing wizard steps both move the footer.
    const resize = new ResizeObserver(() => ScrollTrigger.refresh());
    resize.observe(document.getElementById("main")!);
    dispose = () => {
      resize.disconnect();
      activeSections.forEach((section) => section.kill());
      media.revert();
    };
    document.addEventListener("astro:before-swap", dispose, { once: true });
    return;
  }
  const prints = new ResizeObserver((entries) => {
    for (const {
      target,
      contentRect: { width, height },
    } of entries) {
      const path = shapePath(width, height, 24, {
        corner: "tr",
        width: 124,
        height: 52,
        radius: 24,
        inner: 26,
      });
      (target as HTMLElement).style.clipPath = 'path("' + path + '")';
    }
  });
  document
    .querySelectorAll(".competition .print")
    .forEach((el) => prints.observe(el));
  media.add("(prefers-reduced-motion: no-preference)", () => {
    // Preserve native touch, keyboard, fragment navigation and form scrolling.
    if (!hero) return;
    const lenis = new Lenis({ autoRaf: false, lerp: 0.11, syncTouch: false });
    const tick = () => lenis.raf(performance.now());
    gsap.ticker.add(tick);
    lenis.on("scroll", ScrollTrigger.update);
    const ac = new AbortController();
    const { signal } = ac;
    // Keep native finger tracking. Only explicit in-page links initiate a glide.
    document.addEventListener(
      "click",
      (event) => {
        if (
          event.defaultPrevented ||
          event.button ||
          event.ctrlKey ||
          event.metaKey ||
          event.altKey ||
          event.shiftKey ||
          !(event.target instanceof Element)
        )
          return;
        const link = event.target.closest<HTMLAnchorElement>("a[href]");
        if (
          !link?.hash ||
          link.target ||
          link.origin !== location.origin ||
          link.pathname !== location.pathname ||
          link.search !== location.search
        )
          return;
        const target = document.getElementById(link.hash.slice(1));
        if (!target) return;
        event.preventDefault();
        if (location.hash !== link.hash)
          history.pushState(history.state, "", link.hash);
        target.focus({ preventScroll: true });
        // A native scroll or focus change can happen between Lenis frames.
        const margin =
          parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
        const destination =
          target.getBoundingClientRect().top + window.scrollY - margin;
        lenis.scrollTo(destination, {
          duration: 0.5,
          easing: (t) => 1 - Math.pow(1 - t, 3),
        });
      },
      { capture: true, signal },
    );
    const refresh = () => ScrollTrigger.refresh(true);
    document.addEventListener("toggle", refresh, { capture: true, signal });
    document.fonts.ready.then(() => {
      if (!signal.aborted) refresh();
    });
    // Scrub the photo and the two lines of the deck in opposite directions.
    gsap.to(hero, {
      yPercent: 7,
      scale: 1.055,
      ease: "none",
      scrollTrigger: {
        trigger: ".hero",
        start: "top top",
        end: "bottom top",
        scrub: true,
      },
    });
    gsap.to(hero, {
      filter: "blur(12px)",
      ease: "power1.in",
      scrollTrigger: {
        trigger: ".hero",
        start: "top -8%",
        end: "bottom 18%",
        scrub: true,
      },
    });
    gsap.to(".intro", {
      filter: "blur(8px)",
      opacity: 0,
      y: -38,
      ease: "power2.in",
      scrollTrigger: {
        trigger: ".hero",
        start: "top -15%",
        end: "bottom 30%",
        scrub: true,
      },
    });
    gsap.from(".closing-photo", {
      scale: 1.14,
      filter: "blur(12px)",
      ease: "power2.out",
      scrollTrigger: {
        trigger: ".closing",
        start: "top bottom",
        end: "top 33%",
        scrub: true,
      },
    });
    gsap.to(".signature", {
      filter: "blur(9px)",
      yPercent: 24,
      opacity: 0.1,
      ease: "none",
      scrollTrigger: {
        trigger: ".hero",
        start: "top top",
        end: "bottom 42%",
        scrub: true,
      },
    });
    gsap.fromTo(
      "#studio",
      { "--drift": "-5%", "--spin": "-10deg" },
      {
        "--drift": "4%",
        "--spin": "-3deg",
        ease: "none",
        scrollTrigger: {
          trigger: "#studio",
          start: "top bottom",
          end: "bottom top",
          scrub: true,
        },
      },
    );
    // Animate the server-rendered React Bits segments together. One observer
    // handles every section, including the inline photos in the statement.
    const active = new Set<Animation>();
    const reveals = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting || entry.intersectionRatio < 0.12) continue;
          const el = entry.target;
          reveals.unobserve(el);
          if (el.matches(":focus-within") || entry.boundingClientRect.top < 0)
            continue;
          const pieces = el.querySelectorAll(
            ".staggered-text > span, .about h2 img",
          );
          const targets = pieces.length ? pieces : [el];
          const heading = el.matches("h2,h3,h4");
          const delay = heading ? 35 : Math.min(22, 350 / targets.length);
          targets.forEach((piece, index) => {
            const effect = piece.animate(
              [
                {
                  opacity: 0,
                  filter: heading ? "blur(10px)" : "blur(6px)",
                  translate: heading ? "0 .35em" : "0 10px",
                },
                { opacity: 1, filter: "blur(0px)", translate: "0 0" },
              ],
              {
                duration: heading ? 860 : 620,
                delay: index * delay,
                easing: "cubic-bezier(.22,1,.36,1)",
                fill: "backwards",
              },
            );
            active.add(effect);
            effect.onfinish = effect.oncancel = () => active.delete(effect);
          });
        }
      },
      { threshold: 0.12 },
    );
    const blocks = document.querySelectorAll(
      [
        ".about h2",
        ".about > p",
        ".info > *",
        ".guide-head h2",
        ".guide-head nav",
        ".guide-choice > p",
        ".guide-choice summary",
        ".event-group h3",
        ".listing h4",
        ".listing p.staggered-text",
        ".listing > a:not(.print)",
        ".logistics",
        ".competition summary",
        ".guide-note",
        ".event-stage",
        ".event-selector",
        ".event-copy",
        ".schedule > div > :is(p,h2,a)",
        ".schedule li time",
        ".schedule li h3",
        ".schedule li div > span.staggered-text",
        ".invitation > *",
        ".credit",
        ".footer-content > div",
        "#contact .border-t > .wrap",
      ].join(","),
    );
    blocks.forEach((el) => reveals.observe(el));
    document.addEventListener(
      "focusin",
      ({ target }) => {
        if (!(target instanceof Element)) return;
        for (const animation of active) {
          const element = (animation.effect as KeyframeEffect).target;
          if (element?.contains(target) || target.contains(element))
            animation.finish();
        }
      },
      { signal },
    );
    return () => {
      reveals.disconnect();
      active.forEach((effect) => effect.cancel());
      ac.abort();
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  });
  media.add(
    "(prefers-reduced-motion: no-preference) and (max-width: 760px)",
    () => {
      // Small, clipped image movements leave text, hit areas and document flow fixed.
      gsap.to(".hero-photo img", {
        scale: 1.065,
        yPercent: -3,
        ease: "none",
        scrollTrigger: {
          trigger: ".hero",
          start: "top top",
          end: "bottom top",
          scrub: 0.2,
        },
      });
      for (const photo of document.querySelectorAll(".competition .print")) {
        gsap.fromTo(
          photo.querySelector("img"),
          { scale: 1.11, yPercent: -4 },
          {
            scale: 1.11,
            yPercent: 4,
            ease: "none",
            scrollTrigger: {
              trigger: photo,
              start: "top bottom",
              end: "bottom top",
              scrub: 0.18,
            },
          },
        );
      }
    },
  );
  media.add("(prefers-reduced-motion: no-preference)", () => {
    if (!hero) return;
    const cleanups = Array.from(
      document.querySelectorAll<HTMLElement>(".hero-photo,.closing-photo"),
      (field) => {
        const canvas = document.createElement("canvas");
        canvas.setAttribute("aria-hidden", "true");
        let closed = false;
        let release = () => {};
        const initialise = async () => {
          const { createFocusRenderer } = await import("./focus-renderer");
          if (closed) return;
          field.appendChild(canvas);
          const fit = (): import("./focus-renderer").FocusFit => {
            if (field.offsetWidth <= 760)
              return { focus: [0.574, 0.5], zoom: 1 };
            return field === hero
              ? { focus: [0.5, 0.5], zoom: 1 }
              : { focus: [0.44, 0.47], zoom: 1.15 };
          };
          const renderer = createFocusRenderer(canvas, {
            sources: {
              light: "/gate-day.webp",
              dark: "/gate-dusk.webp",
              mask: "/gate-glow.svg",
            },
            dark: dark(),
            fit: fit(),
            reducedMotion: false,
            intro: field === hero,
          });
          if (!renderer) {
            canvas.remove();
            return;
          }
          const update = () => renderer.setDark(dark());
          document.addEventListener("festival-theme", update);
          // Measure in layout coordinates so scroll scaling never shifts the fade.
          const word = document.querySelector<HTMLElement>(".signature");
          const measureFade = () => {
            renderer.setFit(fit());
            if (field !== hero || !word) return;
            const top = word.offsetTop - field.offsetTop;
            const visible = Math.min(
              field.offsetHeight - top,
              word.offsetHeight,
            );
            renderer.setFade(top - visible * 0.35, top + visible * 0.62);
          };
          const fadeObserver = new ResizeObserver(measureFade);
          fadeObserver.observe(field);
          if (field === hero && word) fadeObserver.observe(word);
          measureFade();
          release = () => {
            fadeObserver.disconnect();
            document.removeEventListener("festival-theme", update);
            renderer.destroy();
          };
          await renderer.ready;
          if (closed) return;
          if (field === hero) renderer.startIntro(performance.now());
          canvas.style.opacity = "1";
        };
        const observer = new IntersectionObserver(([entry]) => {
          if (entry?.isIntersecting) {
            observer.disconnect();
            initialise().catch(() => {
              release();
              release = () => {};
              canvas.remove();
            });
          }
        });
        observer.observe(field);
        return () => {
          closed = true;
          observer.disconnect();
          release();
          canvas.remove();
        };
      },
    );
    return () => cleanups.forEach((cleanup) => cleanup());
  });
  dispose = () => {
    prints.disconnect();
    media.revert();
  };
  document.addEventListener("astro:before-swap", dispose, { once: true });
}

// Only the next-event link hands its photograph to the arriving cover.
document.addEventListener("astro:before-preparation", (event) => {
  document.querySelector(".folio-cover")?.removeAttribute("data-open");
  const next = document.querySelector<HTMLAnchorElement>(".folio-next");
  next?.toggleAttribute("data-open", next.href === event.to.href);
});

document.addEventListener("astro:before-swap", (event) => {
  if (document.querySelector(".folio-next[data-open]")) {
    event.newDocument
      .querySelector(".folio-cover")
      ?.setAttribute("data-open", "");
  }
  const theme = document.documentElement.dataset.theme;
  if (theme) event.newDocument.documentElement.dataset.theme = theme;
  const toggle =
    event.newDocument.querySelector<HTMLButtonElement>(".theme-key");
  if (toggle) {
    toggle.hidden = false;
    toggle.setAttribute("aria-pressed", String(theme === "light"));
  }
});
