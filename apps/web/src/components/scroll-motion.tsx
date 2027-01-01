"use client";

import { useLayoutEffect } from "react";
import { gsap as Gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

/**
 * GSAP runs on every device (user: "The scrolling animation should always work whatever the devices are"). Where the
 * visitor asked for reduced motion it runs calmer (`calm`): no blur, no big zooms, no fly-through (user's choice). It
 * follows the setting live.
 * On phones (up to 48rem, `phone`) everything still moves, but without blur filters or the mission ripple: a filter is
 * redrawn on every scroll frame, more than a phone's GPU keeps up with.
 * GSAP comes in the page's own bundle and is set up before the first paint (layout effect), so the effects are ready
 * before anything shows (user: "Make sure the scroll effect is loaded first"); `data-motion="ready"` on <html> then
 * shows the About chapters that globals.css holds back until now.
 */
function useScrollMotion(
  setup: (gsap: typeof Gsap, calm: boolean, phone: boolean) => void | (() => void),
) {
  useLayoutEffect(() => {
    Gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true }); // phone address bar must not re-measure the page
    const mm = Gsap.matchMedia();
    mm.add(
      { any: "all", calm: "(prefers-reduced-motion: reduce)", phone: "(max-width: 48rem)" },
      ({ conditions }) =>
        setup(Gsap, Boolean(conditions?.["calm"]), Boolean(conditions?.["phone"])),
    );
    document.documentElement.dataset["motion"] = "ready";
    return () => mm.revert();
  }, [setup]);
}

/** About hero: pinned (unless `pin` is off) while the title swells away (calm: fades) and the layers part; on a mouse, each layer leans with the pointer by its data-depth. */
function aboutHero(gsap: typeof Gsap, calm = false, phone = false, pin = true) {
  const hero = document.querySelector<HTMLElement>(".site-about__hero");
  if (!hero) return;
  const q = gsap.utils.selector(hero);
  gsap
    .timeline({
      defaults: { ease: "none" },
      scrollTrigger: {
        trigger: hero,
        start: "top top",
        end: pin ? "+=80%" : "bottom top",
        pin,
        scrub: 0.4,
      },
    })
    .to(
      q(".site-about__title"),
      calm
        ? { opacity: 0 }
        : { scale: 1.5, opacity: 0, ...(phone ? {} : { filter: "blur(12px)" }) },
      0,
    )
    .to(q(".site-about__hero-word"), { xPercent: -30 }, 0)
    .to(q(".site-about__hero-glow"), calm ? { opacity: 0.3 } : { scale: 1.8, opacity: 0.3 }, 0)
    .to(q(".site-about__cue"), { opacity: 0, duration: 0.2 }, 0);

  if (calm || !window.matchMedia("(pointer: fine)").matches) return;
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

type Point = [number, number];

/** A sampled path: its points and the distance along it at each one. */
type Path = { points: Point[]; lengths: number[] };

const STEPS = 48; // points per part of a logo path (way in, way out; the loop has twice as many)

function sampled(points: Point[]): Path {
  const lengths = [0];
  for (let i = 1; i < points.length; i++)
    lengths.push(
      lengths[i - 1]! +
        Math.hypot(points[i]![0] - points[i - 1]![0], points[i]![1] - points[i - 1]![1]),
    );
  return { points, lengths };
}

function bezier(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const u = 1 - t;
  const at = (k: 0 | 1) =>
    u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k];
  return [at(0), at(1)];
}

