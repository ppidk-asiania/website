"use client";

import { useEffect } from "react";
import type { gsap as Gsap } from "gsap";

/** GSAP only runs while the visitor has not asked for reduced motion; it follows the setting live. */
function useScrollMotion(setup: (gsap: typeof Gsap) => void | (() => void)) {
  useEffect(() => {
    let cancelled = false;
    let mm: ReturnType<typeof Gsap.matchMedia> | undefined;
    void Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(
      ([{ gsap }, { ScrollTrigger }]) => {
        if (cancelled) return;
        gsap.registerPlugin(ScrollTrigger);
        ScrollTrigger.config({ ignoreMobileResize: true }); // phone address bar must not re-measure the page
        mm = gsap.matchMedia();
        mm.add("(prefers-reduced-motion: no-preference)", () => setup(gsap));
      },
    );
    return () => {
      cancelled = true;
      mm?.revert();
    };
  }, [setup]);
}

/** About hero: pinned while the title swells away and the layers part; on a mouse, each layer leans with the pointer by its data-depth. */
function aboutHero(gsap: typeof Gsap) {
  const hero = document.querySelector<HTMLElement>(".site-about__hero");
  if (!hero) return;
  const q = gsap.utils.selector(hero);
  gsap
    .timeline({
      defaults: { ease: "none" },
      scrollTrigger: { trigger: hero, start: "top top", end: "+=80%", pin: true, scrub: 0.4 },
    })
    .to(q(".site-about__title"), { scale: 1.5, opacity: 0, filter: "blur(12px)" }, 0)
    .to(q(".site-about__hero-word"), { xPercent: -30 }, 0)
    .to(q(".site-about__hero-glow"), { scale: 1.8, opacity: 0.3 }, 0)
    .to(q(".site-about__cue"), { opacity: 0, duration: 0.2 }, 0);

  if (!window.matchMedia("(pointer: fine)").matches) return;
  const layers = q("[data-depth]").map((el) => ({
    depth: Number((el as HTMLElement).dataset["depth"]),
    x: gsap.quickTo(el, "x", { duration: 0.9, ease: "power3" }),
    y: gsap.quickTo(el, "y", { duration: 0.9, ease: "power3" }),
  }));
  const lean = (event: PointerEvent) => {
    const nx = event.clientX / window.innerWidth - 0.5;
    const ny = event.clientY / window.innerHeight - 0.5;
    layers.forEach((layer) => {
      layer.x(nx * layer.depth);
      layer.y(ny * layer.depth);
    });
  };
  hero.addEventListener("pointermove", lean);
  return () => hero.removeEventListener("pointermove", lean);
}

/** Headings rise in once. */
function aboutReveal(gsap: typeof Gsap) {
  gsap.utils.toArray<HTMLElement>(".site-about__reveal").forEach((el) => {
    gsap.from(el, {
      y: 60,
      opacity: 0,
      duration: 1,
      ease: "power3.out",
      scrollTrigger: { trigger: el, start: "top 85%" },
    });
  });
}

/**
 * The PPI Country count is pinned from the moment it fills the screen, one screen of scroll per step: the number
 * opens as a zero so large that it fills the screen and shrinks to size; it counts up; then the full count holds.
 * All the while the two logo wheels turn one full turn clockwise, from their first logo at the middle of the screen:
 * the logos go down on the left and up on the right (CSS keeps each logo upright).
 */
function aboutTally(gsap: typeof Gsap) {
  const section = document.querySelector<HTMLElement>(".site-about__tally");
  const count = section?.querySelector<HTMLElement>(".site-about__count-number");
  const title = section?.querySelector<HTMLElement>(".site-about__tally-title");
  if (!section || !count || !title) return;
  const wheels = gsap.utils.toArray<HTMLElement>(".site-about__wheel", section);
  const total = count.textContent ?? "";
  const tally = { value: 0 };
  const number = section.querySelector<HTMLElement>(".site-about__count");
  const middle = () => `50% ${section.offsetHeight / 2 - (number?.offsetTop ?? 0)}px`;
  count.textContent = "0";
  const steps = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: section,
      start: "top top",
      end: () => `+=${section.offsetHeight * 3}`, // one screen of scroll per unit of the timeline
      pin: true,
      scrub: 0.5,
      anticipatePin: 1,
      invalidateOnRefresh: true,
    },
  });
  steps
    // 0-1: hidden until the section fills the screen (no cut edge slides in), then the zero shrinks to size around the middle of the screen
    .fromTo(
      ".site-about__count",
      { scale: 14, transformOrigin: middle },
      { scale: 1, transformOrigin: middle, duration: 1, ease: "power3.out" },
      0,
    )
    .fromTo(".site-about__count", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.15 }, 0)
    .fromTo(title, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, 0.7)
    .fromTo(wheels, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4 }, 0.6)
    .fromTo(
      wheels,
      { "--spin": "0deg" },
      { "--spin": "360deg", duration: 2.4 }, // clockwise: the left wheel's logos go down, the right one's up
      0.6, // from when they appear, so they are seen starting at the middle
    )
    // 1-2: the count
    .to(
      tally,
      {
        value: Number(total),
        duration: 1,
        onUpdate: () => void (count.textContent = String(Math.round(tally.value))),
      },
      1,
    );
  return () => {
    count.textContent = total;
  };
}

