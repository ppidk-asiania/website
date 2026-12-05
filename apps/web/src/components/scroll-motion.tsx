"use client";

import { useEffect } from "react";
import type { gsap as Gsap } from "gsap";
import { HISTORY_GAP, HISTORY_START, clamp, historyCard } from "@/lib/history-card";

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
 * The PPI Country section is pinned from the moment it fills the screen, one screen of scroll per step: the number
 * opens as a zero so large that it fills the screen and shrinks to size; it counts up; then the PPI Country section
 * rises over it (`is-handoff` pulls it up one screen) while the title under the number travels to the title of that
 * section, which takes over at the end. Without the section (no logos) there is no hand-off step.
 */
function aboutTally(gsap: typeof Gsap) {
  const section = document.querySelector<HTMLElement>(".site-about__tally");
  const count = section?.querySelector<HTMLElement>(".site-about__count-number");
  const title = section?.querySelector<HTMLElement>(".site-about__tally-title");
  if (!section || !count || !title) return;
  const sources = gsap.utils.toArray<HTMLElement>(title.children);
  const countries = document.querySelector<HTMLElement>(".site-about__countries");
  const target = countries?.querySelector<HTMLElement>(".site-about__countries-title");
  const lines = countries
    ? gsap.utils.toArray<HTMLElement>(".site-about__countries-side > *", countries)
    : [];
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
      end: () => `+=${section.offsetHeight * (target ? 3 : 2)}`, // one screen of scroll per unit of the timeline
      pin: true,
      scrub: true, // no smoothing: the title must be exactly in place when the pin lets go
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
    .fromTo(sources, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, 0.7)
    // 1-2: the count
    .to(
      tally,
      {
        value: Number(total),
        duration: target ? 0.8 : 1,
        onUpdate: () => void (count.textContent = String(Math.round(tally.value))),
      },
      1,
    );
  if (countries && target) {
    countries.classList.add("is-handoff");
    gsap.set(lines, { autoAlpha: 0 });
    steps
      .to(count, { autoAlpha: 0, duration: 0.2 }, 1.8)
      // 2-3: each centred line goes to where its twin sits once the section is level with the top of the screen
      .to(
        sources,
        {
          x: (i) =>
            lines[i]!.getBoundingClientRect().left -
            section.getBoundingClientRect().left -
            sources[i]!.offsetLeft,
          y: (i) => lines[i]!.offsetTop - sources[i]!.offsetTop,
          duration: 1,
        },
        2,
      )
      .set(lines, { autoAlpha: 1 })
      .set(title, { autoAlpha: 0 }, "<");
  }
  return () => {
    count.textContent = total;
    countries?.classList.remove("is-handoff");
  };
}

/**
 * Kolaborasi is pinned. The title springs in as you scroll (both halves together), then its two halves part like a door and stop
 * beside the cards (Kolaborasi to the left, ASIANIA to the right). The first card grows in the gap; each next card rises from below
 * and stacks on the one before, which sinks back.
 */
function aboutKolaborasi(gsap: typeof Gsap) {
  const section = document.querySelector<HTMLElement>(".site-about__kolaborasi");
  const halves = section
    ? gsap.utils.toArray<HTMLElement>(".site-about__kolaborasi-title > span", section)
    : [];
  const cards = section ? gsap.utils.toArray<HTMLElement>(".site-about__card", section) : [];
  const [left, right] = halves;
  const [first] = cards;
  if (!section || !left || !right || !first) return;
  section.classList.add("is-stacking");
  const gap = 32;
  /** Where a half stops, as the `x` / `y` it has to reach: beside the cards; with no room there (a phone), above / below them. */
  const park = (half: HTMLElement, side: -1 | 1) => {
    const box = half.getBoundingClientRect();
    const top = section.getBoundingClientRect().top;
    const x = Number(gsap.getProperty(half, "x"));
    const y = Number(gsap.getProperty(half, "y"));
    const room = (window.innerWidth - first.offsetWidth) / 2 - gap - half.offsetWidth >= gap;
    // offset* are layout sizes: the scale of the spring and the tilt of the stack do not change where it stops
    const stack = first.offsetHeight / 2 + 56 + gap + half.offsetHeight / 2; // 56: the cards behind peek out above
    return {
      x: room
        ? window.innerWidth / 2 +
          side * (first.offsetWidth / 2 + gap + half.offsetWidth / 2) -
          (box.left + box.width / 2 - x)
        : 0,
      y: room ? 0 : section.offsetHeight / 2 + side * stack - (box.top - top + box.height / 2 - y),
    };
  };

  const timeline = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: section,
      start: "top top",
      end: `+=${(cards.length + 2) * 70}%`,
      pin: true,
      scrub: 0.5,
      anticipatePin: 1,
      invalidateOnRefresh: true,
    },
  });
  timeline
    .fromTo(
      halves,
      { autoAlpha: 0, y: 80, scale: 0.85 },
      { autoAlpha: 1, y: 0, scale: 1, duration: 1, ease: "back.out(2)" },
    )
    .to(
      left,
      { x: () => park(left, -1).x, y: () => park(left, -1).y, duration: 1, ease: "power2.inOut" },
      1.6,
    )
    .to(
      right,
      { x: () => park(right, 1).x, y: () => park(right, 1).y, duration: 1, ease: "power2.inOut" },
      1.6,
    );
  cards.forEach((card, i) => {
    if (i === 0) {
      timeline.fromTo(
        card,
        { scale: 0.5, autoAlpha: 0 },
        { scale: 1, autoAlpha: 1, duration: 1, ease: "power2.out" },
        2.2,
      );
      return;
    }
    const at = 3.5 + (i - 1) * 1.1;
    timeline.fromTo(
      card,
      { yPercent: 120, autoAlpha: 0 },
      { yPercent: 0, autoAlpha: 1, duration: 0.8, ease: "power2.out" },
      at,
    );
    cards.slice(0, i).forEach((before, j) => {
      const depth = i - j; // the further back, the smaller and the higher
      timeline.to(
        before,
        { scale: 1 - 0.06 * depth, y: -28 * depth, duration: 0.8, ease: "power2.out" },
        at,
      );
    });
  });
  return () => section.classList.remove("is-stacking");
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

