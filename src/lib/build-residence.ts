import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  BALCONY,
  ENTRANCE,
  GALLERIES,
  GALLERY_H,
  GALLERY_HW,
  GYM_RACK,
  PLUNGE,
  PORTAL_H,
  POOL,
  ROOMS,
  SLIDER,
  STACK,
  WALL_T,
  type Room,
} from "./residence";
import type { Materials } from "./materials";

const T = WALL_T;
type Opts = { shell?: boolean; cast?: boolean; recv?: boolean };

const rnd = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Owns geometry creation so every geometry can be disposed, and keeps UVs in metres for the PBR tiling. */
class Builder {
  readonly root = new THREE.Group();
  readonly shell: THREE.Mesh[] = [];
  readonly geos = new Map<string, THREE.BufferGeometry>();
  constructor(readonly m: Materials) {}

  group(name: string, parent: THREE.Object3D = this.root) {
    const g = new THREE.Group();
    g.name = name;
    parent.add(g);
    return g;
  }

  private cached(key: string, make: () => THREE.BufferGeometry) {
    let g = this.geos.get(key);
    if (!g) {
      g = make();
      this.geos.set(key, g);
    }
    return g;
  }

  private boxGeo(w: number, h: number, d: number) {
    return this.cached(`b${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}`, () => {
      const g = new THREE.BoxGeometry(w, h, d);
      const uv = g.getAttribute("uv") as THREE.BufferAttribute;
      const dims: [number, number][] = [
        [d, h],
        [d, h],
        [w, d],
        [w, d],
        [w, h],
        [w, h],
      ];
      for (let f = 0; f < 6; f++) {
        for (let v = 0; v < 4; v++) {
          const i = f * 4 + v;
          uv.setXY(i, uv.getX(i) * dims[f][0], uv.getY(i) * dims[f][1]);
        }
      }
      return g;
    });
  }

  /** Axis-aligned box from min/max corners, with world-metre UVs. */
  box(
    parent: THREE.Object3D,
    mat: THREE.Material,
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
    o: Opts = {},
  ) {
    const mesh = new THREE.Mesh(this.boxGeo(x1 - x0, y1 - y0, z1 - z0), mat);
    mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    mesh.castShadow = o.cast ?? true;
    mesh.receiveShadow = o.recv ?? true;
    parent.add(mesh);
    if (o.shell) this.shell.push(mesh);
    return mesh;
  }

  /** Thin emissive strip: never casts or receives shadows. */
  strip(parent: THREE.Object3D, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) {
    return this.box(parent, this.m.warm, x0, x1, y0, y1, z0, z1, { cast: false, recv: false });
  }