/**
 * Kolaborasi is pinned while its row (the title, then the cards) slides sideways, right to left, one pixel per pixel of scroll. The
 * scrub smooths the scroll into a glide, and each card grows to full size and light as it comes fully onto the screen.
 */
function aboutKolaborasi(gsap: typeof Gsap) {
  const section = document.querySelector<HTMLElement>(".site-about__kolaborasi");
  const track = section?.querySelector<HTMLElement>(".site-about__kolaborasi-track");
  const cards = section ? gsap.utils.toArray<HTMLElement>(".site-about__card", section) : [];
  if (!section || !track || cards.length === 0) return;
  section.classList.add("is-sliding");
  const distance = () => track.scrollWidth - section.clientWidth;
  const slide = gsap.to(track, {
    x: () => -distance(),
    ease: "none", // a containerAnimation must be linear
    scrollTrigger: {
      trigger: section,
      start: "top top",
      end: () => `+=${distance()}`,
      pin: true,
      scrub: 1,
      anticipatePin: 1,
      invalidateOnRefresh: true,
    },
  });
  cards.forEach((card) => {
    gsap.fromTo(
      card,
      { scale: 0.85, opacity: 0.3 },
      {
        scale: 1,
        opacity: 1,
        ease: "none",
        // the same scrub as the row, so the card grows in step with its glide
        scrollTrigger: {
          trigger: card,
          containerAnimation: slide,
          start: "left right",
          end: "right right",
          scrub: 1,
        },
      },
    );
  });
  return () => section.classList.remove("is-sliding");
}

/** A mission row slides in from the right, a beat after its top reaches 60% down the screen, and back out when scrolled back above that line. */
function missionRows(gsap: typeof Gsap) {
  gsap.utils.toArray<HTMLElement>(".site-about__missions > li").forEach((row, i) => {
    const wave = row.querySelector("feDisplacementMap");
    // the filter is on only while the row moves, so the settled text stays sharp
    gsap
      .timeline({
        defaults: { duration: 0.5, delay: 0.1, ease: "power3.out" },
        scrollTrigger: { trigger: row, start: "top 60%", toggleActions: "play none none reverse" },
      })
      .set(row, { filter: `url(#mission-wave-${i})` }, 0)
      .from(row, { x: 120, opacity: 0 }, 0)
      .from(wave, { attr: { scale: 80 } }, 0)
      .set(row, { filter: "none" });
  });
}

/** The profile and VISI are each pinned while their words light up one by one. */
function lightWords(gsap: typeof Gsap, selector: string) {
  const section = document.querySelector<HTMLElement>(selector);
  const words = section ? gsap.utils.toArray<HTMLElement>(".site-about__vision-word", section) : [];
  if (!section || words.length === 0) return;
  gsap.fromTo(
    words,
    { opacity: 0.15 },
    {
      opacity: 1,
      stagger: 1,
      ease: "none",
      scrollTrigger: { trigger: section, start: "top top", end: "+=150%", pin: true, scrub: 0.3 },
    },
  );
}

/**
 * Struktur: where the whole chart fits the screen (80rem wide and up) it is pinned and drawn as you scroll. The camera starts close on the top of the structure and
 * pulls back while the lines grow level by level, each unit lighting up as its line reaches it; the directorates fan out from the middle
 * last. Smaller screens just let each unit slide in as it comes into view.
 */