/** The point `at` px along a path, held at its ends. */
function pointAt({ points, lengths }: Path, at: number): Point {
  let i = 1;
  while (i < lengths.length - 1 && lengths[i]! < at) i++;
  const t = Math.min(1, Math.max(0, (at - lengths[i - 1]!) / (lengths[i]! - lengths[i - 1]! || 1)));
  const [a, b] = [points[i - 1]!, points[i]!];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/**
 * A logo path in the tally. Left (`s` = 1): from `start` (just off the top-left corner) a curve comes down to the left
 * point of the ellipse (`centre`, `rx`, `ry`) around the number and its title, arriving heading down (point STEPS);
 * one full turn round it, past the bottom, the right and the top; then on down and out to `end` (just off the
 * bottom-left corner). Right (`s` = -1) is the same turned half round about the ellipse's centre: in from the
 * bottom-right corner to the right point heading up, one turn, and up and out at the top-right corner.
 */
function logoPath(
  start: Point,
  end: Point,
  [cx, cy]: Point,
  rx: number,
  ry: number,
  s: 1 | -1,
): Path {
  const points: Point[] = [];
  const join: Point = [cx - s * rx, cy];
  for (let i = 0; i <= STEPS; i++)
    points.push(
      bezier(start, [start[0], cy - s * ry], [join[0], cy - s * ry * 0.8], join, i / STEPS),
    );
  // the angle falls, so on screen the loop runs anticlockwise
  const first = s === 1 ? Math.PI : 0;
  for (let i = 1; i <= STEPS * 2; i++) {
    const angle = first - (i / (STEPS * 2)) * 2 * Math.PI;
    points.push([cx + rx * Math.cos(angle), cy + ry * Math.sin(angle)]);
  }
  for (let i = 1; i <= STEPS; i++)
    points.push(
      bezier(join, [join[0], cy + s * ry * 0.8], [end[0], end[1] - s * ry], end, i / STEPS),
    );
  return sampled(points);
}

/**
 * The PPI Country count is pinned from the moment it fills the screen, one screen of scroll per step: the number
 * opens as a zero so large that it fills the screen and shrinks to size; it counts up; then the full count holds.
 * All the while the logos travel one after another along a path on each side (`is-orbiting`, `logoPath`): on the
 * left in from the top-left corner, down beside the number, once round the number in the middle of the screen, and
 * out at the bottom-left corner; on the right the same turned half round, in from the bottom-right corner, up beside
 * the number, once round it and out at the top-right corner. Once they have all gone, the title rises in under the
 * number.
 * Once all are on the loop the logos of both sides are evenly spaced round it and never meet (see `measure`).
 */
function aboutTally(gsap: typeof Gsap, calm: boolean) {
  const section = document.querySelector<HTMLElement>(".site-about__tally");
  const count = section?.querySelector<HTMLElement>(".site-about__count-number");
  const title = section?.querySelector<HTMLElement>(".site-about__tally-title");
  if (!section || !count || !title) return;
  const wheels = gsap.utils.toArray<HTMLElement>(".site-about__wheel", section);
  const sides = wheels.map((wheel) => gsap.utils.toArray<HTMLElement>(wheel.children));
  wheels.forEach((wheel) => wheel.classList.add("is-orbiting"));
  const number = section.querySelector<HTMLElement>(".site-about__count");
  const orbit = { progress: 0 };
  let gap = 0; // px between one side's logos along their path
  let offset = 0; // px the right side runs behind the left one
  let scale = 1;
  let paths: { path: Path; arrive: number }[] = [];
  const total = count.textContent ?? "";
  // layout sizes (offset*), so the number's scale does not change the paths; again on every refresh (resize, fonts)
  const measure = () => {
    const shown = count.textContent;
    count.textContent = total; // the loop fits the full count, whatever the count shows now
    const width = section.offsetWidth;
    const height = section.offsetHeight;
    const m = sides[0]?.[0]?.offsetWidth ?? 0; // one logo: the corners are this far off the screen
    const block = number ?? count;
    const top = block.offsetTop;
    const bottom = top + block.offsetHeight; // the number only: its title comes in after the logos have gone
    const centre: Point = [width / 2, (top + bottom) / 2];
    // an ellipse √2 times the box's half-size goes round the whole box, corners included; kept on the screen
    const rx = Math.min((block.offsetWidth / 2) * Math.SQRT2 + m / 2, width / 2 - m * 0.6);
    const ry = Math.min(((bottom - top) / 2) * Math.SQRT2 + m / 2, height / 2 - m * 0.6);
    // the loop has two places per logo of the larger side, half a gap apart: a side's logos take every other place
    // and the right side (which joins half a loop further on) runs `offset` behind the left one, so it takes the
    // places between. With as many logos on each side they are evenly spaced once all are on the loop; with one
    // more on the left, one place stays empty. Ramanujan's perimeter.
    const loop = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));
    const most = Math.max(...sides.map((logos) => logos.length), 1);
    gap = loop / most;
    offset = most % 2 === 0 ? gap / 2 : 0;
    scale = Math.min(1, gap / 2 / (m * 1.25)); // smaller logos where the loop is too short for them
    paths = [
      logoPath([-m, -m], [-m, height + m], centre, rx, ry, 1),
      logoPath([width + m, height + m], [width + m, -m], centre, rx, ry, -1),
    ].map((path) => ({ path, arrive: path.lengths[STEPS]! }));
    count.textContent = shown;
  };
  const place = () => {
    // a logo's place on the loop (px past where its side joins it): one gap per logo, the right side `offset` behind
    const before = Math.max(...paths.map(({ arrive }) => arrive));
    const after = Math.max(...paths.map(({ path, arrive }) => path.lengths.at(-1)! - arrive));
    const most = Math.max(...sides.map((logos) => logos.length));
    const lead = -before + orbit.progress * (before + after + (most - 1) * gap + offset);
    sides.forEach((logos, i) => {
      const side = paths[i];
      if (!side) return;
      logos.forEach((logo, j) => {
        const [x, y] = pointAt(side.path, side.arrive + lead - j * gap - i * offset);
        gsap.set(logo, { x, y, scale });
      });
    });
  };
  measure();
  place();
  const tally = { value: 0 };
  const middle = () => `50% ${section.offsetHeight / 2 - (number?.offsetTop ?? 0)}px`;
  count.textContent = "0";
  const steps = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: section,
      start: "top top",
      end: () => `+=${section.offsetHeight * 4}`, // one screen of scroll per unit of the timeline
      pin: true,
      scrub: 0.5,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onRefresh: () => {
        measure();
        place();
      },
    },
  });
  steps
    // 0-1: hidden until the section fills the screen (no cut edge slides in), then the zero shrinks to size around the middle of the screen
    .fromTo(
      ".site-about__count",
      { scale: calm ? 1 : 14, transformOrigin: middle }, // calm: no zoom
      { scale: 1, transformOrigin: middle, duration: 1, ease: "power3.out" },
      0,
    )
    .fromTo(".site-about__count", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.15 }, 0)
    .to(orbit, { progress: 1, duration: 2.7, onUpdate: place }, 0.3)
    // 1-2: the count
    .to(
      tally,
      {
        value: Number(total),
        duration: 1,
        onUpdate: () => void (count.textContent = String(Math.round(tally.value))),
      },
      1,
    )
    // 3-3.5: the logos have all gone; the title rises in under the number, then holds
    .fromTo(
      title,
      { autoAlpha: 0, y: calm ? 0 : 40 },
      { autoAlpha: 1, y: 0, duration: 0.5, ease: "power2.out" },
      3,
    )
    .set({}, {}, 4);
  return () => {
    count.textContent = total;
    wheels.forEach((wheel) => wheel.classList.remove("is-orbiting"));
  };
}

