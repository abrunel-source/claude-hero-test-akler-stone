"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { COLORS, ELEV_K, buildCity, framing, type City } from "@/lib/city";

const BASE_ANGLE = 0.55;
const SPIN = 0.045; // radians per second

function lineMesh(points: number[], color: string, opacity = 1) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  const mat = new THREE.LineBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
  });
  return new THREE.LineSegments(geo, mat);
}

function buildGroup(city: City) {
  const group = new THREE.Group();
  const fillMat = new THREE.MeshBasicMaterial({
    color: COLORS.fill,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });

  group.add(lineMesh(city.ground, COLORS.ground, 0.8));
  group.add(lineMesh(city.street, COLORS.secondary, 0.7));
  group.add(lineMesh(city.lamps, COLORS.primary));

  for (const part of city.parts) {
    const f = part.fill;
    if (part.solid) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(f.w * 0.996, f.h * 0.996, f.d * 0.996), fillMat);
      box.position.set(f.cx, f.h / 2, f.cz);
      group.add(box);
    }
    group.add(lineMesh(part.secondary, COLORS.secondary, 0.9));
    group.add(lineMesh(part.primary, COLORS.primary));
  }
  return group;
}

function disposeGroup(group: THREE.Group) {
  group.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mat = (m as { material?: THREE.Material | THREE.Material[] }).material;
    if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
    else if (mat) mat.dispose();
  });
}

type Controls = { stop: () => void };

/** Returns the controls, or a concrete string reason when WebGL cannot start. */
function startWebGL(host: HTMLElement, city: City, reduced: boolean): Controls | string {
  const canvas = document.createElement("canvas");
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });
  } catch (err) {
    return `WebGL renderer creation failed: ${err instanceof Error ? err.message : String(err)}`;
  }
  if (!renderer.getContext()) {
    renderer.dispose();
    return "WebGL context unavailable";
  }

  canvas.dataset.renderer = "webgl";
  canvas.className = "absolute inset-0 h-full w-full";
  host.appendChild(canvas);

  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -100, 100);
  const dist = 20;
  camera.position.set(dist, dist * ELEV_K, dist);

  const group = buildGroup(city);
  scene.add(group);

  let w = 1;
  let h = 1;
  const resize = () => {
    w = Math.max(1, host.clientWidth);
    h = Math.max(1, host.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    const fr = framing(w, h);
    camera.left = -fr.halfW;
    camera.right = fr.halfW;
    camera.top = fr.halfH;
    camera.bottom = -fr.halfH;
    camera.lookAt(0, fr.targetY, 0);
    camera.updateProjectionMatrix();
    camera.setViewOffset(w, h, -fr.shiftX * w, -fr.shiftY * h, w, h);
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  const target = { x: 0, y: 0 };
  const cur = { x: 0, y: 0 };
  const onMove = (e: PointerEvent) => {
    target.x = (e.clientX / window.innerWidth - 0.5) * 2;
    target.y = (e.clientY / window.innerHeight - 0.5) * 2;
  };
  window.addEventListener("pointermove", onMove, { passive: true });

  let raf = 0;
  let last = performance.now();
  let spin = 0;
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!reduced && !document.hidden) spin += dt * SPIN;
    cur.x += (target.x - cur.x) * Math.min(1, dt * 3);
    cur.y += (target.y - cur.y) * Math.min(1, dt * 3);
    group.rotation.y = BASE_ANGLE + spin + (reduced ? 0 : cur.x * 0.18);
    group.rotation.x = reduced ? 0 : cur.y * 0.03;
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  return {
    stop: () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      disposeGroup(group);
      renderer.dispose();
      canvas.remove();
    },
  };
}

