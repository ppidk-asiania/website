import { random } from "@/lib/universe";
import { vector, type View } from "@/lib/globe";

type Vec = [number, number, number];

interface Star {
  p: Vec; // position around the globe (radius 1 at the centre)
  size: number;
  tone: number; // index into the tones
  alpha: number;
  twinkle: number; // phase, or -1 for a steady star
}

const DISTANCE = 5; // the camera's distance from the globe's centre at zoom 1
const LAYERS = [
  // count, nearest, furthest, size: far stars barely shift, near ones slide past (parallax)
  [850, 60, 120, 1],
  [220, 20, 40, 1.3],
  [90, 9, 14, 1.7],
] as const;
/** The constellation spells "PPIDK" over "ASIANIA": each letter's strokes are lines between stars, x to the
    right and y down in letter units (a letter is 3 tall and 2 wide; I is one line). */
const LETTERS: Record<string, [number, number][][]> = {
  P: [
    [
      [0, 3],
      [0, 0],
      [1.4, 0],
      [2, 0.5],
      [2, 1],
      [1.4, 1.5],
      [0, 1.5],
    ],
  ],
  I: [
    [
      [0, 0],
      [0, 3],
    ],
  ],
  D: [
    [
      [0, 0],
      [0, 3],
      [1.2, 3],
      [2, 2.2],
      [2, 0.8],
      [1.2, 0],
      [0, 0],
    ],
  ],
  K: [
    [
      [0, 0],
      [0, 3],
    ],
    [
      [2, 0],
      [0, 1.5],
      [2, 3],
    ],
  ],
  A: [
    [
      [0, 3],
      [1, 0],
      [2, 3],
    ],
    [
      [0.4, 1.8],
      [1.6, 1.8],
    ],
  ],
  S: [
    [
      [2, 0.4],
      [1.4, 0],
      [0.6, 0],
      [0, 0.6],
      [0.4, 1.3],
      [1.6, 1.7],
      [2, 2.4],
      [1.4, 3],
      [0.6, 3],
      [0, 2.6],
    ],
  ],
  N: [
    [
      [0, 3],
      [0, 0],
      [2, 3],
      [2, 0],
    ],
  ],
};
const WORDS = ["PPIDK", "ASIANIA"];
const GAP = 1; // between two letters
const LINE = 4.5; // from the top of one line to the top of the next
const widthOf = (letter: string) => Math.max(...(LETTERS[letter] ?? []).flat().map(([x]) => x));
const lineWidth = (word: string) => [...word].reduce((sum, l) => sum + widthOf(l) + GAP, -GAP);
const TEXT_WIDTH = Math.max(...WORDS.map(lineWidth));
const TEXT_HEIGHT = LINE + 3;
// the stars, centred on 0, 0 (a corner two strokes share is one star), and the lines as pairs of star indexes
const STARS: [number, number][] = [];
const LINKS: [number, number][] = [];
WORDS.forEach((word, row) => {
  let left = -lineWidth(word) / 2;
  for (const letter of word) {
    for (const stroke of LETTERS[letter] ?? []) {
      let last = -1;
      for (const [x, y] of stroke) {
        const [sx, sy] = [left + x, row * LINE + y - TEXT_HEIGHT / 2];
        let i = STARS.findIndex(([px, py]) => px === sx && py === sy);
        if (i < 0) i = STARS.push([sx, sy]) - 1;
        if (last >= 0) LINKS.push([last, i]);
        last = i;
      }
    }
    left += widthOf(letter) + GAP;
  }
});
const shine = random(5); // the same brightness on every visit
// star 0, the foot of the first P, is the brightest: Home's globe ends its story on it
const SHINE = STARS.map((_, i) => (i === 0 ? 1 : 0.3 + shine() * 0.6));

const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: Vec) => mul(a, 1 / Math.hypot(...a));

/** A camera orbiting the globe with its view, looking at the centre, north up. */
function camera(view: View) {
  const out = vector(view.lon, view.lat);
  const f = mul(out, -1);
  const r = unit(cross(f, [0, 0, 1]));
  return { pos: mul(out, DISTANCE / Math.sqrt(view.zoom)), f, r, u: cross(r, f) };
}

/**
 * The night sky behind the sign-in globe, drawn into the globe's own canvas each frame: Bima Sakti (the
 * Milky Way) running past a constellation that spells PPIDK ASIANIA.
 * Stars sit at three depths around the globe and a perspective camera orbits with the globe's view, so
 * the sky turns the opposite way to the globe's face, near stars faster than far ones, and zooming flies
 * the camera in. `layout` (on resize) places the constellation and the band where the resting view sees the top right.
 * Used by the sign-in globe (in its own canvas) and by Home's background (universe.tsx).
 */
