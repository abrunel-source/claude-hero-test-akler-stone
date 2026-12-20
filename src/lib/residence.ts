import * as THREE from "three";

/**
 * The single coordinate map for The Akler Residence. Every room footprint, gallery, portal, furniture block and the
 * camera and look-at splines are authored here (metres, +x runs down the galleries, +z faces the street, y is up),
 * so the scene builder and the clipping check read exactly the same numbers.
 */

export type Box = { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number };
export type Room = { x0: number; x1: number; z0: number; z1: number; h: number };

export const WALL_T = 0.3;
export const GALLERY_HW = 2.4;
export const GALLERY_H = 4.0;
export const PORTAL_H = 4.0;
export const EYE = 1.68;

export const ROOMS = {
  lounge: { x0: -9, x1: 9, z0: -8, z1: 8, h: 7 },
  gym: { x0: 15, x1: 31, z0: -8, z1: 8, h: 4.2 },
  pool: { x0: 37, x1: 65, z0: -8, z1: 8, h: 4.4 },
  sauna: { x0: 71, x1: 85, z0: -8, z1: 8, h: 4.2 },
  apartment: { x0: 91, x1: 111, z0: -8, z1: 8, h: 3.6 },
} satisfies Record<string, Room>;

export const GALLERIES = [
  { id: "A", x0: 9, x1: 15 },
  { id: "B", x0: 31, x1: 37 },
  { id: "C", x0: 65, x1: 71 },
  { id: "D", x0: 85, x1: 91 },
];

/** Lounge entrance portal on the street front (z = +8), centred on x = 0. */
export const ENTRANCE = { x0: -2.4, x1: 2.4, h: 4.4 };
/** Apartment slider portal on the east wall (x = 111). */
export const SLIDER = { z0: -3, z1: 3, h: 3.4 };
export const BALCONY = { x0: 111, x1: 117, z0: -8, z1: 8 };
export const POOL = { x0: 39, x1: 64, z0: -7, z1: -1.8, depth: 1.5 };
export const STACK = { x0: -9, x1: 16, z0: -6, z1: 8, y0: 7, floor: 3.5, count: 2, balcony: 2.6 };

/** Squat rack centre and the cold plunge footprint (shared by the scene builder and the clipping check). */
export const GYM_RACK = [25.6, -2.4] as const;
export const PLUNGE = { cx: 82.3, cz: -0.65, w: 4.2, d: 2.3 };

export const BUILDING_X0 = -9;
export const BUILDING_X1 = 117;
export const BUILDING_TOP = STACK.y0 + STACK.floor * STACK.count + 0.6;

export type FurnitureBox = { id: string; cx: number; cz: number; w: number; d: number; h: number; y0?: number };

/** Furniture and fixtures that the camera must never touch. Builders draw their models inside these footprints. */
export const FURNITURE: FurnitureBox[] = [
  { id: "reception", cx: -5, cz: -6.4, w: 5, d: 1.3, h: 1.1 },
  { id: "hearth", cx: 5.5, cz: -7.6, w: 6, d: 0.6, h: 3.4 },
  { id: "loungeSofaA", cx: 4.8, cz: -4.6, w: 5.4, d: 1.0, h: 0.85 },
  { id: "loungeSofaB", cx: 7.3, cz: -2.2, w: 1.0, d: 3.2, h: 0.85 },
  { id: "loungeTable", cx: 4.6, cz: -2.9, w: 2.0, d: 1.1, h: 0.4 },
  { id: "loungeColumnW", cx: -6.5, cz: 6.2, w: 0.6, d: 0.6, h: 7 },
  { id: "loungeColumnE", cx: 6.5, cz: 6.2, w: 0.6, d: 0.6, h: 7 },
  { id: "treadmill1", cx: 21.5, cz: -6.2, w: 0.9, d: 2.0, h: 1.5 },
  { id: "treadmill2", cx: 24.5, cz: -6.2, w: 0.9, d: 2.0, h: 1.5 },
  { id: "treadmill3", cx: 27.5, cz: -6.2, w: 0.9, d: 2.0, h: 1.5 },
  { id: "rack", cx: GYM_RACK[0], cz: GYM_RACK[1], w: 2.6, d: 2.2, h: 2.4 },
  { id: "bench", cx: 22.4, cz: -1.6, w: 1.4, d: 0.6, h: 0.5 },
  { id: "dumbbells", cx: 28.6, cz: -2.6, w: 2.2, d: 0.6, h: 1.0 },
  { id: "loungers", cx: 50, cz: 4.6, w: 14, d: 1.4, h: 0.8 },
  { id: "pergolaPostA", cx: 41, cz: 7.2, w: 0.3, d: 0.3, h: 3.6 },
  { id: "pergolaPostB", cx: 46.5, cz: 7.2, w: 0.3, d: 0.3, h: 3.6 },
  { id: "pergolaPostC", cx: 52, cz: 7.2, w: 0.3, d: 0.3, h: 3.6 },
  { id: "pergolaPostD", cx: 57.5, cz: 7.2, w: 0.3, d: 0.3, h: 3.6 },
  { id: "pergolaPostE", cx: 62.5, cz: 7.2, w: 0.3, d: 0.3, h: 3.6 },
  { id: "saunaCabin", cx: 78, cz: -5.3, w: 9, d: 4.6, h: 2.9 },
  { id: "plunge", cx: PLUNGE.cx, cz: PLUNGE.cz, w: PLUNGE.w, d: PLUNGE.d, h: 0.5 },
  { id: "island", cx: 97, cz: -4.2, w: 4.6, d: 1.4, h: 0.95 },
  { id: "dining", cx: 103.5, cz: -3.6, w: 3.2, d: 1.2, h: 0.76 },
  { id: "aptSofa", cx: 99, cz: 4.4, w: 4.2, d: 1.1, h: 0.8 },
  { id: "aptTable", cx: 99, cz: 2.6, w: 1.6, d: 0.9, h: 0.38 },
];