  round(
    parent: THREE.Object3D,
    mat: THREE.Material,
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    r = 0.04,
    rotY = 0,
  ) {
    const geo = this.cached(
      `r${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}|${r}`,
      () => new RoundedBoxGeometry(w, h, d, 3, r),
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(cx, cy, cz);
    mesh.rotation.y = rotY;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  cyl(
    parent: THREE.Object3D,
    mat: THREE.Material,
    cx: number,
    cy: number,
    cz: number,
    rt: number,
    rb: number,
    h: number,
    seg = 28,
    o: Opts = {},
  ) {
    const geo = this.cached(`c${rt}|${rb}|${h}|${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(cx, cy, cz);
    mesh.castShadow = o.cast ?? true;
    mesh.receiveShadow = o.recv ?? true;
    parent.add(mesh);
    return mesh;
  }

  sphere(parent: THREE.Object3D, mat: THREE.Material, cx: number, cy: number, cz: number, r: number, detail = 2) {
    const geo = this.cached(`s${r}|${detail}`, () => new THREE.IcosahedronGeometry(r, detail));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(cx, cy, cz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  /** Many identical slats in one draw call. */
  slats(
    parent: THREE.Object3D,
    mat: THREE.Material,
    w: number,
    h: number,
    d: number,
    at: [number, number, number][],
    tint = 0.1,
  ) {
    const mesh = new THREE.InstancedMesh(this.boxGeo(w, h, d), mat, at.length);
    const m4 = new THREE.Matrix4();
    const c = new THREE.Color();
    at.forEach((p, i) => {
      m4.makeTranslation(p[0], p[1], p[2]);
      mesh.setMatrixAt(i, m4);
      const k = 1 - tint + rnd(i + at.length) * tint * 2;
      mesh.setColorAt(i, c.setRGB(k, k, k));
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  /** Soft contact shadow quad that grounds a piece of furniture. */
  contact(parent: THREE.Object3D, cx: number, cz: number, w: number, d: number, y = 0.012, opacity = 1) {
    const geo = this.cached(`q${w.toFixed(2)}|${d.toFixed(2)}`, () => new THREE.PlaneGeometry(w * 1.3, d * 1.3));
    const mesh = new THREE.Mesh(geo, opacity === 1 ? this.m.contact : this.m.contact);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(cx, y, cz);
    mesh.renderOrder = 1;
    parent.add(mesh);
    return mesh;
  }

  /** Wall across the x axis (a wall that spans z) with an optional gallery portal. */
  wallX(
    parent: THREE.Object3D,
    mat: THREE.Material,
    x: number,
    z0: number,
    z1: number,
    h: number,
    portal: boolean,
    o: Opts = { shell: true },
  ) {
    if (!portal) {
      this.box(parent, mat, x, x + T, 0, h, z0, z1, o);
      return;
    }
    this.box(parent, mat, x, x + T, 0, h, z0, -GALLERY_HW, o);
    this.box(parent, mat, x, x + T, 0, h, GALLERY_HW, z1, o);
    this.box(parent, mat, x, x + T, PORTAL_H, h, -GALLERY_HW, GALLERY_HW, o);
    this.portalFrame(parent, x + T / 2);
  }

  portalFrame(parent: THREE.Object3D, x: number) {
    const m = this.m.bronze;
    this.box(parent, m, x - 0.08, x + 0.08, 0, PORTAL_H, -GALLERY_HW - 0.06, -GALLERY_HW + 0.04, { cast: false });
    this.box(parent, m, x - 0.08, x + 0.08, 0, PORTAL_H, GALLERY_HW - 0.04, GALLERY_HW + 0.06, { cast: false });
    this.box(parent, m, x - 0.08, x + 0.08, PORTAL_H - 0.08, PORTAL_H + 0.04, -GALLERY_HW, GALLERY_HW, { cast: false });
  }

  /** Glazed curtain wall along x at depth z: physical glass plus bronze mullions, optional open portal. */
  curtain(
    parent: THREE.Object3D,
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z: number,
    portal?: { x0: number; x1: number; h: number },
    pitch = 2.3,
  ) {
    const { glass, bronze } = this.m;
    const spans: [number, number, number, number][] = portal
      ? [
          [x0, portal.x0, y0, y1],
          [portal.x1, x1, y0, y1],
          [portal.x0, portal.x1, portal.h, y1],
        ]
      : [[x0, x1, y0, y1]];
    for (const [a, b, ya, yb] of spans) {
      this.box(parent, glass, a, b, ya, yb, z - 0.025, z + 0.025, { cast: false, recv: false });
    }
    const n = Math.max(1, Math.round((x1 - x0) / pitch));
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      if (portal && x > portal.x0 + 0.1 && x < portal.x1 - 0.1) continue;
      this.box(parent, bronze, x - 0.05, x + 0.05, y0, y1, z - 0.12, z + 0.12, { cast: false });
    }
    if (portal) {
      for (const x of [portal.x0, portal.x1])
        this.box(parent, bronze, x - 0.06, x + 0.06, y0, y1, z - 0.13, z + 0.13, { cast: false });
      this.box(parent, bronze, portal.x0, portal.x1, portal.h - 0.1, portal.h + 0.06, z - 0.13, z + 0.13, {
        cast: false,
      });
    }
    this.box(parent, bronze, x0, x1, y1 - 0.12, y1, z - 0.13, z + 0.13, { cast: false });
    this.box(parent, bronze, x0, x1, y0, y0 + 0.1, z - 0.13, z + 0.13, { cast: false });
    if (y1 - y0 > 3.4) this.box(parent, bronze, x0, x1, y0 + 3.0, y0 + 3.08, z - 0.12, z + 0.12, { cast: false });
  }

  /** Fine upright ornamental grasses: one InstancedMesh of thin tapered blades over a soil rectangle. */
  grasses(parent: THREE.Object3D, x0: number, x1: number, z0: number, z1: number, y: number, seed: number) {
    const count = Math.min(900, Math.max(40, Math.round((x1 - x0) * (z1 - z0) * 140)));
    const geo = this.cached("blade", () => new THREE.ConeGeometry(0.014, 0.8, 3, 1).translate(0, 0.4, 0));
    const mesh = new THREE.InstancedMesh(geo, this.m.blade, count);
    const tones = [0x6a7a58, 0x58694a, 0x7d8a62, 0x4f5f43];
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const k = seed * 131 + i;
      dummy.position.set(x0 + 0.1 + rnd(k) * (x1 - x0 - 0.2), y, z0 + 0.1 + rnd(k + 0.37) * (z1 - z0 - 0.2));
      dummy.rotation.set((rnd(k + 0.71) - 0.5) * 0.55, rnd(k + 0.13) * 6.28, (rnd(k + 0.91) - 0.5) * 0.55);
      const s = 0.55 + rnd(k + 0.53) * 1.1;
      dummy.scale.set(1, s, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, col.setHex(tones[Math.floor(rnd(k + 0.29) * tones.length)]));
    }
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  /** Slender architectural tree: tapered dark trunk, angled branches and hundreds of thin instanced leaf blades. */
  tree(parent: THREE.Object3D, x: number, z: number, h: number, seed: number) {
    const m = this.m;
    const fork = h * 0.5;
    const lean = (rnd(seed) - 0.5) * 0.06;
    const trunk = this.cyl(
      parent,
      m.bark,
      x + lean * fork * 0.5,
      fork / 2,
      z,
      0.045 * (h / 6),
      0.09 * (h / 6),
      fork,
      10,
    );
    trunk.rotation.z = -lean;
    const up = new THREE.Vector3(0, 1, 0);
    const dir = new THREE.Vector3();
    const branches = 6;
    const per = 260;
    const leafGeo = this.cached("leaf", () => new THREE.PlaneGeometry(0.27, 0.09));
    const leaves = new THREE.InstancedMesh(leafGeo, m.leaf, branches * per);
    const greens = [0x4e5d46, 0x5c6c52, 0x3e4c38];
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const origin = new THREE.Vector3(x + lean * fork, fork, z);
    let n = 0;
    for (let b = 0; b < branches; b++) {
      const a = (b / branches) * Math.PI * 2 + rnd(seed + b) * 0.8;
      const tilt = 0.55 + rnd(seed + b * 3) * 0.5;
      const len = h * (0.3 + rnd(seed + b * 5) * 0.14);
      dir.set(Math.sin(tilt) * Math.cos(a), Math.cos(tilt), Math.sin(tilt) * Math.sin(a)).normalize();
      const limb = this.cyl(parent, m.bark, 0, 0, 0, 0.012, 0.03, len, 6, { recv: false });
      limb.position.copy(origin).addScaledVector(dir, len / 2);
      limb.quaternion.setFromUnitVectors(up, dir);
      for (let i = 0; i < per; i++) {
        const k = seed * 977 + b * 211 + i;
        const t = 0.3 + rnd(k) * 0.85;
        const spread = h * 0.07 * (0.5 + t);
        dummy.position
          .copy(origin)
          .addScaledVector(dir, len * t)
          .add(
            new THREE.Vector3(
              (rnd(k + 0.1) - 0.5) * 2 * spread,
              (rnd(k + 0.2) - 0.5) * spread,
              (rnd(k + 0.3) - 0.5) * 2 * spread,
            ),
          );
        dummy.rotation.set(rnd(k + 0.4) * 6.28, rnd(k + 0.5) * 6.28, rnd(k + 0.6) * 6.28);
        const s = 0.75 + rnd(k + 0.7) * 0.7;
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        leaves.setMatrixAt(n, dummy.matrix);
        leaves.setColorAt(n, col.setHex(greens[Math.floor(rnd(k + 0.8) * greens.length)]));
        n++;
      }
    }
    leaves.castShadow = true;
    leaves.receiveShadow = true;
    parent.add(leaves);
  }

  planter(parent: THREE.Object3D, x0: number, x1: number, z0: number, z1: number, seed: number, h = 0.55) {
    this.box(parent, this.m.concrete, x0, x1, 0, h, z0, z1);
    this.box(parent, this.m.plasterDark, x0 + 0.08, x1 - 0.08, h - 0.04, h + 0.02, z0 + 0.08, z1 - 0.08, {
      cast: false,
    });
    this.grasses(parent, x0 + 0.08, x1 - 0.08, z0 + 0.08, z1 - 0.08, h, seed);
  }
}

/* ------------------------------------------------------------------ furniture models */

function sofa(
  b: Builder,
  parent: THREE.Object3D,
  cx: number,
  cz: number,
  len: number,
  depth: number,
  rotY: number,
  mat: THREE.Material,
) {
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  parent.add(g);
  const m = b.m;
  for (const sx of [-len / 2 + 0.12, len / 2 - 0.12])
    b.box(g, m.bronze, sx - 0.03, sx + 0.03, 0, 0.12, -depth / 2 + 0.1, -depth / 2 + 0.16, { cast: false });
  b.round(g, m.charcoal, 0, 0.2, 0, len - 0.1, 0.16, depth - 0.14, 0.04);
  b.round(g, mat, 0, 0.42, 0.04, len, 0.3, depth - 0.1, 0.1);
  const seats = Math.max(2, Math.round(len / 1.3));
  const sw = (len - 0.34) / seats;
  for (let i = 0; i < seats; i++) {
    const x = -len / 2 + 0.17 + sw * (i + 0.5);
    b.round(g, mat, x, 0.64, 0.1, sw - 0.03, 0.18, depth - 0.34, 0.07);
    b.round(g, mat, x, 0.82, -depth / 2 + 0.2, sw - 0.03, 0.42, 0.24, 0.1, 0);
  }
  b.round(g, mat, -len / 2 + 0.09, 0.6, 0, 0.18, 0.42, depth - 0.1, 0.07);
  b.round(g, mat, len / 2 - 0.09, 0.6, 0, 0.18, 0.42, depth - 0.1, 0.07);
  b.round(g, m.linenLight, -len / 2 + 0.6, 0.86, 0.12, 0.42, 0.34, 0.12, 0.06, 0.25);
  b.contact(
    parent,
    cx,
    cz,
    rotY === 0 || Math.abs(rotY) === Math.PI ? len : depth,
    rotY === 0 || Math.abs(rotY) === Math.PI ? depth : len,
  );
}

function chair(b: Builder, parent: THREE.Object3D, x: number, z: number, rotY: number) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  parent.add(g);
  b.round(g, b.m.linen, 0, 0.46, 0, 0.46, 0.06, 0.46, 0.03);
  b.round(g, b.m.linen, 0, 0.74, -0.22, 0.46, 0.5, 0.05, 0.03);
  for (const [lx, lz] of [
    [-0.2, -0.2],
    [0.2, -0.2],
    [-0.2, 0.2],
    [0.2, 0.2],
  ])
    b.cyl(g, b.m.bronze, lx, 0.22, lz, 0.016, 0.016, 0.44, 8);
  b.contact(parent, x, z, 0.55, 0.55, 0.012);
}

function lounger(b: Builder, parent: THREE.Object3D, cx: number, cz: number) {
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  parent.add(g);
  const m = b.m;
  b.round(g, m.teak, 0, 0.3, 0, 0.74, 0.07, 2.0, 0.025);
  for (const [lx, lz] of [
    [-0.32, -0.9],
    [0.32, -0.9],
    [-0.32, 0.9],
    [0.32, 0.9],
  ])
    b.box(g, m.teak, lx - 0.03, lx + 0.03, 0, 0.3, lz - 0.03, lz + 0.03, { cast: false });
  b.round(g, m.linenLight, 0, 0.4, -0.15, 0.66, 0.1, 1.2, 0.045);
  const back = b.round(g, m.linenLight, 0, 0.6, 0.78, 0.66, 0.1, 0.84, 0.045);
  back.rotation.x = -0.62;
  const back2 = b.round(g, m.teak, 0, 0.52, 0.8, 0.74, 0.05, 0.9, 0.02);
  back2.rotation.x = -0.62;
  back2.position.y = 0.46;
  b.contact(parent, cx, cz, 0.9, 2.1);
}

function treadmill(b: Builder, parent: THREE.Object3D, cx: number, cz: number) {
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  parent.add(g);
  const m = b.m;
  b.round(g, m.charcoal, 0, 0.2, 0, 0.88, 0.18, 1.9, 0.05);
  b.round(g, m.rubber, 0, 0.3, 0.02, 0.62, 0.03, 1.6, 0.012);
  for (const sx of [-0.4, 0.4]) {
    b.box(g, m.steel, sx - 0.035, sx + 0.035, 0.3, 1.15, -0.78, -0.72, { cast: false });
    b.box(g, m.steel, sx - 0.03, sx + 0.03, 0.95, 1.0, -0.78, 0.2, { cast: false });
  }
  b.round(g, m.steel, 0, 1.18, -0.82, 0.74, 0.22, 0.14, 0.04, 0);
  b.box(g, m.warm, -0.2, 0.2, 1.2, 1.24, -0.745, -0.74, { cast: false, recv: false });
  b.contact(parent, cx, cz, 1.1, 2.1);
}

function barbell(b: Builder, parent: THREE.Object3D, x: number, y: number, z: number) {
  const bar = b.cyl(parent, b.m.chrome, x, y, z, 0.014, 0.014, 2.5, 12);
  bar.rotation.z = Math.PI / 2;
  for (const dx of [-0.95, -0.82, 0.82, 0.95]) {
    const plate = b.cyl(parent, b.m.rubber, x + dx, y, z, 0.22, 0.22, 0.05, 28);
    plate.rotation.z = Math.PI / 2;
  }
}

function dumbbellRack(b: Builder, parent: THREE.Object3D, cx: number, cz: number) {
  const m = b.m;
  for (const [y, dy] of [
    [0.4, 0],
    [0.78, 1],
  ] as const) {
    b.box(parent, m.steel, cx - 1.05, cx + 1.05, y - 0.03, y, cz - 0.28, cz + 0.28, { cast: false });
    for (let i = 0; i < 6; i++) {
      const x = cx - 0.85 + i * 0.34;
      const bar = b.cyl(parent, m.chrome, x, y + 0.07 + dy * 0.0, cz, 0.012, 0.012, 0.2, 8);
      bar.rotation.x = Math.PI / 2;
      for (const dz of [-0.1, 0.1])
        b.cyl(parent, m.steel, x, y + 0.075, cz + dz, 0.07 - dy * 0.01, 0.07 - dy * 0.01, 0.1, 18).rotation.x =
          Math.PI / 2;
    }
  }
  for (const x of [cx - 1, cx + 1])
    b.box(parent, m.steel, x - 0.03, x + 0.03, 0, 0.82, cz - 0.3, cz + 0.3, { cast: false });
  b.contact(parent, cx, cz, 2.3, 0.7);
}

/* ------------------------------------------------------------------ rooms */

function lounge(b: Builder) {
  const m = b.m;
  const r = ROOMS.lounge;
  const g = b.group("lounge");
  b.box(g, m.travertine, r.x0, r.x1, -0.3, 0, r.z0, r.z1, { cast: false });
  b.box(g, m.concrete, r.x0 - 0.4, r.x1 + 0.4, r.h, r.h + 0.5, r.z0 - 0.4, r.z1 + 1.0, { shell: true });
  b.box(g, m.travertine, r.x0 - 0.4, r.x1 + 0.4, r.h + 0.5, r.h + 0.9, r.z1 + 0.7, r.z1 + 1.0, { shell: true });
  b.box(g, m.plaster, r.x0, r.x1, 0, r.h, r.z0, r.z0 + T, { shell: true });
  b.box(g, m.oakSmoked, r.x0, r.x0 + T, 0, r.h, r.z0, r.z1, { shell: true });
  const slats: [number, number, number][] = [];
  for (let z = r.z0 + T + 0.2; z < r.z1 - T - 0.1; z += 0.19) slats.push([r.x0 + T + 0.04, 3.45, z]);
  b.slats(g, m.oak, 0.08, 6.8, 0.1, slats);
  b.wallX(g, m.travertine, r.x1 - T, r.z0, r.z1, r.h, true);
  b.curtain(g, r.x0, r.x1, 0, r.h, r.z1 - T / 2, ENTRANCE, 2.25);
  // entrance canopy: cantilevered concrete with a smoked oak soffit and downlights
  b.box(g, m.concrete, ENTRANCE.x0 - 2.2, ENTRANCE.x1 + 2.2, 4.75, 5.15, r.z1, r.z1 + 3.6, { shell: true });
  b.box(g, m.oakSmoked, ENTRANCE.x0 - 2.2, ENTRANCE.x1 + 2.2, 4.69, 4.75, r.z1, r.z1 + 3.6, { cast: false });
  for (const x of [-2.4, 0, 2.4])
    for (const z of [r.z1 + 1.1, r.z1 + 2.5])
      b.cyl(g, m.warm, x, 4.67, z, 0.09, 0.09, 0.03, 16, { cast: false, recv: false });
  // concrete columns and ceiling coves
  for (const x of [-6.5, 6.5]) b.box(g, m.concrete, x - 0.3, x + 0.3, 0, r.h, 5.9, 6.5);
  for (const z of [-7.35, 7.2]) b.strip(g, r.x0 + T + 0.1, r.x1 - T - 0.1, r.h - 0.07, r.h - 0.02, z, z + 0.1);
  for (const z of [-3, 2]) b.strip(g, -7.5, 7.5, r.h - 0.04, r.h - 0.0, z, z + 0.08);
  // reception desk, monolithic travertine with a brass inlay and an oak backdrop
  b.box(g, m.travertine, -7.5, -2.5, 0, 1.1, -7.05, -5.75);
  b.box(g, m.brass, -7.5, -2.5, 1.1, 1.13, -5.78, -5.75, { cast: false });
  b.box(g, m.charcoal, -7.5, -2.5, 0.0, 0.08, -5.8, -5.7, { cast: false });
  b.box(g, m.oakSmoked, -7.2, -2.8, 0.1, 3.3, -7.7, -7.62);
  b.strip(g, -7.2, -2.8, 3.3, 3.38, -7.7, -7.6);
  b.contact(g, -5, -6.4, 5.2, 1.5);
  // hearth wall with a linear fire slot
  b.box(g, m.slate, 2.5, 8.5, 0, 3.4, -7.7, -7.4);
  b.box(g, m.ember, 3.4, 7.6, 0.55, 0.78, -7.4, -7.36, { cast: false, recv: false });
  b.strip(g, 2.5, 8.5, 3.4, 3.44, -7.7, -7.4);
  // lounge seating
  const rug = b.box(g, m.linenLight, 2.0, 7.6, 0, 0.025, -5.5, -1.2, { cast: false });
  rug.receiveShadow = true;
  sofa(b, g, 4.8, -4.6, 5.4, 1.0, 0, m.linen);
  sofa(b, g, 7.35, -2.2, 3.2, 1.0, -Math.PI / 2, m.linen);
  b.round(g, m.stoneDeck, 4.6, 0.2, -2.9, 2.0, 0.4, 1.1, 0.05);
  b.round(g, m.travertine, 3.0, 0.24, -1.7, 0.7, 0.48, 0.7, 0.2);
  b.contact(g, 4.6, -2.9, 2.2, 1.3);
  // brass ring pendants
  for (const [x, z, rad, y] of [
    [-3, -1.5, 0.75, 4.6],
    [0, -3.5, 0.6, 4.6],
    [3.2, 1.2, 0.7, 4.6],
    [4.6, -3.1, 0.95, 3.7],
    [6.9, -3.4, 0.6, 3.9],
  ] as const) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.018, 10, 64), m.brass);
    ring.position.set(x, y, z);
    ring.rotation.x = Math.PI / 2;
    b.geos.set(`ring${x}${z}`, ring.geometry);
    g.add(ring);
    const glow = new THREE.Mesh(new THREE.TorusGeometry(rad - 0.035, 0.01, 8, 64), m.warm);
    glow.position.set(x, y - 0.02, z);
    glow.rotation.x = Math.PI / 2;
    b.geos.set(`ringg${x}${z}`, glow.geometry);
    g.add(glow);
    const drop = r.h - y;
    for (const a of [0, 2.1, 4.2])
      b.cyl(g, m.steel, x + Math.cos(a) * rad, y + drop / 2, z + Math.sin(a) * rad, 0.003, 0.003, drop, 4, {
        cast: false,
      });
  }
  // bronze shadow-gap skirting and framed artwork on the quiet back wall
  b.box(g, m.bronze, r.x0 + T, r.x1 - T, 0, 0.1, r.z0 + T, r.z0 + T + 0.025, { cast: false });
  b.box(g, m.bronze, r.x0 + T, r.x0 + T + 0.025, 0, 0.1, r.z0 + T, r.z1 - T, { cast: false });
  for (const [x0, x1] of [
    [-2.2, -0.4],
    [0.2, 2.0],
  ] as const) {
    b.box(g, m.bronze, x0 - 0.05, x1 + 0.05, 1.45, 3.05, r.z0 + T, r.z0 + T + 0.05, { cast: false });
    b.box(g, m.plasterDark, x0, x1, 1.5, 3.0, r.z0 + T + 0.05, r.z0 + T + 0.06, { cast: false });
  }
  // olive in a concrete pot
  b.cyl(g, m.concrete, -7.6, 0.45, -1, 0.42, 0.34, 0.9, 24);
  b.tree(g, -7.6, -1, 3.4, 5);
}

function gallery(b: Builder, index: number) {
  const m = b.m;
  const gl = GALLERIES[index];
  const g = b.group(`gallery${gl.id}`);
  const len = gl.x1 - gl.x0;
  b.box(g, m.oak, gl.x0, gl.x1, -0.3, 0, -GALLERY_HW, GALLERY_HW, { cast: false });
  b.box(g, m.concrete, gl.x0, gl.x1, GALLERY_H, GALLERY_H + 0.45, -GALLERY_HW - T - 0.2, GALLERY_HW + T + 0.2, {
    shell: true,
  });
  b.box(g, m.oakSmoked, gl.x0, gl.x1, GALLERY_H - 0.06, GALLERY_H, -GALLERY_HW, GALLERY_HW, { cast: false });
  for (const s of [-1, 1]) {
    const z0 = s > 0 ? GALLERY_HW : -GALLERY_HW - T;
    b.box(g, m.plasterDark, gl.x0, gl.x1, 0, GALLERY_H, z0, z0 + T, { shell: true });
    const at: [number, number, number][] = [];
    for (let x = gl.x0 + 0.1; x < gl.x1 - 0.05; x += 0.17) at.push([x, GALLERY_H / 2 - 0.05, s * (GALLERY_HW - 0.05)]);
    b.slats(g, m.oak, 0.075, GALLERY_H - 0.2, 0.1, at);
    b.strip(
      g,
      gl.x0,
      gl.x1,
      GALLERY_H - 0.14,
      GALLERY_H - 0.08,
      s * (GALLERY_HW - 0.1) - 0.04,
      s * (GALLERY_HW - 0.1) + 0.04,
    );
    b.box(g, m.charcoal, gl.x0, gl.x1, 0, 0.1, s * (GALLERY_HW - 0.12) - 0.03, s * (GALLERY_HW - 0.12) + 0.03, {
      cast: false,
    });
  }
  b.strip(g, gl.x0 + 0.2, gl.x1 - 0.2, GALLERY_H - 0.1, GALLERY_H - 0.06, -0.06, 0.06);
  for (let x = gl.x0 + 1.2; x < gl.x1 - 0.6; x += 1.6)
    b.cyl(g, m.warm, x, GALLERY_H - 0.07, 0, 0.1, 0.1, 0.02, 16, { cast: false, recv: false });
  b.portalFrame(g, gl.x0);
  b.portalFrame(g, gl.x1);
  void len;
}

function gym(b: Builder) {
  const m = b.m;
  const r = ROOMS.gym;
  const g = b.group("gym");
  b.box(g, m.oak, r.x0, r.x1, -0.3, 0, 0, r.z1, { cast: false });
  b.box(g, m.rubber, r.x0, r.x1, -0.3, 0.012, r.z0, 0, { cast: false });
  b.box(g, m.concrete, r.x0 - 0.3, r.x1 + 0.3, r.h, r.h + 0.5, r.z0 - 0.4, r.z1 + 0.8, { shell: true });
  b.box(g, m.travertine, r.x0 - 0.3, r.x1 + 0.3, r.h + 0.5, r.h + 0.8, r.z1 + 0.5, r.z1 + 0.8, { shell: true });
  b.box(g, m.plaster, r.x0, r.x1, 0, r.h, r.z0, r.z0 + T, { shell: true });
  b.wallX(g, m.plaster, r.x0, r.z0, r.z1, r.h, true);
  b.wallX(g, m.plaster, r.x1 - T, r.z0, r.z1, r.h, true);
  b.curtain(g, r.x0, r.x1, 0, r.h, r.z1 - T / 2, undefined, 2.0);
  // ceiling in plaster with warm linear LED strips
  b.box(g, m.plaster, r.x0 + T, r.x1 - T, r.h - 0.12, r.h, r.z0 + T, r.z1 - T, { cast: false });
  for (const z of [-6, -2, 2, 6]) b.strip(g, r.x0 + 1, r.x1 - 1, r.h - 0.15, r.h - 0.12, z, z + 0.09);
  // perimeter mirror wall with bronze frames
  for (let i = 0; i < 6; i++) {
    const x = r.x0 + T + 0.2 + i * 2.55;
    b.box(g, m.mirror, x, x + 2.4, 0.2, 2.9, r.z0 + T, r.z0 + T + 0.03, { cast: false });
    b.box(g, m.bronze, x - 0.04, x, 0.15, 2.95, r.z0 + T, r.z0 + T + 0.05, { cast: false });
  }
  b.box(g, m.bronze, r.x0 + T, r.x1 - T, 2.9, 2.96, r.z0 + T, r.z0 + T + 0.05, { cast: false });
  // equipment
  for (const id of [21.5, 24.5, 27.5]) treadmill(b, g, id, -6.2);
  const rk = GYM_RACK;
  for (const sx of [-1.15, 1.15])
    for (const sz of [-0.95, 0.95])
      b.box(g, m.steel, rk[0] + sx - 0.05, rk[0] + sx + 0.05, 0, 2.4, rk[1] + sz - 0.05, rk[1] + sz + 0.05);
  for (const sz of [-0.95, 0.95])
    b.box(g, m.steel, rk[0] - 1.2, rk[0] + 1.2, 2.3, 2.4, rk[1] + sz - 0.05, rk[1] + sz + 0.05);
  for (const sx of [-1.15, 1.15])
    b.box(g, m.steel, rk[0] + sx - 0.04, rk[0] + sx + 0.04, 2.3, 2.4, rk[1] - 0.95, rk[1] + 0.95);
  for (const sz of [-0.95, 0.95])
    b.box(g, m.chrome, rk[0] - 1.2, rk[0] + 1.2, 1.3, 1.34, rk[1] + sz - 0.015, rk[1] + sz + 0.015, { cast: false });
  barbell(b, g, rk[0], 1.36, rk[1] - 0.95);
  b.box(g, m.rubber, rk[0] - 1.4, rk[0] + 1.4, 0.0, 0.05, rk[1] - 1.2, rk[1] + 1.2, { cast: false });
  b.contact(g, rk[0], rk[1], 2.8, 2.4);
  b.round(g, m.charcoal, 22.4, 0.45, -1.6, 1.3, 0.12, 0.5, 0.04);
  for (const x of [21.9, 22.9]) b.box(g, m.steel, x - 0.03, x + 0.03, 0, 0.4, -1.8, -1.4, { cast: false });
  b.contact(g, 22.4, -1.6, 1.5, 0.7);
  dumbbellRack(b, g, 28.6, -2.6);
  b.planter(g, r.x0 + 1, r.x1 - 1, r.z1 + 1.2, r.z1 + 2.2, 31);
}

function pool(b: Builder) {
  const m = b.m;
  const r = ROOMS.pool;
  const g = b.group("pool");
  const P = POOL;
  // deck around the basin
  b.box(g, m.travertineDeck, r.x0, P.x0, -0.3, 0, r.z0, r.z1, { cast: false });
  b.box(g, m.travertineDeck, P.x1, r.x1, -0.3, 0, r.z0, r.z1, { cast: false });
  b.box(g, m.travertineDeck, P.x0, P.x1, -0.3, 0, P.z1, r.z1, { cast: false });
  b.box(g, m.stoneDeck, P.x0, P.x1, -0.3, 0, r.z0, P.z0 - 0.35, { cast: false });
  b.box(g, m.basalt, P.x0, P.x1, -0.3, -0.05, P.z0 - 0.35, P.z0, { cast: false });
  // basin: stone mosaic floor and walls under the water
  b.box(g, m.poolTile, P.x0, P.x1, -P.depth - 0.3, -P.depth, P.z0, P.z1, { cast: false });
  for (const [x0, x1, z0, z1] of [
    [P.x0 - 0.2, P.x0, P.z0, P.z1],
    [P.x1, P.x1 + 0.2, P.z0, P.z1],
  ])
    b.box(g, m.poolTile, x0, x1, -P.depth, 0, z0, z1, { cast: false });
  b.box(g, m.poolTile, P.x0, P.x1, -P.depth, 0, P.z1, P.z1 + 0.2, { cast: false });
  const water = b.box(g, m.water, P.x0, P.x1, -0.1, -0.06, P.z0, P.z1, { cast: false, recv: true });
  water.name = "pool-water";
  // lane lines on the basin floor
  for (let i = 1; i < 4; i++)
    b.box(
      g,
      m.charcoal,
      P.x0 + 1,
      P.x1 - 1,
      -P.depth + 0.005,
      -P.depth + 0.015,
      P.z0 + (i * (P.z1 - P.z0)) / 4 - 0.05,
      P.z0 + (i * (P.z1 - P.z0)) / 4 + 0.05,
      { cast: false },
    );
  // end walls with portals, glazed street and garden sides
  b.wallX(g, m.plaster, r.x0, r.z0, r.z1, r.h, true);
  b.wallX(g, m.plaster, r.x1 - T, r.z0, r.z1, r.h, true);
  b.curtain(g, r.x0 + T, r.x1 - T, 0, r.h, r.z1 - T / 2, undefined, 2.5);
  b.curtain(g, r.x0 + T, r.x1 - T, 0, r.h, r.z0 + T / 2, undefined, 2.5);
  b.box(g, m.concrete, r.x0, r.x1, r.h, r.h + 0.4, r.z1 - 0.6, r.z1 + 0.7, { shell: true });
  b.box(g, m.concrete, r.x0, r.x1, r.h, r.h + 0.4, r.z0 - 0.5, r.z0 + 0.6, { shell: true });
  b.box(g, m.concrete, r.x0, r.x0 + 1.2, r.h, r.h + 0.4, r.z0, r.z1, { shell: true });
  b.box(g, m.concrete, r.x1 - 1.2, r.x1, r.h, r.h + 0.4, r.z0, r.z1, { shell: true });
  // colonnade and slatted cantilevered pergola over the deck, open sky over the water
  const posts = [41, 46.5, 52, 57.5, 62.5];
  for (const x of posts) b.box(g, m.concrete, x - 0.15, x + 0.15, 0, 3.6, 7.05, 7.35);
  for (const z of [1.2, 4.6, 7.2]) b.box(g, m.oakSmoked, 39.5, 64.5, 3.6, 4.0, z - 0.14, z + 0.14);
  const rafters: [number, number, number][] = [];
  for (let x = 39.6; x < 64.4; x += 0.42) rafters.push([x, 4.08, 4.2]);
  b.slats(g, m.oak, 0.12, 0.16, 7.2, rafters, 0.12);
  // sun loungers with travertine side tables
  for (const x of [43.5, 47.5, 51.5, 55.5]) lounger(b, g, x, 4.5);
  for (const x of [45.5, 49.5, 53.5]) {
    b.cyl(g, m.travertine, x, 0.23, 4.0, 0.22, 0.22, 0.46, 28);
    b.contact(g, x, 4.0, 0.5, 0.5);
  }
  b.planter(g, 40, 63, 7.55, 7.95, 51, 0.35);
  b.planter(g, 40, 63, -7.95, -7.55, 71, 0.35);
}

function sauna(b: Builder) {
  const m = b.m;
  const r = ROOMS.sauna;
  const g = b.group("sauna");
  b.box(g, m.travertine, r.x0, r.x1, -0.3, 0, r.z0, r.z1, { cast: false });
  b.box(g, m.concrete, r.x0 - 0.3, r.x1 + 0.3, r.h, r.h + 0.5, r.z0 - 0.4, r.z1 + 0.8, { shell: true });
  b.box(g, m.plasterDark, r.x0 + T, r.x1 - T, r.h - 0.12, r.h, r.z0 + T, r.z1 - T, { cast: false });
  b.box(g, m.plasterDark, r.x0, r.x1, 0, r.h, r.z0, r.z0 + T, { shell: true });
  b.box(g, m.plasterDark, r.x0, r.x1, 0, r.h, r.z1 - T, r.z1, { shell: true });
  b.wallX(g, m.plasterDark, r.x0, r.z0, r.z1, r.h, true);
  b.wallX(g, m.plasterDark, r.x1 - T, r.z0, r.z1, r.h, true);
  // clerestory glazing over the garden wall
  b.curtain(g, r.x0 + 2, r.x1 - 2, 2.6, r.h - 0.1, r.z1 - T / 2, undefined, 2.4);
  b.strip(g, r.x0 + 0.6, r.x1 - 0.6, r.h - 0.15, r.h - 0.12, -7.5, -7.42);
  b.strip(g, r.x0 + 0.6, r.x1 - 0.6, r.h - 0.15, r.h - 0.12, 7.2, 7.28);
  // cedar cabin behind a frameless glass front
  const c = { x0: 73.5, x1: 82.5, z0: -7.6, z1: -3.0, h: 2.9 };
  b.box(g, m.cedar, c.x0, c.x1, 0, c.h, c.z0, c.z0 + 0.12);
  b.box(g, m.cedar, c.x0, c.x0 + 0.12, 0, c.h, c.z0, c.z1);
  b.box(g, m.cedar, c.x1 - 0.12, c.x1, 0, c.h, c.z0, c.z1);
  b.box(g, m.cedar, c.x0, c.x1, c.h - 0.1, c.h, c.z0, c.z1);
  b.box(g, m.cedar, c.x0, c.x1, 0.0, 0.08, c.z0, c.z1, { cast: false });
  const cs: [number, number, number][] = [];
  for (let x = c.x0 + 0.3; x < c.x1 - 0.2; x += 0.2) cs.push([x, c.h / 2, c.z0 + 0.15]);
  b.slats(g, m.cedar, 0.1, c.h - 0.2, 0.05, cs, 0.14);
  b.box(g, m.glassSauna, c.x0, 77.0, 0.08, 2.6, c.z1 - 0.02, c.z1 + 0.02, { cast: false, recv: false });
  b.box(g, m.glassSauna, 77.0, 78.5, 0.08, 2.5, c.z1 - 0.02, c.z1 + 0.02, { cast: false, recv: false });
  b.box(g, m.glassSauna, 78.5, c.x1, 0.08, 2.6, c.z1 - 0.02, c.z1 + 0.02, { cast: false, recv: false });
  b.cyl(g, m.brass, 78.3, 1.05, c.z1 + 0.08, 0.012, 0.012, 0.7, 10, { cast: false });
  b.box(g, m.bronze, c.x0, c.x1, 2.6, 2.9, c.z1, c.z1 + 0.04, { cast: false });
  // tiered cedar benches with 2700K under-bench glow
  b.box(g, m.cedar, c.x0 + 0.12, c.x1 - 0.12, 1.15, 1.21, c.z0 + 0.12, c.z0 + 1.0);
  b.box(g, m.cedar, c.x0 + 0.12, c.x1 - 0.12, 0.6, 0.66, c.z0 + 1.0, c.z0 + 1.7);
  b.strip(g, c.x0 + 0.3, c.x1 - 0.3, 1.0, 1.04, c.z0 + 0.14, c.z0 + 0.2);
  b.strip(g, c.x0 + 0.3, c.x1 - 0.3, 0.45, 0.49, c.z0 + 1.02, c.z0 + 1.08);
  // basalt stove with glowing amber stones
  b.box(g, m.basalt, 80.4, 81.9, 0, 0.9, c.z1 - 1.2, c.z1 - 0.3);
  for (let i = 0; i < 9; i++)
    b.sphere(
      g,
      m.ember,
      80.65 + (i % 3) * 0.4,
      0.98 + Math.floor(i / 3) * 0.06,
      c.z1 - 0.95 + Math.floor(i / 3) * 0.28,
      0.1,
      1,
    );
  b.contact(g, 81.15, c.z1 - 0.75, 1.7, 1.1);
  // dark basalt cold plunge with a stone bench
  const pl = PLUNGE;
  b.box(g, m.basalt, pl.cx - pl.w / 2, pl.cx + pl.w / 2, 0, 0.55, pl.cz - pl.d / 2, pl.cz + pl.d / 2);
  b.box(
    g,
    m.courtWater,
    pl.cx - pl.w / 2 + 0.25,
    pl.cx + pl.w / 2 - 0.25,
    0.5,
    0.53,
    pl.cz - pl.d / 2 + 0.25,
    pl.cz + pl.d / 2 - 0.25,
    {
      cast: false,
    },
  );
  b.box(g, m.travertine, 74.6, 81.4, 0, 0.46, 7.0, 7.6);
  b.contact(g, pl.cx, pl.cz, pl.w + 0.8, pl.d + 0.8);
  b.cyl(g, m.cedar, 83.4, 0.2, -2.2, 0.22, 0.2, 0.4, 24);
  b.box(g, m.linenLight, 72.2, 73.0, 0.9, 1.2, -4.0, -3.4);
  b.box(g, m.bronze, 72.0, 72.04, 0.3, 1.3, -4.2, -3.2, { cast: false });
}

function apartment(b: Builder) {
  const m = b.m;
  const r = ROOMS.apartment;
  const g = b.group("apartment");
  b.box(g, m.oak, r.x0, r.x1, -0.3, 0, r.z0, r.z1, { cast: false });
  b.box(g, m.concrete, r.x0 - 0.3, r.x1 + 0.3, r.h, r.h + 0.5, r.z0 - 0.4, r.z1 + 0.8, { shell: true });
  b.box(g, m.plaster, r.x0 + T, r.x1 - T, r.h - 0.1, r.h, r.z0 + T, r.z1 - T, { cast: false });
  b.box(g, m.plaster, r.x0, r.x1, 0, r.h, r.z0, r.z0 + T, { shell: true });
  b.wallX(g, m.plaster, r.x0, r.z0, r.z1, r.h, true);
  b.curtain(g, r.x0 + T, r.x1 - T, 0, r.h, r.z1 - T / 2, undefined, 2.4);
  // east wall: bronze-framed floor-to-ceiling sliders around an open portal onto the balcony
  const ex = r.x1 - T / 2;
  b.box(g, m.glass, ex - 0.02, ex + 0.02, 0, r.h, r.z0 + T, SLIDER.z0, { cast: false, recv: false });
  b.box(g, m.glass, ex - 0.02, ex + 0.02, 0, r.h, SLIDER.z1, r.z1 - T, { cast: false, recv: false });
  b.box(g, m.glass, ex - 0.02, ex + 0.02, SLIDER.h, r.h, SLIDER.z0, SLIDER.z1, { cast: false, recv: false });
  for (let z = r.z0 + T; z <= r.z1 - T + 0.01; z += 1.6) {
    if (z > SLIDER.z0 + 0.1 && z < SLIDER.z1 - 0.1) continue;
    b.box(g, m.bronze, ex - 0.07, ex + 0.07, 0, r.h, z - 0.05, z + 0.05, { cast: false });
  }
  for (const z of [SLIDER.z0, SLIDER.z1])
    b.box(g, m.bronze, ex - 0.08, ex + 0.08, 0, r.h, z - 0.06, z + 0.06, { cast: false });
  b.box(g, m.bronze, ex - 0.08, ex + 0.08, SLIDER.h - 0.08, SLIDER.h + 0.04, SLIDER.z0, SLIDER.z1, { cast: false });
  b.box(g, m.bronze, ex - 0.08, ex + 0.08, r.h - 0.1, r.h, r.z0 + T, r.z1 - T, { cast: false });
  // ceiling coves and recessed downlights
  for (const z of [-7.4, 7.3]) b.strip(g, r.x0 + 0.5, r.x1 - 0.5, r.h - 0.14, r.h - 0.1, z, z + 0.1);
  for (let x = r.x0 + 3; x < r.x1 - 1; x += 3.2)
    for (const z of [-4.5, 0, 4.5])
      b.cyl(g, m.warm, x, r.h - 0.1, z, 0.07, 0.07, 0.02, 14, { cast: false, recv: false });
  // kitchen: travertine island, bronze stools, linear pendant, oak wall of cabinetry
  b.box(g, m.travertine, 94.7, 99.3, 0, 0.95, -4.9, -3.5);
  b.box(g, m.travertine, 94.5, 99.5, 0.93, 0.98, -5.0, -3.4, { cast: false });
  b.box(g, m.bronze, 94.7, 99.3, 0, 0.06, -4.85, -3.55, { cast: false });
  b.contact(g, 97, -4.2, 4.8, 1.6);
  for (const x of [95.6, 97, 98.4]) {
    b.cyl(g, m.bronze, x, 0.74, -3.1, 0.2, 0.2, 0.05, 24);
    b.cyl(g, m.bronze, x, 0.37, -3.1, 0.024, 0.024, 0.74, 8);
    b.contact(g, x, -3.1, 0.5, 0.5);
  }
  b.box(g, m.bronze, 94.8, 99.2, 2.45, 2.52, -4.25, -4.15);
  b.strip(g, 94.9, 99.1, 2.43, 2.45, -4.23, -4.17);
  for (const x of [95.2, 98.8]) b.cyl(g, m.steel, x, 3.0, -4.2, 0.004, 0.004, 1.1, 4, { cast: false });
  b.box(g, m.oakSmoked, 92.3, 102.0, 0, 2.5, -7.7, -7.0);
  for (let x = 92.3; x < 102.0; x += 1.4)
    b.box(g, m.bronze, x - 0.01, x + 0.01, 0.05, 2.45, -7.0, -6.98, { cast: false });
  b.box(g, m.travertine, 92.3, 102.0, 0.88, 0.94, -7.0, -6.4);
  b.contact(g, 97, -6.9, 9, 1.2, 0.012);
  // dining: smoked oak table and six chairs
  b.box(g, m.oakSmoked, 101.9, 105.1, 0.7, 0.76, -4.2, -3.0);
  for (const [x, z] of [
    [102.1, -4.0],
    [104.9, -4.0],
    [102.1, -3.2],
    [104.9, -3.2],
  ])
    b.box(g, m.bronze, x - 0.03, x + 0.03, 0, 0.7, z - 0.03, z + 0.03, { cast: false });
  b.contact(g, 103.5, -3.6, 3.4, 1.4);
  b.cyl(g, m.charcoal, 103.5, 0.9, -3.6, 0.06, 0.08, 0.2, 18);
  for (const x of [102.5, 103.5, 104.5]) {
    chair(b, g, x, -4.65, 0);
    chair(b, g, x, -2.55, Math.PI);
  }
  // living: low modular linen sofa, stone coffee table, rug, console
  b.box(g, m.linenLight, 96.2, 102.0, 0, 0.03, 1.2, 4.2, { cast: false });
  sofa(b, g, 99, 4.7, 4.4, 1.1, Math.PI, m.linen);
  b.round(g, m.stoneDeck, 99, 0.19, 2.7, 1.7, 0.38, 0.9, 0.06);
  b.contact(g, 99, 2.7, 1.8, 1.0);
  b.cyl(g, m.stoneDeck, 96.6, 0.25, 4.6, 0.3, 0.3, 0.5, 28);
  b.box(g, m.oakSmoked, 92.4, 92.9, 0, 0.75, 1.0, 4.0);
  b.box(g, m.plasterDark, 92.35, 92.4, 1.3, 2.6, 1.2, 3.8, { cast: false });
  b.cyl(g, m.concrete, 92.9, 0.4, 6.9, 0.4, 0.32, 0.8, 24);
  b.tree(g, 92.9, 6.9, 2.9, 77);
  // balcony: stone terrace, frameless glass balustrade with slim handrail, planters, loungers
  const B = BALCONY;
  b.box(g, m.stoneDeck, B.x0, B.x1, -0.3, 0, B.z0, B.z1, { cast: false });
  b.box(g, m.concrete, B.x0, B.x1, -0.55, -0.3, B.z0, B.z1, { shell: true });
  const rail = (x0: number, x1: number, z0: number, z1: number) => {
    b.box(g, m.glass, x0, x1, 0.08, 1.05, z0, z1, { cast: false, recv: false });
    b.box(g, m.bronze, x0 - 0.02, x1 + 0.02, 1.05, 1.1, z0 - 0.02, z1 + 0.02, { cast: false });
    b.box(g, m.bronze, x0 - 0.02, x1 + 0.02, 0.02, 0.08, z0 - 0.02, z1 + 0.02, { cast: false });
  };
  rail(B.x1 - 0.04, B.x1, B.z0, B.z1);
  rail(B.x0, B.x1, B.z0, B.z0 + 0.04);
  rail(B.x0, B.x1, B.z1 - 0.04, B.z1);
  b.planter(g, 112, 116.6, 6.4, 7.7, 91, 0.6);
  b.planter(g, 112, 116.6, -7.7, -6.4, 93, 0.6);
  b.cyl(g, m.stoneDeck, 114.4, 0.24, 0.4, 0.4, 0.4, 0.48, 28);
  for (const [x, z, rot] of [
    [114.4, -1.0, 0],
    [114.4, 1.8, Math.PI],
  ] as const)
    chair(b, g, x, z, rot);
}

/* ------------------------------------------------------------------ exterior: stack, ground, landscape */

function exterior(b: Builder) {
  const m = b.m;
  const g = b.group("exterior");
  const S = STACK;
  // forecourt, paths and ground
  // dark-stone site plinth with a wide honed travertine arrival terrace, a reflective water court,
  // board-formed concrete perimeter walls and muted sage lawn beds
  b.box(g, m.plinth, -60, 160, -0.7, -0.1, -26, 136, { cast: false });
  b.box(g, m.travertineDeck, -18, 24, -0.3, -0.005, 8, 28, { cast: false });
  b.box(g, m.stoneDeck, 24, 118, -0.3, -0.005, 8.5, 14, { cast: false });
  for (const [x0, x1, z0, z1] of [
    [-60, 160, 135.5, 136],
    [-60, 160, -26, -25.5],
    [-60, -59.5, -26, 136],
    [159.5, 160, -26, 136],
  ] as const)
    b.box(g, m.concrete, x0 - 0.2, x1 + 0.2, -0.3, 0.45, z0 - 0.2, z1 + 0.2, { cast: false });
  for (const [x0, x1, z0, z1] of [
    [-59, -18.6, -25, 135],
    [24.5, 159, 15, 135],
    [-18.6, 24.5, 28.4, 135],
    [-18.6, 159, -25, -9.5],
    [119, 159, -9.5, 15],
  ] as const)
    b.box(g, m.lawn, x0, x1, -0.3, 0.04, z0, z1, { cast: false });
  // reflective water court: dark still water inside a travertine coping ring
  b.box(g, m.courtWater, 11.4, 23.4, 0.0, 0.07, 13.4, 25.4, { cast: false });
  for (const [x0, x1, z0, z1] of [
    [11.0, 23.8, 13.0, 13.4],
    [11.0, 23.8, 25.4, 25.8],
    [11.0, 11.4, 13.4, 25.4],
    [23.4, 23.8, 13.4, 25.4],
  ] as const)
    b.box(g, m.travertine, x0, x1, -0.01, 0.1, z0, z1, { cast: false });
  // lawn beds planted with ornamental grasses
  b.grasses(g, 24.5, 40, 16, 22, 0.04, 61);
  b.grasses(g, -25.6, -19, -2, 12, 0.04, 67);
  b.grasses(g, 60, 84, 24, 30, 0.04, 71);
  // residential stack: two floors of glazed apartments with cantilevered balconies
  const top = S.y0 + 0.45;
  for (let k = 0; k < S.count; k++) {
    const y0 = top + k * S.floor;
    b.box(g, m.concrete, S.x0 - 0.2, S.x1 + 0.2, y0 - 0.45, y0, S.z0 - 0.2, S.z1 + S.balcony, { shell: true });
    b.box(g, m.travertine, S.x0 - 0.2, S.x1 + 0.2, y0 - 0.45, y0 - 0.05, S.z1 + S.balcony - 0.12, S.z1 + S.balcony, {
      shell: true,
    });
    b.box(g, m.oakSmoked, S.x0 - 0.2, S.x1 + 0.2, y0 - 0.5, y0 - 0.45, S.z1 + 0.2, S.z1 + S.balcony - 0.12, {
      cast: false,
    });
    b.curtain(g, S.x0, S.x1, y0, y0 + S.floor - 0.45, S.z1 - 0.2, undefined, 2.0);
    b.box(g, m.travertine, S.x0, S.x0 + 1.6, y0, y0 + S.floor - 0.45, S.z0, S.z1, { shell: true });
    b.box(g, m.travertine, S.x1 - 1.6, S.x1, y0, y0 + S.floor - 0.45, S.z0, S.z1, { shell: true });
    b.box(g, m.plaster, S.x0, S.x1, y0, y0 + S.floor - 0.45, S.z0, S.z0 + T, { shell: true });
    // interior: warm cove light, ceiling downlights and a sofa group so the glass reads as lived-in
    b.box(g, m.oak, S.x0 + 1.6, S.x1 - 1.6, y0, y0 + 0.03, S.z0 + T, S.z1 - 0.3, { cast: false });
    b.strip(g, S.x0 + 1.8, S.x1 - 1.8, y0 + S.floor - 0.58, y0 + S.floor - 0.54, S.z1 - 1.2, S.z1 - 1.1);
    b.strip(g, S.x0 + 1.8, S.x1 - 1.8, y0 + S.floor - 0.58, y0 + S.floor - 0.54, S.z0 + 1.6, S.z0 + 1.7);
    for (let x = S.x0 + 4; x < S.x1 - 3; x += 7) {
      b.round(g, m.linen, x, y0 + 0.4, S.z1 - 2.6, 3.2, 0.75, 1.0, 0.1);
      b.round(g, m.stoneDeck, x, y0 + 0.2, S.z1 - 4.0, 1.4, 0.4, 0.8, 0.05);
    }
    // frameless glass balustrade on slim posts
    const zr = S.z1 + S.balcony - 0.08;
    b.box(g, m.glass, S.x0 - 0.2, S.x1 + 0.2, y0 + 0.05, y0 + 1.1, zr, zr + 0.04, { cast: false, recv: false });
    b.box(g, m.bronze, S.x0 - 0.2, S.x1 + 0.2, y0 + 1.1, y0 + 1.15, zr - 0.02, zr + 0.06, { cast: false });
    for (let x = S.x0; x <= S.x1 + 0.01; x += 3.125)
      b.box(g, m.bronze, x - 0.03, x + 0.03, y0, y0 + 1.1, zr - 0.02, zr + 0.06, { cast: false });
    for (const sx of [S.x0 - 0.2, S.x1 + 0.2])
      b.box(g, m.glass, sx - 0.02, sx + 0.02, y0 + 0.05, y0 + 1.1, S.z1, S.z1 + S.balcony, {
        cast: false,
        recv: false,
      });
    const floorGroup = new THREE.Group();
    floorGroup.position.y = y0;
    g.add(floorGroup);
    b.planter(floorGroup, S.x0 + 2, S.x0 + 6, S.z1 + 1.6, S.z1 + 2.2, 200 + k * 9, 0.5);
  }
  const roofY = top + S.count * S.floor;
  b.box(g, m.concrete, S.x0 - 0.5, S.x1 + 0.5, roofY - 0.45, roofY + 0.15, S.z0 - 0.5, S.z1 + 1.5, { shell: true });
  b.box(g, m.travertine, S.x0 - 0.5, S.x1 + 0.5, roofY - 0.45, roofY + 0.25, S.z1 + 1.35, S.z1 + 1.5, { shell: true });
  // landscaped planters and trees along the street front
  b.planter(g, -8, -3, 12.2, 13.4, 5, 0.5);
  b.planter(g, 4, 9, 12.2, 13.4, 15, 0.5);
  b.planter(g, 24, 38, 10.4, 11.4, 25, 0.5);
  b.planter(g, 70, 84, 10.4, 11.4, 35, 0.5);
  b.planter(g, 92, 108, 10.4, 11.4, 45, 0.5);
  for (const [x, z, h, s] of [
    [-22, 12, 7.5, 1],
    [9.5, 17, 8.2, 2],
    [28, 19, 6.6, 3],
    [46, 20, 7.2, 4],
    [62, 21, 8.0, 5],
    [90, 20, 7.4, 6],
    [-6, -14, 8, 7],
    [40, -15, 7.5, 8],
    [72, -14, 8.4, 9],
    [104, -15, 7, 10],
    [-22, -8, 7, 11],
    [120, 19, 7.6, 12],
    [124, -12, 7.2, 13],
    [26, 12.6, 6.2, 14],
    [-4, 40, 7.4, 15],
    [34, 44, 7.8, 16],
    [76, 38, 8.2, 17],
    [108, 46, 7.2, 18],
    [14, 58, 7.6, 19],
    [58, 60, 8.0, 20],
    [-10, 84, 7.2, 21],
    [118, 80, 7.8, 22],
    [28, 100, 8.2, 23],
    [96, 104, 7.4, 24],
    [4, 120, 7.8, 25],
  ] as const)
    b.tree(g, x, z, h, s * 13);
}

export type Residence = {
  root: THREE.Group;
  shell: THREE.Mesh[];
  water: THREE.Mesh | undefined;
  outlines: [number, number, number, number][];
  dispose: () => void;
};

export function buildResidence(m: Materials): Residence {
  const b = new Builder(m);
  exterior(b);
  lounge(b);
  GALLERIES.forEach((_, i) => gallery(b, i));
  gym(b);
  pool(b);
  sauna(b);
  apartment(b);
  const rooms: Room[] = Object.values(ROOMS);
  const outlines: [number, number, number, number][] = [
    ...rooms.map((r): [number, number, number, number] => [r.x0, r.x1, r.z0, r.z1]),
    ...GALLERIES.map((gl): [number, number, number, number] => [gl.x0, gl.x1, -GALLERY_HW, GALLERY_HW]),
    [STACK.x0, STACK.x1, STACK.z0, STACK.z1 + STACK.balcony],
    [POOL.x0, POOL.x1, POOL.z0, POOL.z1],
    [73.5, 82.5, -7.6, -3.0],
    [75, 81, 3.7, 6.7],
    [BALCONY.x0, BALCONY.x1, BALCONY.z0, BALCONY.z1],
  ];
  let water: THREE.Mesh | undefined;
  b.root.traverse((o) => {
    if (o.name === "pool-water" && o instanceof THREE.Mesh) water = o;
  });
  return {
    root: b.root,
    shell: b.shell,
    water,
    outlines,
    dispose: () => b.geos.forEach((g) => g.dispose()),
  };
}