/**
 * Kolaborasi is a slider, as in the reference the user picked: the section is pinned while each card holds still for
 * half a screen of scroll (the user's "delay" before the snap), then one screen brings the next card to the front.
 * The row glides one card along, the card leaving fades back to 25% and the one arriving lights up, and its photo
 * crossfades in behind as it crosses the middle, settling from a little enlarged to its size as the card arrives (the
 * first photo as the section scrolls in). The section name stays still above the card in front. The scroll settles
 * on a card when you stop.
 */
const KOLABORASI_HOLD = 0.5; // screens of scroll each card stays still before the next one moves in

function aboutKolaborasi(gsap: typeof Gsap, calm: boolean) {
  const section = document.querySelector<HTMLElement>(".site-about__kolaborasi");
  const track = section?.querySelector<HTMLElement>(".site-about__kolaborasi-track");
  const cards = section ? gsap.utils.toArray<HTMLElement>(".site-about__card", section) : [];
  const photos = section
    ? gsap.utils.toArray<HTMLElement>(".site-about__kolaborasi-photos img", section)
    : [];
  if (!section || !track || cards.length < 2) return;
  section.classList.add("is-sliding");
  gsap.set(cards.slice(1), { opacity: 0.25 });
  gsap.set(photos.slice(1), { opacity: 0 });
  gsap.set(photos.slice(0, 1), { opacity: 1 });
  const step = () => (cards[1]?.offsetLeft ?? 0) - (cards[0]?.offsetLeft ?? 0); // one card and its gap
  const hold = KOLABORASI_HOLD;
  const length = (cards.length - 1) * (1 + hold) + hold; // screens: a hold per card, a move between two
  // where the scroll settles on each card: the first and last at the ends, the others in the middle of their hold
  const rests = cards.map((_, i) =>
    i === 0 ? 0 : i === cards.length - 1 ? 1 : (i * (1 + hold) + hold / 2) / length,
  );
  if (!calm && photos[0])
    gsap.fromTo(
      photos[0],
      { scale: 1.1 },
      {
        scale: 1,
        ease: "none",
        scrollTrigger: { trigger: section, start: "top bottom", end: "top top", scrub: 1 },
      },
    );
  const slide = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: section,
      start: "top top",
      end: () => `+=${length * window.innerHeight}`,
      pin: true,
      scrub: 1,
      snap: {
        snapTo: rests,
        duration: { min: 0.2, max: 0.6 },
        ease: "power2.inOut",
      },
      invalidateOnRefresh: true,
    },
  });
  cards.slice(1).forEach((card, at) => {
    const leaving = cards[at];
    const [was, now] = [photos[at], photos[at + 1]];
    const t = hold + at * (1 + hold); // the move starts once the card in front has held
    slide.to(track, { x: () => -step() * (at + 1), duration: 1 }, t);
    if (leaving) slide.to(leaving, { opacity: 0.25, duration: 1 }, t);
    slide.to(card, { opacity: 1, duration: 1 }, t);
    if (was) slide.to(was, { opacity: 0, duration: 0.4 }, t + 0.3);
    if (now) slide.to(now, { opacity: 1, duration: 0.4 }, t + 0.3);
    if (now && !calm) slide.fromTo(now, { scale: 1.1 }, { scale: 1, duration: 1 }, t);
  });
  slide.set({}, {}, length); // the last card's hold
  return () => section.classList.remove("is-sliding");
}