export const STOPS = [
  { id: "blueprint", label: "Plan", p: 0 },
  { id: "exterior", label: "Exterior", p: 0.14 },
  { id: "lounge", label: "Lounge", p: 0.28 },
  { id: "gym", label: "Gym", p: 0.42 },
  { id: "pool", label: "Pool", p: 0.56 },
  { id: "sauna", label: "Sauna", p: 0.7 },
  { id: "apartment", label: "Residence", p: 0.84 },
  { id: "enquire", label: "Enquire", p: 0.97 },
] as const;
export type StopId = (typeof STOPS)[number]["id"];

export const STORIES: Partial<
  Record<StopId, { tag: string; title: string; body: string; pill: string; anchor: [number, number, number] }>
> = {
  exterior: {
    tag: "02 Exterior",
    title: "Travertine, bronze and light",
    body: "Honed travertine bands, board-formed concrete and smoked oak soffits frame a sunlit residence of linked pavilions.",
    pill: "126 m of glazed frontage",
    anchor: [-3, 9, 8.6],
  },
  lounge: {
    tag: "03 Lounge",
    title: "Residents' Lounge",
    body: "A double-height lobby of honed travertine, oatmeal linen and a warm linear hearth.",
    pill: "7 m double-height lobby",
    anchor: [5.5, 2.2, -6.5],
  },
  gym: {
    tag: "04 Gym",
    title: "Private Wellness Gym",
    body: "Charcoal treadmills, a steel power rack and mirrored walls, lit by recessed linear strips.",
    pill: "Glass-walled · 3 treadmills",
    anchor: [22.5, 1.6, -6.2],
  },
  pool: {
    tag: "05 Pool",
    title: "Heated Lap Pool",
    body: "A slate-teal pool beneath a timber pergola, with a travertine deck and sculpted sun loungers.",
    pill: "25m Heated Infinity Pool",
    anchor: [56, 0.4, -4.4],
  },
  sauna: {
    tag: "06 Sauna",
    title: "Nordic Sauna Suite",
    body: "Honey-cedar benches behind frameless glass, a basalt stove and a cold plunge beside it.",
    pill: "Dry sauna · cold plunge",
    anchor: [78, 1.7, -3.2],
  },
  apartment: {
    tag: "07 Residence",
    title: "Signature Show Apartment",
    body: "Open-plan living in oak and travertine, opening through bronze-framed sliders to a private balcony.",
    pill: "184 m² · 3-Bed Residence",
    anchor: [101, 1.2, -4.2],
  },
};

export const UNITS = [
  { id: "1-bed", label: "1-Bed", size: "78 m²" },
  { id: "2-bed", label: "2-Bed", size: "126 m²" },
  { id: "penthouse", label: "Penthouse", size: "248 m²" },
] as const;

/* ------------------------------------------------------------------ light profiles */

export type LightProfile = {
  p: number;
  bg: number;
  hemi: number;
  sun: number;
  sunColor: number;
  sunDir: [number, number, number];
  env: number;
  exposure: number;
  warm: number;
  fog: number;
};

