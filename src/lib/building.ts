import * as THREE from "three";

export const MODEL_URL = "/models/architectural-building.glb";

/** Horizontal span of the normalised model, in scene units. */
export const SPAN = 18;

export type StageId = 1 | 2 | 3 | 4;

export const STAGE_LABELS: Record<StageId, string> = {
  1: "01 Masterplan and foundation",
  2: "02 Structure rising",
  3: "03 Materiality and light",
  4: "04 Selected works",
};

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Smooth Hermite step between two progress values. */
export function smooth(a: number, b: number, x: number) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

export function stageFor(p: number): StageId {
  if (p < 0.25) return 1;
  if (p < 0.6) return 2;
  if (p < 0.85) return 3;
  return 4;
}

/** Fraction of the building height that is visible: 16% at load up to 108% once the roof is complete. */
export function clipFraction(p: number) {
  const u = clamp01(p / 0.6);
  const eased = 0.5 - 0.5 * Math.cos(Math.PI * u);
  return 0.16 + (1.08 - 0.16) * eased;
}

/** Frosted concrete opacity: 0.12 at the start, 0.92 once materiality is complete at 80%. */
export function fillOpacity(p: number) {
  return 0.12 + 0.8 * smooth(0.55, 0.8, p);
}

/** Camera travel: high overview, zoom in close, travel around the corner, pull back to a wide elevation. */
export const CAMERA_PATH = new THREE.CatmullRomCurve3(
  [
    new THREE.Vector3(15, 15, 21),
    new THREE.Vector3(11, 9, 16),
    new THREE.Vector3(6, 4.4, 10.8),
    new THREE.Vector3(0, 3.4, 9.6),
    new THREE.Vector3(-13, 4.6, 17),
    new THREE.Vector3(-14, 4.6, 24),
    new THREE.Vector3(-3, 4.8, 30),
  ],
  false,
  "centripetal",
);

export const LOOK_PATH = new THREE.CatmullRomCurve3(
  [
    new THREE.Vector3(0, 0.6, 0),
    new THREE.Vector3(0, 1.0, 0),
    new THREE.Vector3(0.5, 1.6, 0),
    new THREE.Vector3(-1, 1.8, 0),
    new THREE.Vector3(0, 2.0, 0),
    new THREE.Vector3(0, 2.2, 0),
    new THREE.Vector3(0, 2.3, 0),
  ],
  false,
  "centripetal",
);

export type Callout = { id: string; label: string; anchor: [number, number, number] };

export const CALLOUTS: Callout[] = [
  { id: "grid", label: "5-Storey Structural Grid", anchor: [-6, 4.4, 6.8] },
  { id: "members", label: "203 Columns \u00b7 375 Beams", anchor: [3, 2.3, 6.8] },
  { id: "plan", label: "4,090 m\u00b2 Architectural Plan", anchor: [8.6, 0.3, 3] },
];

/** Crisp blueprint site grid: minor and major lines, axes and dimension ticks. */
export function gridSegments(half: number) {
  const minor: number[] = [];
  const major: number[] = [];
  const axes: number[] = [];
  for (let i = -half; i <= half; i += 1) {
    const target = i === 0 ? axes : i % 5 === 0 ? major : minor;
    target.push(i, 0, -half, i, 0, half, -half, 0, i, half, 0, i);
  }
  const ticks: number[] = [];
  const z = -8.6;
  for (let x = -9; x <= 9; x += 3) ticks.push(x, 0, z - 0.25, x, 0, z + 0.25);
  ticks.push(-9, 0, z, 9, 0, z);
  return { minor, major, axes, ticks };
}