/** Clean 2D isometric renderer used when WebGL is unavailable. */
function start2D(host: HTMLElement, city: City, reduced: boolean, fallbackReason: string): Controls {
  const canvas = document.createElement("canvas");
  canvas.dataset.renderer = "canvas2d";
  canvas.dataset.webglFallbackReason = fallbackReason;
  console.warn(`[CityScene] Falling back to the 2D canvas renderer. ${fallbackReason}`);
  canvas.className = "absolute inset-0 h-full w-full";
  host.appendChild(canvas);
  const ctx = canvas.getContext("2d");

  let w = 1;
  let h = 1;
  let dpr = 1;
  const resize = () => {
    w = Math.max(1, host.clientWidth);
    h = Math.max(1, host.clientHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  const target = { x: 0 };
  const cur = { x: 0 };
  const onMove = (e: PointerEvent) => {
    target.x = (e.clientX / window.innerWidth - 0.5) * 2;
  };
  window.addEventListener("pointermove", onMove, { passive: true });

  const S2 = Math.SQRT1_2;
  const UN = 1 / Math.sqrt(2 * ELEV_K * ELEV_K + 4);

  let raf = 0;
  let last = performance.now();
  let spin = 0;
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!reduced && !document.hidden) spin += dt * SPIN;
    cur.x += (target.x - cur.x) * Math.min(1, dt * 3);
    const a = BASE_ANGLE + spin + (reduced ? 0 : cur.x * 0.18);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const fr = framing(w, h);
    const k = (h * dpr) / (2 * fr.halfH);
    const ox = (w * dpr) / 2 + fr.shiftX * w * dpr;
    const oy = (h * dpr) / 2 + fr.shiftY * h * dpr;
    const ty = 2 * fr.targetY * UN;

    const proj = (x: number, y: number, z: number): [number, number] => {
      const rx = x * ca + z * sa;
      const rz = -x * sa + z * ca;
      const sx = (rx - rz) * S2;
      const sy = (-ELEV_K * rx + 2 * y - ELEV_K * rz) * UN - ty;
      return [ox + sx * k, oy - sy * k];
    };
    const depth = (x: number, z: number) => x * ca + z * sa + (-x * sa + z * ca);

    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.lineWidth = Math.max(1, dpr);
      ctx.lineJoin = "round";

      const strokeLines = (pts: number[], color: string, alpha = 1) => {
        ctx.strokeStyle = color;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        for (let i = 0; i < pts.length; i += 6) {
          const [x1, y1] = proj(pts[i], pts[i + 1], pts[i + 2]);
          const [x2, y2] = proj(pts[i + 3], pts[i + 4], pts[i + 5]);
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      };

      strokeLines(city.ground, COLORS.ground, 0.8);
      strokeLines(city.street, COLORS.secondary, 0.7);

      const order = [...city.parts].sort((p, q) => depth(p.fill.cx, p.fill.cz) - depth(q.fill.cx, q.fill.cz));
      for (const part of order) {
        const f = part.fill;
        if (part.solid) {
          const x0 = f.cx - f.w / 2;
          const x1 = f.cx + f.w / 2;
          const z0 = f.cz - f.d / 2;
          const z1 = f.cz + f.d / 2;
          ctx.fillStyle = COLORS.fill;
          const poly = (pts: [number, number, number][]) => {
            ctx.beginPath();
            pts.forEach(([x, y, z], i) => {
              const [px, py] = proj(x, y, z);
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            });
            ctx.closePath();
            ctx.fill();
          };
          // Silhouette: bottom and top rectangles plus the four sides.
          poly([
            [x0, f.h, z0],
            [x1, f.h, z0],
            [x1, f.h, z1],
            [x0, f.h, z1],
          ]);
          poly([
            [x0, 0, z0],
            [x1, 0, z0],
            [x1, f.h, z0],
            [x0, f.h, z0],
          ]);
          poly([
            [x1, 0, z0],
            [x1, 0, z1],
            [x1, f.h, z1],
            [x1, f.h, z0],
          ]);
          poly([
            [x1, 0, z1],
            [x0, 0, z1],
            [x0, f.h, z1],
            [x1, f.h, z1],
          ]);
          poly([
            [x0, 0, z1],
            [x0, 0, z0],
            [x0, f.h, z0],
            [x0, f.h, z1],
          ]);
        }
        strokeLines(part.secondary, COLORS.secondary, 0.9);
        strokeLines(part.primary, COLORS.primary);
      }
      strokeLines(city.lamps, COLORS.primary);
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  return {
    stop: () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      canvas.remove();
    },
  };
}

export default function CityScene() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const city = buildCity();
    const started = startWebGL(host, city, reduced);
    const controls = typeof started === "string" ? start2D(host, city, reduced, started) : started;
    return () => controls.stop();
  }, []);

  return (
    <div ref={hostRef} className="pointer-events-none absolute inset-0" aria-hidden="true" data-testid="city-scene" />
  );
}