export const LIGHT_PROFILES: LightProfile[] = [
  {
    p: 0,
    bg: 0xf5f6f7,
    hemi: 1.3,
    sun: 1.6,
    sunColor: 0xffffff,
    sunDir: [-0.45, 0.8, 0.6],
    env: 0.55,
    exposure: 1.0,
    warm: 0,
    fog: 0,
  },
  {
    p: 0.14,
    bg: 0xe8e6e1,
    hemi: 0.85,
    sun: 3.4,
    sunColor: 0xfff0dc,
    sunDir: [-0.5, 0.72, 0.62],
    env: 0.7,
    exposure: 1.08,
    warm: 0,
    fog: 1,
  },
  {
    p: 0.28,
    bg: 0xd4d0c7,
    hemi: 0.75,
    sun: 2.6,
    sunColor: 0xfff0dc,
    sunDir: [-0.5, 0.72, 0.62],
    env: 0.75,
    exposure: 1.1,
    warm: 30,
    fog: 0,
  },
  {
    p: 0.42,
    bg: 0xcfcdc8,
    hemi: 0.75,
    sun: 1.6,
    sunColor: 0xfff0dc,
    sunDir: [-0.4, 0.74, 0.7],
    env: 0.68,
    exposure: 1.12,
    warm: 40,
    fog: 0,
  },
  {
    p: 0.56,
    bg: 0xc9d6e0,
    hemi: 0.8,
    sun: 3.0,
    sunColor: 0xfff0dc,
    sunDir: [-0.3, 0.8, 0.5],
    env: 0.7,
    exposure: 1.06,
    warm: 22,
    fog: 0,
  },
  {
    p: 0.7,
    bg: 0x2a2520,
    hemi: 0.35,
    sun: 0.4,
    sunColor: 0xffe0b8,
    sunDir: [-0.3, 0.7, 0.7],
    env: 0.38,
    exposure: 1.18,
    warm: 38,
    fog: 0,
  },
  {
    p: 0.84,
    bg: 0xd9d5cc,
    hemi: 0.75,
    sun: 2.8,
    sunColor: 0xfff0dc,
    sunDir: [-0.2, 0.7, 0.68],
    env: 0.72,
    exposure: 1.1,
    warm: 28,
    fog: 0,
  },
  {
    p: 0.97,
    bg: 0xf2c894,
    hemi: 0.55,
    sun: 3.6,
    sunColor: 0xffb468,
    sunDir: [0.55, 0.3, 0.78],
    env: 0.5,
    exposure: 1.1,
    warm: 0,
    fog: 1,
  },
  {
    p: 1,
    bg: 0xf2c894,
    hemi: 0.55,
    sun: 3.6,
    sunColor: 0xffb468,
    sunDir: [0.55, 0.3, 0.78],
    env: 0.5,
    exposure: 1.1,
    warm: 0,
    fog: 1,
  },
];

/* ------------------------------------------------------------------ math helpers */

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function stopFor(p: number): StopId {
  let best: StopId = STOPS[0].id;
  let dist = Infinity;
  for (const s of STOPS) {
    const d = Math.abs(p - s.p);
    if (d < dist) {
      dist = d;
      best = s.id;
    }
  }
  return best;
}

export function lightAt(p: number): Omit<LightProfile, "p" | "bg" | "sunColor" | "sunDir"> & {
  bg: THREE.Color;
  sunColor: THREE.Color;
  sunDir: THREE.Vector3;
} {
  let i = 0;
  while (i < LIGHT_PROFILES.length - 2 && p > LIGHT_PROFILES[i + 1].p) i++;
  const a = LIGHT_PROFILES[i];
  const b = LIGHT_PROFILES[i + 1];
  const t = smooth(a.p, b.p, p);
  const mix = (x: number, y: number) => x + (y - x) * t;
  return {
    bg: new THREE.Color(a.bg).lerp(new THREE.Color(b.bg), t),
    hemi: mix(a.hemi, b.hemi),
    sun: mix(a.sun, b.sun),
    sunColor: new THREE.Color(a.sunColor).lerp(new THREE.Color(b.sunColor), t),
    sunDir: new THREE.Vector3(...a.sunDir).lerp(new THREE.Vector3(...b.sunDir), t).normalize(),
    env: mix(a.env, b.env),
    exposure: mix(a.exposure, b.exposure),
    warm: mix(a.warm, b.warm),
    fog: mix(a.fog, b.fog),
  };
}

/* ------------------------------------------------------------------ camera splines */

