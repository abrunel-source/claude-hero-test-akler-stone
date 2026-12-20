/**
 * Procedural architectural massing for the hero. Pure data: no three.js here,
 * so the same geometry feeds both the WebGL scene and the 2D canvas fallback.
 * Units are metres-ish world units, Y up. One floor plate is FLOOR units high.
 */

export const FLOOR = 0.5;

export const COLORS = {
  fill: "#F3F4F6",
  primary: "#1E2025",
  secondary: "#585D66",
  ground: "#A1A7B0",
} as const;

export type Fill = { cx: number; cz: number; w: number; d: number; h: number };

export type Part = {
  fill: Fill;
  /** When false the volume is see-through (the tower shows its structure). */
  solid: boolean;
  primary: number[];
  secondary: number[];
};

export type City = {
  parts: Part[];
  ground: number[];
  street: number[];
  lamps: number[];
};

type Lines = number[];

function seg(out: Lines, x1: number, y1: number, z1: number, x2: number, y2: number, z2: number) {
  out.push(x1, y1, z1, x2, y2, z2);
}

function rect(out: Lines, x0: number, x1: number, z0: number, z1: number, y: number) {
  seg(out, x0, y, z0, x1, y, z0);
  seg(out, x1, y, z0, x1, y, z1);
  seg(out, x1, y, z1, x0, y, z1);
  seg(out, x0, y, z1, x0, y, z0);
}

function boxEdges(out: Lines, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number) {
  rect(out, x0, x1, z0, z1, y0);
  rect(out, x0, x1, z0, z1, y1);
  seg(out, x0, y0, z0, x0, y1, z0);
  seg(out, x1, y0, z0, x1, y1, z0);
  seg(out, x1, y0, z1, x1, y1, z1);
  seg(out, x0, y0, z1, x0, y1, z1);
}

/** Vertical mullions on all four faces, spaced roughly `step` apart. */
function mullions(out: Lines, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, step: number) {
  const nx = Math.max(1, Math.round((x1 - x0) / step));
  const nz = Math.max(1, Math.round((z1 - z0) / step));
  for (let i = 1; i < nx; i++) {
    const x = x0 + ((x1 - x0) * i) / nx;
    seg(out, x, y0, z0, x, y1, z0);
    seg(out, x, y0, z1, x, y1, z1);
  }
  for (let i = 1; i < nz; i++) {
    const z = z0 + ((z1 - z0) * i) / nz;
    seg(out, x0, y0, z, x0, y1, z);
    seg(out, x1, y0, z, x1, y1, z);
  }
}

function tower(): Part {
  const floors = 18;
  const h = floors * FLOOR;
  const half = 1.5;
  const primary: Lines = [];
  const secondary: Lines = [];

  boxEdges(primary, -half, half, -half, half, 0, h);
  for (let f = 1; f < floors; f++) rect(secondary, -half, half, -half, half, f * FLOOR);
  mullions(secondary, -half, half, -half, half, 0, h, 0.25);

  // Internal core: a slim box with its own floor plates and a column grid.
  const c = 0.55;
  boxEdges(primary, -c, c, -c, c, 0, h);
  for (let f = 1; f < floors; f++) rect(secondary, -c, c, -c, c, f * FLOOR);
  seg(secondary, 0, 0, -c, 0, h, -c);
  seg(secondary, 0, 0, c, 0, h, c);
  seg(secondary, -c, 0, 0, -c, h, 0);
  seg(secondary, c, 0, 0, c, h, 0);

  // Interior structural columns on a 3 x 3 grid between core and facade.
  for (const x of [-1.0, 1.0]) {
    for (const z of [-1.0, 1.0]) seg(secondary, x, 0, z, x, h, z);
  }

  // Podium plate the tower stands on.
  boxEdges(primary, -2.4, 2.4, -2.4, 2.4, 0, FLOOR);
  mullions(secondary, -2.4, 2.4, -2.4, 2.4, 0, FLOOR, 0.4);

  // Rooftop mechanical frame.
  boxEdges(primary, -0.95, 0.95, -0.95, 0.95, h, h + 0.55);
  for (let i = -2; i <= 2; i++) {
    seg(secondary, i * 0.38, h + 0.55, -0.95, i * 0.38, h + 0.55, 0.95);
    seg(secondary, -0.95, h + 0.55, i * 0.38, 0.95, h + 0.55, i * 0.38);
  }
  boxEdges(primary, -0.3, 0.3, -0.3, 0.3, h + 0.55, h + 1.1);

  return { fill: { cx: 0, cz: 0, w: 3, d: 3, h }, solid: false, primary, secondary };
}