export function nightSky(ctx: CanvasRenderingContext2D, tones: readonly string[]) {
  let stars: Star[] = [];
  let glows: { p: Vec; next: Vec }[] = [];
  let constellation: Vec[] = [];
  let width = 0;
  let height = 0;
  let focal = 1;
  // one soft glow per band tone and a gold one for the constellation, drawn once and stamped, instead of a
  // gradient per frame
  const sprites = [tones[2], tones[3], tones[1]].map((tone) => {
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 64;
    const g = sprite.getContext("2d");
    if (g && tone) {
      const fill = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      fill.addColorStop(0, tone);
      fill.addColorStop(1, "transparent");
      g.fillStyle = fill;
      g.fillRect(0, 0, 64, 64);
    }
    return sprite;
  });

  function layout(rest: View, restX: number, restY: number, w: number, h: number) {
    [width, height, focal] = [w, h, 0.9 * Math.max(w, h)];
    const rand = random(11); // the same sky on every visit and every resize
    const cam = camera(rest);
    // the direction through a screen point, seen by the camera at rest
    const through = (x: number, y: number) =>
      unit(add(cam.f, add(mul(cam.r, (x - restX) / focal), mul(cam.u, (restY - y) / focal))));
    const tone = () => {
      const t = rand();
      return t < 0.12 ? 1 : t < 0.2 ? 2 : 0; // cream, a few gold and rose
    };
    stars = LAYERS.flatMap(([count, near, far, big]) =>
      Array.from({ length: count }, () => {
        const z = rand() * 2 - 1;
        const a = rand() * Math.PI * 2;
        const ring = Math.sqrt(1 - z * z);
        return {
          p: mul([ring * Math.cos(a), ring * Math.sin(a), z], near + rand() * (far - near)),
          size: (0.4 + rand() * 0.8) * big,
          tone: tone(),
          alpha: 0.25 + rand() * 0.6,
          twinkle: rand() < 0.15 ? rand() * Math.PI * 2 : -1,
        };
      }),
    );
    // Bima Sakti: a great circle through the top right, falling to the lower left of it at rest
    const [cx, cy] = [w * 0.84, h * 0.16];
    const a = through(cx, cy);
    const n = unit(cross(a, through(cx - w * 0.5, cy + w * 0.34)));
    const t = cross(n, a);
    const along = (angle: number) => add(mul(a, Math.cos(angle)), mul(t, Math.sin(angle)));
    for (let i = 0; i < 1800; i++) {
      const off = (rand() + rand() + rand() - 1.5) * 0.09; // three randoms: thicker in the middle
      stars.push({
        p: mul(unit(add(along(rand() * Math.PI * 2), mul(n, off))), 70 + rand() * 40),
        size: 0.3 + rand() * 0.7,
        tone: rand() < 0.15 ? 2 : 0,
        alpha: 0.15 + rand() * 0.4,
        twinkle: -1,
      });
    }
    stars.sort((x, y) => x.tone - y.tone); // one fillStyle change per tone while drawing
    glows = Array.from({ length: 30 }, (_, k) => ({
      p: mul(along((k / 30) * Math.PI * 2), 90),
      next: mul(along((k / 30) * Math.PI * 2 + 0.05), 90),
    }));
    // the text where the resting camera sees the top right, moved in where it would cross an edge
    const cell = Math.max(8, Math.min(w, h) * 0.018); // px per letter unit
    const tx = Math.min(cx, w - (TEXT_WIDTH / 2 + 1) * cell);
    const ty = Math.max(cy, (TEXT_HEIGHT / 2 + 1) * cell);
    constellation = STARS.map(([x, y]) =>
      add(cam.pos, mul(through(tx + x * cell, ty + y * cell), 90)),
    );
  }

  function draw(view: View, cx: number, cy: number, now: number, calm: boolean) {
    const cam = camera(view);
    const project = (p: Vec) => {
      const d = add(p, mul(cam.pos, -1));
      const z = dot(d, cam.f);
      if (z < 0.5) return null; // behind the camera
      return { x: cx + (focal * dot(d, cam.r)) / z, y: cy - (focal * dot(d, cam.u)) / z, z };
    };
    ctx.globalCompositeOperation = "lighter";
    glows.forEach((glow, i) => {
      const p = project(glow.p);
      const q = project(glow.next);
      const sprite = sprites[i % 2];
      const reach = focal * 0.2;
      if (!p || !q || !sprite) return;
      if (p.x < -reach || p.y < -reach || p.x > width + reach || p.y > height + reach) return;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(q.y - p.y, q.x - p.x));
      ctx.scale(1, 0.3); // a round glow squashed across the band
      ctx.globalAlpha = 0.09;
      ctx.drawImage(sprite, -reach, -reach, reach * 2, reach * 2);
      ctx.restore();
    });
    let fill = -1;
    for (const star of stars) {
      const p = project(star.p);
      if (!p || p.x < -4 || p.y < -4 || p.x > width + 4 || p.y > height + 4) continue;
      if (star.tone !== fill) {
        fill = star.tone;
        ctx.fillStyle = tones[fill] ?? "";
      }
      const size = Math.min(3, star.size * Math.max(1, 30 / p.z)); // near stars a little larger
      const shine = star.twinkle < 0 || calm ? 1 : 0.6 + 0.4 * Math.sin(now * 0.002 + star.twinkle);
      ctx.globalAlpha = star.alpha * shine;
      ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
    }
    // the constellation in gold: all its lines in one path, then a glow and a white core on each star
    const points = constellation.map(project);
    ctx.strokeStyle = tones[1] ?? "";
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    for (const [from, to] of LINKS) {
      const [p, q] = [points[from], points[to]];
      if (!p || !q) continue;
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
    }
    ctx.stroke();
    points.forEach((p, i) => {
      const shine = SHINE[i] ?? 0;
      const glow = sprites[2];
      if (!p || !glow) return;
      const reach = 3 + shine * 7;
      ctx.globalAlpha = 0.55;
      ctx.drawImage(glow, p.x - reach, p.y - reach, reach * 2, reach * 2);
      ctx.globalAlpha = 1;
      ctx.fillStyle = tones[0] ?? "";
      const core = 1 + shine * 1.8;
      ctx.fillRect(p.x - core / 2, p.y - core / 2, core, core);
    });
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    return points[0] ?? null; // the brightest star on screen, where Home's globe ends its story
  }

  return { layout, draw };
}