/** MISI is pinned; as you scroll, only the text changes: one mission and its letter of AKSI at a time (`is-active` / `is-lit`). */
function missionLetters(gsap: typeof Gsap) {
  const section = document.querySelector<HTMLElement>(".site-about__mission");
  if (!section) return;
  const items = gsap.utils.toArray<HTMLElement>(".site-about__missions > li", section);
  const letters = gsap.utils.toArray<HTMLElement>(".site-about__aksi span", section);
  if (items.length < 2) return;

  const show = (index: number) => {
    items.forEach((item, i) => item.classList.toggle("is-active", i === index));
    letters.forEach((letter, i) => letter.classList.toggle("is-lit", i === index));
  };
  section.classList.add("is-tracking");
  show(0);
  gsap.timeline({
    scrollTrigger: {
      trigger: section,
      start: "top top",
      end: `+=${items.length * 60}%`,
      pin: true,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate: (self) =>
        show(Math.min(items.length - 1, Math.floor(self.progress * items.length))),
    },
  });
  return () => {
    section.classList.remove("is-tracking");
    items.forEach((item) => item.classList.remove("is-active"));
    letters.forEach((letter) => letter.classList.remove("is-lit"));
  };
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

const HISTORY_SPEED = 2.98; // distance the camera moves per unit of scroll

/**
 * History is a pinned fly-through, as on the reference site: the camera moves forward through the pictures, which sit evenly spaced in
 * depth, alternately left and right of the middle, always level with the middle of the screen. Each one grows (its size is 1 / distance)
 * and drifts outward with its size until it passes the screen's edge. The last picture instead glides to the middle and keeps growing
 * until it fills the screen.
 */
function aboutHistory(gsap: typeof Gsap) {
  const list = document.querySelector<HTMLElement>(".site-about__periods");
  const section = list?.closest<HTMLElement>(".site-about__history");
  const periods = list ? gsap.utils.toArray<HTMLElement>(list.children) : [];
  if (!list || !section || periods.length < 2) return;

  list.classList.add("is-stepping");
  const cards = periods.flatMap((period, i) => {
    const shot = period.querySelector<HTMLElement>(".site-about__period-shot");
    return shot ? [{ shot, side: i % 2 === 0 ? -1 : 1, i }] : [];
  });
  cards.forEach(({ shot, i }) => {
    gsap.set(shot, { xPercent: -50, yPercent: -50, zIndex: -(i + 1) }); // nearer = earlier = in front
  });
  const total = (HISTORY_START + (cards.length - 1) * HISTORY_GAP - 0.9) / HISTORY_SPEED + 0.2;

  const render = (travelled: number) => {
    const screen = window.innerWidth;
    const zoom = screen < 768 ? 1.4 : 1;
    const cover = Math.max(1, window.innerHeight / screen); // width share at which a square picture fills the screen
    cards.forEach(({ shot, side, i }) => {
      const card = historyCard(HISTORY_START + i * HISTORY_GAP - HISTORY_SPEED * travelled, zoom);
      const last = i === cards.length - 1;
      const size = last ? Math.min(card.size, cover) : card.size;
      if (last ? card.size < 0.09 : card.gone) {
        gsap.set(shot, { autoAlpha: 0, scale: 0.001 }); // out of sight: no pixels and no overflow
      } else {
        gsap.set(shot, {
          autoAlpha: card.opacity * clamp(travelled / 0.15), // nothing shows before the first scroll
          x: side * (last ? card.centre * (1 - clamp((size - 0.3) / 0.3)) : card.centre) * screen,
          scale: (size * screen) / shot.offsetWidth,
        });
      }
    });
  };

  const camera = { travelled: 0 };
  render(0);
  gsap.to(camera, {
    travelled: total,
    ease: "none",
    onUpdate: () => render(camera.travelled),
    scrollTrigger: {
      trigger: section,
      start: "top top",
      end: `+=${total * 60}%`,
      pin: true,
      scrub: 0.5,
      anticipatePin: 1,
      invalidateOnRefresh: true,
    },
  });
  return () => list.classList.remove("is-stepping");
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
    missionLetters(gsap),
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