/** A mission row slides in from the right, a beat after its top reaches 60% down the screen, and back out when scrolled back above that line. */
function missionRows(gsap: typeof Gsap, calm: boolean, phone: boolean) {
  gsap.utils.toArray<HTMLElement>(".site-about__missions > li").forEach((row, i) => {
    const wave = calm || phone ? null : row.querySelector("feDisplacementMap"); // calm and phones: no ripple
    const slide = gsap.timeline({
      defaults: { duration: 0.5, delay: 0.1, ease: "power3.out" },
      scrollTrigger: { trigger: row, start: "top 60%", toggleActions: "play none none reverse" },
    });
    slide.from(row, { x: 120, opacity: 0 }, 0);
    // the filter is on only while the row moves, so the settled text stays sharp
    if (wave)
      slide
        .set(row, { filter: `url(#mission-wave-${i})` }, 0)
        .from(wave, { attr: { scale: 80 } }, 0)
        .set(row, { filter: "none" });
  });
}

/**
 * The profile is pinned while its letters come out of a blur one after another, as in the blur-reveal component the
 * user picked (each letter from faded, 12px blur and 10px low to sharp; no blur on phones), here played by the scroll.
 */
function blurLetters(gsap: typeof Gsap, selector: string, calm: boolean, phone: boolean) {
  const section = document.querySelector<HTMLElement>(selector);
  const letters = section ? gsap.utils.toArray<HTMLElement>(".site-about__letter", section) : [];
  if (!section || letters.length === 0) return;
  gsap.fromTo(
    letters,
    calm ? { opacity: 0 } : { opacity: 0, y: 10, ...(phone ? {} : { filter: "blur(12px)" }) },
    {
      opacity: 1,
      ...(calm ? {} : { y: 0, ...(phone ? {} : { filter: "blur(0px)" }) }),
      stagger: 0.15,
      ease: "none",
      scrollTrigger: { trigger: section, start: "top top", end: "+=150%", pin: true, scrub: 0.3 },
    },
  );
}

