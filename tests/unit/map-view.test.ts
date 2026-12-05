import { describe, expect, it } from "vitest";
import {
  COUNTRY_FRAME,
  fitView,
  panView,
  zoomView,
  type MapFrame,
} from "../../packages/ui/src/map-view";

const frame: MapFrame = {
  focus: { x: 0, y: 0, w: 1000, h: 500 },
  bounds: { x: 0, y: 0, w: 1000, h: 500 },
  maxZoom: 100,
};

describe("map view", () => {
  it("zooms the country map no deeper than 8x and no wider than its focus", () => {
    let v = COUNTRY_FRAME.focus;
    for (let i = 0; i < 30; i++) v = zoomView(v, 2, 500, 450);
    expect(v.w).toBe(COUNTRY_FRAME.focus.w / 8);
    expect(zoomView(v, 1 / 1000, 500, 450).w).toBe(COUNTRY_FRAME.focus.w);
  });

  it("zooms a custom frame as deep as it allows and keeps its shape", () => {
    let v = frame.focus;
    for (let i = 0; i < 30; i++) v = zoomView(v, 2, 500, 250, frame);
    expect(v.w).toBe(10);
    expect(v.h).toBe(5);
  });

  it("keeps the centre inside the bounds when panning", () => {
    const v = panView(frame.focus, 5000, -5000, frame);
    expect(v.x + v.w / 2).toBe(1000);
    expect(v.y + v.h / 2).toBe(0);
  });

  it("fits a box in the share of the map asked for", () => {
    const v = fitView({ x: 400, y: 200, width: 100, height: 50 }, frame, 0.5);
    expect(v.w).toBe(200);
    expect(v.x + v.w / 2).toBe(450);
  });
});