function pavilion(cx: number, cz: number, w: number, d: number, floors: number): Part {
  const h = floors * FLOOR;
  const x0 = cx - w / 2;
  const x1 = cx + w / 2;
  const z0 = cz - d / 2;
  const z1 = cz + d / 2;
  const primary: Lines = [];
  const secondary: Lines = [];

  boxEdges(primary, x0, x1, z0, z1, 0, h);
  for (let f = 1; f < floors; f++) rect(secondary, x0, x1, z0, z1, f * FLOOR);
  mullions(secondary, x0, x1, z0, z1, 0, h, 0.45);

  // Roof frame: an inset courtyard opening, a parapet and a light grid.
  const ix = 0.38;
  rect(primary, x0 + ix, x1 - ix, z0 + ix, z1 - ix, h);
  const nx = Math.max(2, Math.round(w / 0.4));
  const nz = Math.max(2, Math.round(d / 0.4));
  for (let i = 1; i < nx; i++) {
    const x = x0 + ix + ((w - 2 * ix) * i) / nx;
    seg(secondary, x, h, z0 + ix, x, h, z1 - ix);
  }
  for (let i = 1; i < nz; i++) {
    const z = z0 + ix + ((d - 2 * ix) * i) / nz;
    seg(secondary, x0 + ix, h, z, x1 - ix, h, z);
  }
  // Small plant box on the roof.
  boxEdges(primary, cx - 0.35, cx + 0.35, cz - 0.25, cz + 0.25, h, h + 0.3);

  return { fill: { cx, cz, w, d, h }, solid: true, primary, secondary };
}

export function buildCity(): City {
  const parts: Part[] = [
    tower(),
    pavilion(-6.5, -1.0, 3.0, 2.4, 3),
    pavilion(-5.8, 3.2, 3.2, 2.2, 2),
    pavilion(-2.2, 4.6, 2.8, 2.6, 3),
    pavilion(2.6, 5.0, 3.0, 2.4, 2),
    pavilion(6.2, 3.2, 2.6, 2.6, 4),
    pavilion(6.6, -1.6, 2.6, 2.6, 6),
    pavilion(3.4, -5.2, 3.0, 2.4, 3),
    pavilion(-1.4, -5.4, 3.0, 2.4, 2),
    pavilion(-5.8, -5.0, 2.6, 2.2, 5),
  ];

  // Ground grid on a 1 unit module.
  const ground: Lines = [];
  const R = 9.5;
  for (let i = -R; i <= R; i += 1) {
    seg(ground, i, 0, -R, i, 0, R);
    seg(ground, -R, 0, i, R, 0, i);
  }

  // Street corridors: paired kerb lines along the orthogonal avenues.
  const street: Lines = [];
  const kerbs = [-3.9, -3.5, 3.5, 3.9];
  for (const k of kerbs) {
    seg(street, k, 0, -R, k, 0, R);
    seg(street, -R, 0, k, R, 0, k);
  }

  // Slender street lamps along the avenue edges.
  const lamps: Lines = [];
  const lampAt = (x: number, z: number, armX: number, armZ: number) => {
    seg(lamps, x, 0, z, x, 1.15, z);
    seg(lamps, x, 1.15, z, x + armX, 1.15, z + armZ);
    seg(lamps, x + armX, 1.15, z + armZ, x + armX, 1.05, z + armZ);
  };
  for (const z of [-6.5, -2.2, 2.2, 6.5]) {
    lampAt(-3.7, z, 0.25, 0);
    lampAt(3.7, z, -0.25, 0);
  }
  for (const x of [-6.5, -2.2, 2.2, 6.5]) {
    lampAt(x, -3.7, 0, 0.25);
    lampAt(x, 3.7, 0, -0.25);
  }

  return { parts, ground, street, lamps };
}

/**
 * Camera looks along (1, K, 1). K = sqrt(2) * tan(elevation); 30 degrees here,
 * a touch flatter than true isometric, like the reference frame.
 */
export const ELEV_K = Math.SQRT2 * Math.tan((30 * Math.PI) / 180);

/** Shared camera framing so WebGL and the 2D fallback agree. */
export function framing(width: number, height: number) {
  const aspect = width / height;
  const wide = aspect > 1.1;
  const halfH = wide ? Math.max(10.6, 14.5 / aspect) : Math.max(10.6, 12.4 / aspect);
  return {
    halfH,
    halfW: halfH * aspect,
    // Fractions of the viewport the cluster is pushed right and down by.
    shiftX: wide ? 0.1 : 0,
    shiftY: wide ? 0.03 : -0.09,
    targetY: 2.4,
  };
}