type Waypoint = { p: number; pos: [number, number, number]; look: [number, number, number] };

export const WAYPOINTS: Waypoint[] = [
  { p: 0, pos: [72, 138, 112], look: [54, 0, 0] },
  { p: 0.08, pos: [64, 114, 100], look: [50, 2, 0] },
  { p: 0.14, pos: [-34, 10.5, 50], look: [12, 5, 0] },
  { p: 0.2, pos: [-22, 6.5, 40], look: [0, 3.5, 4] },
  { p: 0.24, pos: [0, 2.6, 21], look: [0, 2.4, 0] },
  { p: 0.26, pos: [0, EYE, 9.6], look: [2, 2, -2] },
  { p: 0.272, pos: [-0.6, EYE, 5.6], look: [2, 1.8, -2] },
  { p: 0.28, pos: [-5.2, EYE, 3.6], look: [4, 1.5, -3.8] },
  { p: 0.33, pos: [6.5, EYE, 0.4], look: [14, EYE, 0] },
  { p: 0.36, pos: [12, EYE, 0], look: [20, EYE, 0] },
  { p: 0.39, pos: [16.5, EYE, 0.2], look: [24, 1.5, -3] },
  { p: 0.42, pos: [16.6, 1.65, 1.3], look: [24.5, 1.1, -3.6] },
  { p: 0.46, pos: [29.2, EYE, 0.2], look: [37, EYE, 0] },
  { p: 0.5, pos: [34, EYE, 0], look: [42, 1.6, -1] },
  { p: 0.56, pos: [44.5, 1.75, 2.4], look: [58, 0.6, -3.5] },
  { p: 0.6, pos: [53, 1.7, 1.5], look: [63, 1.5, -0.5] },
  { p: 0.63, pos: [62.5, EYE, 0.3], look: [72, EYE, 0] },
  { p: 0.66, pos: [68, EYE, 0], look: [76, 1.6, -2] },
  { p: 0.685, pos: [71.4, EYE, 0.8], look: [77, 1.4, -3] },
  { p: 0.7, pos: [73.4, 1.62, 2.7], look: [82.5, 0.95, -3.4] },
  { p: 0.73, pos: [79, EYE, 3.3], look: [86, EYE, 0.6] },
  { p: 0.76, pos: [83.5, EYE, 1.7], look: [92, EYE, 0] },
  { p: 0.79, pos: [85.8, EYE, 0.2], look: [96, EYE, 0] },
  { p: 0.84, pos: [89.5, 1.65, 0], look: [100, 1.0, 0.3] },
  { p: 0.9, pos: [106, EYE, 0.2], look: [116, 1.6, 0] },
  { p: 0.93, pos: [114, 1.9, 0], look: [122, 2, 0] },
  { p: 0.95, pos: [121, 2.8, 4], look: [106, 2, 6] },
  { p: 0.97, pos: [68, 15, 122], look: [54, 5.5, 0] },
  { p: 1, pos: [66, 13.5, 118], look: [54, 5.5, 0] },
];

/** Extra field of view (a multiplier on the base fov) for the stops that must take in a whole room or the whole site. */
export function fovScaleAt(p: number): number {
  return (
    1 +
    0.34 * smooth(0.37, 0.41, p) * (1 - smooth(0.43, 0.47, p)) +
    0.28 * smooth(0.665, 0.695, p) * (1 - smooth(0.71, 0.745, p)) +
    0.4 * smooth(0.8, 0.835, p) * (1 - smooth(0.85, 0.89, p)) +
    0.18 * smooth(0.95, 0.97, p)
  );
}

export type CameraRig = {
  camera: THREE.CatmullRomCurve3;
  look: THREE.CatmullRomCurve3;
  at: (p: number, pos: THREE.Vector3, look: THREE.Vector3) => void;
};

export function buildRig(): CameraRig {
  const camera = new THREE.CatmullRomCurve3(
    WAYPOINTS.map((w) => new THREE.Vector3(...w.pos)),
    false,
    "centripetal",
  );
  const look = new THREE.CatmullRomCurve3(
    WAYPOINTS.map((w) => new THREE.Vector3(...w.look)),
    false,
    "centripetal",
  );
  const n = WAYPOINTS.length;
  const u = (p: number) => {
    const c = clamp01(p);
    let i = 0;
    while (i < n - 2 && c > WAYPOINTS[i + 1].p) i++;
    const a = WAYPOINTS[i].p;
    const b = WAYPOINTS[i + 1].p;
    return (i + (c - a) / (b - a)) / (n - 1);
  };
  return {
    camera,
    look,
    at: (p, pos, lookAt) => {
      const t = u(p);
      camera.getPoint(t, pos);
      look.getPoint(t, lookAt);
    },
  };
}

