"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { approachView, panView, zoomView, type MapFrame, type MapView } from "./map-view";

const STEPS = 18;

const at = (view: MapView, rect: DOMRect, clientX: number, clientY: number) => ({
  x: view.x + ((clientX - rect.left) / rect.width) * view.w,
  y: view.y + ((clientY - rect.top) / rect.height) * view.h,
});

/**
 * The camera of a map `<svg>`: wheel and pinch zoom, drag to pan, and `glideTo` for the animated
 * move after a choice. Put `svgRef` and `dragProps` on the svg and `viewBox` from `view`; a click
 * handler should ignore the click when `dragged()`.
 */
export function useMapView(frame: MapFrame, initial: MapView) {
  const svgRef = useRef<SVGSVGElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(0);
  const raf = useRef(0);
  const [view, setView] = useState<MapView>(initial);

  const glideTo = useCallback((target: MapView | ((v: MapView) => MapView)) => {
    cancelAnimationFrame(raf.current);
    const goal = (v: MapView) => (typeof target === "function" ? target(v) : target);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setView(goal);
      return;
    }
    let end: MapView | null = null;
    const step = (i: number) => {
      setView((v) => {
        end ??= goal(v);
        return i === STEPS ? end : approachView(v, end, 0.25);
      });
      if (i < STEPS) raf.current = requestAnimationFrame(() => step(i + 1));
    };
    step(1);
  }, []);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      cancelAnimationFrame(raf.current);
      const rect = svg.getBoundingClientRect();
      setView((v) => {
        const p = at(v, rect, e.clientX, e.clientY);
        return zoomView(v, e.deltaY < 0 ? 1.2 : 1 / 1.2, p.x, p.y, frame);
      });
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, [frame]);

  const zoomCentre = (factor: number) =>
    glideTo((v) => zoomView(v, factor, v.x + v.w / 2, v.y + v.h / 2, frame));

  const dragProps = {
    onPointerDown: (e: React.PointerEvent<SVGSVGElement>) => {
      cancelAnimationFrame(raf.current);
      if (pointers.current.size === 0) moved.current = 0;
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    },
    onPointerMove: (e: React.PointerEvent<SVGSVGElement>) => {
      const last = pointers.current.get(e.pointerId);
      if (!last) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const others = [...pointers.current].filter(([id]) => id !== e.pointerId);
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      moved.current += Math.hypot(e.clientX - last.x, e.clientY - last.y);
      if (moved.current < 4) return;
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      const other = others[0]?.[1];
      if (other) {
        const factor =
          Math.hypot(e.clientX - other.x, e.clientY - other.y) /
          Math.hypot(last.x - other.x, last.y - other.y);
        setView((v) => {
          const p = at(v, rect, (e.clientX + other.x) / 2, (e.clientY + other.y) / 2);
          return zoomView(v, factor, p.x, p.y, frame);
        });
      } else {
        const dx = e.clientX - last.x;
        const dy = e.clientY - last.y;
        setView((v) => panView(v, (-dx / rect.width) * v.w, (-dy / rect.height) * v.h, frame));
      }
    },
    onPointerUp: (e: React.PointerEvent<SVGSVGElement>) => pointers.current.delete(e.pointerId),
    onPointerCancel: (e: React.PointerEvent<SVGSVGElement>) => pointers.current.delete(e.pointerId),
  };

  return { view, svgRef, glideTo, zoomCentre, dragged: () => moved.current >= 4, dragProps };
}