function aboutOrg(gsap: typeof Gsap) {
  const section = document.querySelector<HTMLElement>(".site-about__org");
  const stage = section?.querySelector<HTMLElement>(".site-about__org-stage");
  if (!section || !stage) return;
  const nodes = gsap.utils.toArray<HTMLElement>(".site-about__node", stage);
  const fits =
    window.matchMedia("(min-width: 80rem)").matches && section.offsetHeight <= window.innerHeight;
  if (!fits) {
    nodes.forEach((node) => {
      gsap.from(node, {
        x: -24,
        opacity: 0,
        duration: 0.6,
        ease: "power3.out",
        scrollTrigger: { trigger: node, start: "top 90%" },
      });
    });
    return;
  }
  const steps = nodes.map((node) => Number(node.dataset["step"]));
  const last = Math.max(...steps);
  const middle = stage.offsetWidth / 2;
  const timeline = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: { trigger: section, start: "top top", end: "+=300%", pin: true, scrub: 0.5 },
  });
  timeline.fromTo(
    stage,
    { scale: 1.6, transformOrigin: "50% 0%" },
    { scale: 1, duration: last + 0.8 },
    0,
  );
  nodes.forEach((node, i) => {
    const at = steps[i] ?? 0;
    const line = stage.querySelector(`.site-about__org-line[data-id="${node.dataset["id"]}"]`);
    const fan = at === last ? (middle - (node.offsetLeft + node.offsetWidth / 2)) * 0.6 : 0;
    if (line)
      timeline.fromTo(line, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.6 }, at);
    timeline.fromTo(
      node,
      { opacity: 0, scale: 0.7, x: fan },
      { opacity: 1, scale: 1, x: 0, duration: 0.4 },
      line ? at + 0.4 : at, // a unit appears as its line reaches it
    );
  });
  timeline.fromTo(
    ".site-about__org-detail",
    { opacity: 0 },
    { opacity: 1, duration: 0.4 },
    last + 0.4,
  );
  timeline.set({}, {}, last + 1.4); // the finished chart holds before the section is released
}

const TUNNEL_SPAN = 0.55; // share of the scroll one picture needs to fly from far to near; the pictures start staggered over the rest

/**
 * History is a pinned perspective tunnel: the pictures hang in real 3D around the middle of the screen (spread by the golden angle, each
 * a little tilted) and the scroll flies the camera through them, one after another, from far away to past the screen. The pointer pans
 * the camera a little. The year is the title of its picture.
 */
function aboutHistory(gsap: typeof Gsap) {
  const list = document.querySelector<HTMLElement>(".site-about__periods");
  const section = list?.closest<HTMLElement>(".site-about__history");
  const periods = list ? gsap.utils.toArray<HTMLElement>(list.children) : [];
  if (!list || !section || periods.length < 2) return;

  list.classList.add("is-stepping");
  const cards = periods.flatMap((period, i) => {
    const shot = period.querySelector<HTMLElement>(".site-about__period-shot");
    const angle = i * 137.5 * (Math.PI / 180);
    return shot
      ? [
          {
            shot,
            cos: Math.cos(angle),
            sin: Math.sin(angle),
            radiusX: 0.28 + (i % 3) * 0.08,
            radiusY: 0.26 + (i % 2) * 0.09,
            tilt: (i % 2 === 0 ? 1 : -1) * (3 + (i % 5) * 2),
            start: (i / periods.length) * (1 - TUNNEL_SPAN),
          },
        ]
      : [];
  });
  gsap.set(
    cards.map(({ shot }) => shot),
    { xPercent: -50, yPercent: -50 },
  );

  const title = section.querySelector<HTMLElement>(".site-about__eyebrow");
  const camera = { progress: 0 };
  const pointer = { x: 0, y: 0 }; // -1…1 across the screen
  const render = () => {
    const { innerWidth: width, innerHeight: height } = window;
    const phone = width < 768;
    gsap.set(list, { perspective: phone ? 900 : 1200 });
    const p = camera.progress;
    gsap.set(title, {
      // small and dim at the start, full in the middle, large and gone at the end
      scale: p < 0.5 ? 0.7 + 0.6 * p : 1 + 0.7 * (p - 0.5),
      autoAlpha: p < 0.12 ? 0.25 + 6.25 * p : p < 0.85 ? 1 : (1 - p) / 0.15,
    });
    cards.forEach(({ shot, cos, sin, radiusX, radiusY, tilt, start }) => {
      const near = gsap.utils.clamp(0, 1, (camera.progress - start) / TUNNEL_SPAN);
      const pan = phone ? 20 : 45;
      gsap.set(shot, {
        width: gsap.utils.clamp(phone ? 180 : 260, phone ? 260 : 380, width * (phone ? 0.5 : 0.24)),
        x: cos * width * radiusX - pointer.x * pan,
        y: sin * height * radiusY - pointer.y * pan,
        z: gsap.utils.mapRange(0, 1, phone ? -1200 : -1700, phone ? 350 : 500, near),
        rotation: tilt,
        // fades in over the first 18 %, out over the last 16 %
        autoAlpha: Math.min(1, near / 0.18, Math.max(0, (0.98 - near) / 0.16)),
      });
    });
  };

  const onMove = (event: PointerEvent) =>
    gsap.to(pointer, {
      x: (event.clientX / window.innerWidth - 0.5) * 2,
      y: (event.clientY / window.innerHeight - 0.5) * 2,
      duration: 1,
      ease: "power3.out",
      overwrite: true,
      onUpdate: render,
    });
  window.addEventListener("pointermove", onMove, { passive: true });

  render();
  gsap.to(camera, {
    progress: 1,
    ease: "none",
    onUpdate: render,
    scrollTrigger: {
      trigger: section,
      start: "top top",
      end: `+=${periods.length * 80}%`,
      pin: true,
      scrub: 0.5,
      anticipatePin: 1,
      invalidateOnRefresh: true,
    },
  });
  return () => {
    window.removeEventListener("pointermove", onMove);
    gsap.killTweensOf(pointer);
    list.classList.remove("is-stepping");
  };
}