/**
 * VISI comes up the screen in two layers: the title lags behind the page more than the text, so both show early and
 * close up as the section reaches the top. Then it is pinned for under a screen while its words light up one by one.
 */
function lightWords(gsap: typeof Gsap, selector: string, calm: boolean) {
  const section = document.querySelector<HTMLElement>(selector);
  const words = section ? gsap.utils.toArray<HTMLElement>(".site-about__vision-word", section) : [];
  if (!section || words.length === 0) return;
  if (!calm)
    gsap.from(section.children, {
      y: (i: number) => -(i === 0 ? 0.25 : 0.12) * window.innerHeight, // the title, then the text
      ease: "none",
      scrollTrigger: {
        trigger: section,
        start: "top bottom",
        end: "top top",
        scrub: true,
        invalidateOnRefresh: true,
      },
    });
  gsap.fromTo(
    words,
    { opacity: 0.15 },
    {
      opacity: 1,
      stagger: 1,
      ease: "none",
      scrollTrigger: { trigger: section, start: "top top", end: "+=75%", pin: true, scrub: 0.3 },
    },
  );
}

/**
 * Struktur: where the whole chart fits the screen (80rem wide and up) it is pinned and drawn as you scroll. The camera starts close on the top of the structure and
 * pulls back while the lines grow level by level, each unit lighting up as its line reaches it; the directorates fan out from the middle
 * last. Smaller screens just let each unit slide in as it comes into view.
 */
function aboutOrg(gsap: typeof Gsap, calm: boolean) {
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
    { scale: calm ? 1 : 1.6, transformOrigin: "50% 0%" }, // calm: no pull-back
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

/** The About hero on another page: the pinned title and the pointer parallax, nothing else. */
/** The hero on the list pages: not pinned on phones, so the list is one swipe away. */
const pageHero = (gsap: typeof Gsap, calm: boolean, phone: boolean) =>
  aboutHero(gsap, calm, phone, !phone);

export function PageHeroMotion() {
  useScrollMotion(pageHero);
  return null;
}

/** About in page order, so every pin is measured after the pins above it. */
function aboutStory(gsap: typeof Gsap, calm: boolean, phone: boolean) {
  const cleanups = [
    aboutHero(gsap, calm, phone),
    aboutReveal(gsap),
    blurLetters(gsap, ".site-about__profil", calm, phone),
    aboutTally(gsap, calm),
    aboutKolaborasi(gsap, calm),
    lightWords(gsap, ".site-about__vision", calm),
    missionRows(gsap, calm, phone),
    aboutOrg(gsap, calm),
    documentScroll(gsap, calm),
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
function documentScroll(gsap: typeof Gsap, calm: boolean) {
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
    { rotationX: calm ? 0 : 30, scale: phone ? 0.7 : 1.05 }, // calm: no tilt
    { rotationX: 0, scale: phone ? 0.9 : 1, ease: "none", scrollTrigger: scrub },
  );
}