/* ------------------------------------------------------------------ solids for the clipping check */

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Box => ({
  x0,
  x1,
  y0,
  y1,
  z0,
  z1,
});

/** Wall segments (with portals cut out) of every room, gallery and the balcony balustrade. */
export function wallBoxes(): Box[] {
  const out: Box[] = [];
  const T = WALL_T;
  const hasWest = (r: Room) => GALLERIES.some((g) => g.x1 === r.x0);
  const hasEast = (r: Room) => GALLERIES.some((g) => g.x0 === r.x1);
  for (const [name, r] of Object.entries(ROOMS)) {
    // back wall and street front
    out.push(box(r.x0, r.x1, 0, r.h, r.z0, r.z0 + T));
    if (name === "lounge") {
      out.push(box(r.x0, ENTRANCE.x0, 0, r.h, r.z1 - T, r.z1));
      out.push(box(ENTRANCE.x1, r.x1, 0, r.h, r.z1 - T, r.z1));
      out.push(box(ENTRANCE.x0, ENTRANCE.x1, ENTRANCE.h, r.h, r.z1 - T, r.z1));
    } else {
      out.push(box(r.x0, r.x1, 0, r.h, r.z1 - T, r.z1));
    }
    const sides: [number, boolean][] = [
      [r.x0, hasWest(r)],
      [r.x1 - T, hasEast(r)],
    ];
    for (const [x, portal] of sides) {
      if (portal) {
        out.push(box(x, x + T, 0, r.h, r.z0, -GALLERY_HW));
        out.push(box(x, x + T, 0, r.h, GALLERY_HW, r.z1));
        out.push(box(x, x + T, PORTAL_H, r.h, -GALLERY_HW, GALLERY_HW));
      } else if (name === "apartment" && x > r.x0) {
        out.push(box(x, x + T, 0, r.h, r.z0, SLIDER.z0));
        out.push(box(x, x + T, 0, r.h, SLIDER.z1, r.z1));
        out.push(box(x, x + T, SLIDER.h, r.h, SLIDER.z0, SLIDER.z1));
      } else {
        out.push(box(x, x + T, 0, r.h, r.z0, r.z1));
      }
    }
  }
  for (const g of GALLERIES) {
    out.push(box(g.x0, g.x1, 0, GALLERY_H, GALLERY_HW, GALLERY_HW + T));
    out.push(box(g.x0, g.x1, 0, GALLERY_H, -GALLERY_HW - T, -GALLERY_HW));
  }
  const b = BALCONY;
  out.push(box(b.x1 - 0.1, b.x1, 0, 1.1, b.z0, b.z1));
  out.push(box(b.x0, b.x1, 0, 1.1, b.z0, b.z0 + 0.1));
  out.push(box(b.x0, b.x1, 0, 1.1, b.z1 - 0.1, b.z1));
  return out;
}

export function furnitureBoxes(): Box[] {
  return FURNITURE.map((f) =>
    box(f.cx - f.w / 2, f.cx + f.w / 2, f.y0 ?? 0, (f.y0 ?? 0) + f.h, f.cz - f.d / 2, f.cz + f.d / 2),
  );
}

export function solidBoxes(): Box[] {
  return [...wallBoxes(), ...furnitureBoxes()];
}

export const inside = (b: Box, v: THREE.Vector3, margin: number) =>
  v.x > b.x0 - margin &&
  v.x < b.x1 + margin &&
  v.y > b.y0 - margin &&
  v.y < b.y1 + margin &&
  v.z > b.z0 - margin &&
  v.z < b.z1 + margin;

/** Samples the camera spline and returns every progress value at which the camera is inside (or within `margin` of) a solid. */
export function findClipping(samples = 4000, margin = 0.3): { p: number; at: [number, number, number] }[] {
  const rig = buildRig();
  const solids = solidBoxes();
  const pos = new THREE.Vector3();
  const look = new THREE.Vector3();
  const hits: { p: number; at: [number, number, number] }[] = [];
  const from = 0.2;
  const to = 0.95;
  for (let i = 0; i <= samples; i++) {
    const p = from + ((to - from) * i) / samples;
    rig.at(p, pos, look);
    if (solids.some((s) => inside(s, pos, margin))) hits.push({ p, at: [pos.x, pos.y, pos.z] });
  }
  return hits;
}