/** The About hero on another page: the pinned title and the pointer parallax, nothing else. */
export function PageHeroMotion() {
  useScrollMotion(aboutHero);
  return null;
}

/** About in page order, so every pin is measured after the pins above it. */
function aboutStory(gsap: typeof Gsap) {
  const cleanups = [
    aboutHero(gsap),
    aboutReveal(gsap),
    lightWords(gsap, ".site-about__profil"),
    aboutTally(gsap),
    aboutKolaborasi(gsap),
    lightWords(gsap, ".site-about__vision"),
    missionRows(gsap),
    aboutOrg(gsap),
    aboutHistory(gsap),
    documentScroll(gsap),
  ];
  return () => cleanups.forEach((cleanup) => typeof cleanup === "function" && cleanup());
}

export function AboutStory() {
  useScrollMotion(aboutStory);
  return null;
}

/** The home events row in layers at different speeds: the heading drifts up, the cards faster, each photo slides inside its card. */
function eventsParallax(gsap: typeof Gsap) {
  const section = document.querySelector<HTMLElement>(".home-events");
  if (!section) return;
  const scrub = (trigger: Element) => ({
    trigger,
    start: "top bottom",
    end: "bottom top",
    scrub: 0.4,
  });
  const head = section.querySelector(".card-rail__head");
  const track = section.querySelector(".card-rail__track");
  if (head) gsap.to(head, { y: -90, ease: "none", scrollTrigger: scrub(section) });
  if (track) gsap.fromTo(track, { y: 80 }, { y: -60, ease: "none", scrollTrigger: scrub(section) });
  gsap.utils.toArray<HTMLElement>(".event-wide__image", section).forEach((image, i) => {
    const slide = i % 2 === 0 ? 5 : 9; // neighbours slide at different speeds
    const card = image.closest(".event-wide") ?? section;
    gsap.fromTo(
      image,
      { "--par": `${-slide}%` },
      { "--par": `${slide}%`, ease: "none", scrollTrigger: scrub(card) },
    );
  });
}

export function EventsParallax() {
  useScrollMotion(eventsParallax);
  return null;
}

/** The ad document starts tilted back and a little oversized, and keeps settling until its top bar is 90% of the way up the screen. */
function documentScroll(gsap: typeof Gsap) {
  const section = document.querySelector<HTMLElement>(".site-about__ad");
  const doc = section?.querySelector<HTMLElement>(".site-about__doc");
  if (!section || !doc) return;
  // offsetTop ignores the tilt, so the end does not move while the document rotates
  const scrub = {
    trigger: section,
    start: "top bottom",
    end: () => `top+=${doc.offsetTop} 10%`,
    scrub: 0.4,
    invalidateOnRefresh: true,
  };
  const phone = window.matchMedia("(max-width: 48rem)").matches;
  gsap.fromTo(
    doc,
    { rotationX: 30, scale: phone ? 0.7 : 1.05 },
    { rotationX: 0, scale: phone ? 0.9 : 1, ease: "none", scrollTrigger: scrub },
  );
}
