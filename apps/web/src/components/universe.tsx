"use client";

import { useEffect, useRef } from "react";
import { nightSky } from "@/components/night-sky";
import { HERO, OVERVIEW } from "@/lib/globe";
import { satellite } from "@/lib/satellite";

/**
 * The night sky behind Home (night-sky.tsx, as behind the sign-in globe): it turns with the home globe's
 * camera (`satellite.view`), and at the end of the story the globe shrinks onto the brightest star of the
 * PPIDK ASIANIA constellation, which then keeps a small white dot. As the welcome (kata sambutan, #sambutan)
 * scrolls past, the camera turns towards that constellation and flies in, so the stars sweep by in perspective
 * (near ones faster) and the constellation drifts in from the corner towards the middle.
 * Cards with class `holo` tilt toward the mouse. With reduced motion it draws one still frame and nothing moves
 * (styles: globals.css).
 */
export function Universe() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const css = getComputedStyle(canvas);
    const tones = [
      "--color-brand-50",
      "--color-brand-400",
      "--color-brand-200",
      "--color-brand-600",
    ].map((name) => css.getPropertyValue(name).trim());
    const sky = nightSky(ctx, tones);
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0;
    let height = 0;
    let raf = 0;
    let visible = true;
    let tilted: HTMLElement | null = null;

    function draw(now: number) {
      if (!ctx) return;
      // the globe's camera; before it reports, the view it opens with
      const base = satellite.view ?? (still.matches ? OVERVIEW : HERO);
      // looked up each frame: the welcome streams in after the page (Suspense)
      const welcome = still.matches
        ? null
        : document.getElementById("sambutan")?.getBoundingClientRect();
      // 0 as its top enters at the bottom of the screen, 1 as its bottom leaves at the top; eased
      const t = welcome
        ? Math.min(1, Math.max(0, (innerHeight - welcome.top) / (innerHeight + welcome.height)))
        : 0;
      const pass = t * t * (3 - 2 * t);
      const view = {
        ...base,
        lon: base.lon - pass * 10, // towards the PPIDK ASIANIA constellation
        lat: base.lat - pass * 14,
        zoom: base.zoom * (1 + pass * 1.2),
      };
      ctx.clearRect(0, 0, width, height);
      const star = sky.draw(view, width / 2, height * view.rise, now, still.matches);
      const box = ctx.canvas.getBoundingClientRect();
      Object.assign(satellite, {
        on: Boolean(star),
        x: (star?.x ?? 0) + box.left,
        y: (star?.y ?? 0) + box.top,
      });
      if (star && satellite.handoff > 0) {
        ctx.globalAlpha = satellite.handoff;
        ctx.fillStyle = tones[0] ?? "";
        ctx.beginPath();
        ctx.arc(star.x, star.y, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    function frame(now: number) {
      draw(now);
      raf = requestAnimationFrame(frame);
    }
    function start() {
      if (!raf && visible && !still.matches) raf = requestAnimationFrame(frame);
    }
    function stop() {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    function resize() {
      if (!canvas || !ctx) return;
      const dpr = Math.min(devicePixelRatio, 1.75);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // the constellation in the top right at the overview, the step where the globe flies up to it
      sky.layout(OVERVIEW, width / 2, height * OVERVIEW.rise, width, height);
      if (!raf) draw(performance.now());
    }
    function untilt() {
      for (const name of ["--holo-rx", "--holo-ry", "--holo-mx", "--holo-my"]) {
        tilted?.style.removeProperty(name);
      }
      tilted = null;
    }
    function onMove(e: PointerEvent) {
      if (still.matches || e.pointerType !== "mouse") return;
      const card = e.target instanceof Element ? e.target.closest<HTMLElement>(".holo") : null;
      if (card !== tilted) untilt();
      if (!card) return;
      tilted = card;
      const box = card.getBoundingClientRect();
      const mx = (e.clientX - box.left) / box.width;
      const my = (e.clientY - box.top) / box.height;
      card.style.setProperty("--holo-rx", `${((0.5 - my) * 8).toFixed(2)}deg`);
      card.style.setProperty("--holo-ry", `${((mx - 0.5) * 10).toFixed(2)}deg`);
      card.style.setProperty("--holo-mx", `${(mx * 100).toFixed(1)}%`);
      card.style.setProperty("--holo-my", `${(my * 100).toFixed(1)}%`);
    }
    function onMotionChange() {
      stop();
      untilt();
      if (still.matches) draw(performance.now());
      else start();
    }
    const resizer = new ResizeObserver(resize);
    resizer.observe(canvas);
    const watcher = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true;
      if (visible) start();
      else stop();
    });
    watcher.observe(canvas);
    addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", untilt);
    still.addEventListener("change", onMotionChange);
    start();
    return () => {
      stop();
      satellite.on = false;
      untilt();
      resizer.disconnect();
      watcher.disconnect();
      removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", untilt);
      still.removeEventListener("change", onMotionChange);
    };
  }, []);
  return <canvas ref={ref} className="universe__cosmos" aria-hidden="true" />;
}
