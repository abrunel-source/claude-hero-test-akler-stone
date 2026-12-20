"use client";

import { useEffect, useRef, type RefObject } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildResidence } from "@/lib/build-residence";
import { TEXTURE_TOTAL, createMaterials } from "@/lib/materials";
import {
  BUILDING_TOP,
  STOPS,
  STORIES,
  buildRig,
  clamp01,
  lightAt,
  smooth,
  stopFor,
  type StopId,
} from "@/lib/residence";

type Props = {
  wrapRef: RefObject<HTMLDivElement | null>;
  stageRef: RefObject<HTMLElement | null>;
};

/** Records a concrete failure on the stage and warns exactly once per reason. */
function reportFailure(stage: HTMLElement, attr: "data-webgl-fallback-reason" | "data-texture-error", reason: string) {
  if (stage.getAttribute(attr)) return;
  stage.setAttribute(attr, reason);
  console.warn(`[BuildingScene] ${reason}`);
}

function lineSet(points: number[], color: number, opacity: number, clip: THREE.Plane) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity, clippingPlanes: [clip] });
  return new THREE.LineSegments(geo, mat);
}

function start(host: HTMLElement, stage: HTMLElement, wrap: HTMLElement): () => void {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.createElement("canvas");
  canvas.dataset.renderer = "webgl";
  canvas.className = "absolute inset-0 h-full w-full";
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  } catch (err) {
    reportFailure(
      stage,
      "data-webgl-fallback-reason",
      `WebGL renderer creation failed: ${err instanceof Error ? err.message : String(err)}`,
    );
    return () => undefined;
  }
  host.appendChild(canvas);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.localClippingEnabled = true;

  const scene = new THREE.Scene();
  const background = new THREE.Color(0xf5f6f7);
  scene.background = background;
  scene.fog = new THREE.Fog(background, 1e5, 2e5);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  const envTarget = pmrem.fromScene(envScene, 0.04);
  scene.environment = envTarget.texture;
  envScene.dispose();
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 600);
  const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  const rig = buildRig();

  const hemi = new THREE.HemisphereLight(0xfff4e6, 0x8d8372, 1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target);
  const warmA = new THREE.PointLight(0xffd6a3, 0, 22, 2);
  const warmB = new THREE.PointLight(0xffd6a3, 0, 22, 2);
  const cabin = new THREE.PointLight(0xffa860, 0, 8, 2);
  cabin.position.set(78, 1.5, -5.3);
  scene.add(warmA, warmB, cabin);

  let textureOk = 0;
  const hooks = {
    onLoaded: (n: number) => {
      textureOk = n;
      dirty = true;
      if (n === TEXTURE_TOTAL) stage.dataset.texturesLoaded = "true";
    },
    onError: (url: string) => reportFailure(stage, "data-texture-error", `Texture failed to load: ${url}`),
  };
  let dirty = true;
  const mats = createMaterials(renderer, hooks);
  const residence = buildResidence(mats.m);
  scene.add(residence.root);

  // Ground: a large honed stone plane whose UVs are in metres so the PBR tiling stays physical.
  const groundGeo = new THREE.PlaneGeometry(900, 900);
  const guv = groundGeo.getAttribute("uv") as THREE.BufferAttribute;
  for (let i = 0; i < guv.count; i++) guv.setXY(i, guv.getX(i) * 900, guv.getY(i) * 900);
  const ground = new THREE.Mesh(groundGeo, mats.m.ground);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.32;
  ground.receiveShadow = true;
  scene.add(ground);

  // Blueprint: site grid, floorplan outlines and EdgesGeometry drafting lines on every shell mesh.
  const grid: number[] = [];
  const major: number[] = [];
  for (let x = -70; x <= 190; x += 5) (x % 25 === 0 ? major : grid).push(x, 0.01, -70, x, 0.01, 80);
  for (let z = -70; z <= 80; z += 5) (z % 25 === 0 ? major : grid).push(-70, 0.01, z, 190, 0.01, z);
  const planLines = new THREE.Group();
  planLines.add(lineSet(grid, 0x9aa3ae, 0.35, clipPlane), lineSet(major, 0x5b6470, 0.6, clipPlane));
  const outline: number[] = [];
  for (const [x0, x1, z0, z1] of residence.outlines) {
    outline.push(
      x0,
      0.03,
      z0,
      x1,
      0.03,
      z0,
      x1,
      0.03,
      z0,
      x1,
      0.03,
      z1,
      x1,
      0.03,
      z1,
      x0,
      0.03,
      z1,
      x0,
      0.03,
      z1,
      x0,
      0.03,
      z0,
    );
  }
  const plan = lineSet(outline, 0x1a1d24, 0.9, clipPlane);
  scene.add(planLines, plan);
  const edgeMat = new THREE.LineBasicMaterial({
    color: 0x1a1d24,
    transparent: true,
    opacity: 0.8,
    clippingPlanes: [clipPlane],
  });
  const edgeGeos: THREE.BufferGeometry[] = [];
  for (const mesh of residence.shell) {
    const eg = new THREE.EdgesGeometry(mesh.geometry, 25);
    edgeGeos.push(eg);
    mesh.add(new THREE.LineSegments(eg, edgeMat));
  }

  // Finished surfaces fade in as the clip plane finishes its sweep; glass and shadow quads are left alone.
  const fadable = [...mats.all, ground.material as THREE.Material].filter(
    (mat, i, arr) =>
      arr.indexOf(mat) === i && !mat.transparent && !((mat as THREE.MeshPhysicalMaterial).transmission > 0),
  );
  const transparentFlags = new Map<THREE.Material, boolean>();
  for (const mat of [...mats.all, ground.material as THREE.Material]) mat.clippingPlanes = [clipPlane];
  mats.m.contact.clippingPlanes = [clipPlane];

  let w = 1;
  let h = 1;
  const resize = () => {
    w = Math.max(1, host.clientWidth);
    h = Math.max(1, host.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(Math.max(1, Math.min(dpr, Math.sqrt(3_600_000 / (w * h)))));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = camera.aspect < 0.8 ? 68 : camera.aspect < 1.2 ? 52 : 40;
    camera.updateProjectionMatrix();
    dirty = true;
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  const bubbles = (Object.keys(STORIES) as StopId[]).map((id) => ({
    id,
    card: stage.querySelector<HTMLElement>(`[data-story-bubble="${id}"]`),
    dot: stage.querySelector<HTMLElement>(`[data-story-dot="${id}"]`),
    stop: STOPS.find((s) => s.id === id)?.p ?? 0,
    anchor: new THREE.Vector3(...(STORIES[id]?.anchor ?? [0, 0, 0])),
  }));
  const railButtons = Array.from(stage.querySelectorAll<HTMLElement>("[data-chapter-rail] [data-stop]"));
  const railEl = stage.querySelector<HTMLElement>("[data-chapter-rail]");
  const unitsEl = stage.querySelector<HTMLElement>("[data-units]");

  const rawProgress = () => {
    const rect = wrap.getBoundingClientRect();
    return clamp01(-rect.top / Math.max(1, rect.height - stage.offsetHeight));
  };

  const pos = new THREE.Vector3();
  const look = new THREE.Vector3();
  const pt = new THREE.Vector3();
  const sunTarget = new THREE.Vector3();
  let sp = rawProgress();
  let lastKey = "";
  let lastStop = "";
  let lastReadout = "";
  let lastWater = 0;
  let last = performance.now();
  let raf = 0;
  let rendered = false;

  const render = (p: number) => {
    const L = lightAt(p);
    background.copy(L.bg);
    const fog = scene.fog as THREE.Fog;
    fog.color.copy(L.bg);
    fog.near = L.fog > 0.02 ? 70 / L.fog : 1e5;
    fog.far = L.fog > 0.02 ? 420 / L.fog : 2e5;
    hemi.intensity = L.hemi;
    scene.environmentIntensity = L.env;
    renderer.toneMappingExposure = L.exposure;

    // clip plane sweep 0 -> 0.10, finished surfaces crossfade 0.07 -> 0.135
    const grow = smooth(0, 0.1, p);
    clipPlane.constant = p >= 0.1 ? 1000 : BUILDING_TOP * 1.02 * grow;
    const fade = smooth(0.07, 0.135, p);
    for (const mat of fadable) {
      const wantTransparent = fade < 0.999;
      if (transparentFlags.get(mat) !== wantTransparent) {
        transparentFlags.set(mat, wantTransparent);
        mat.transparent = wantTransparent;
        mat.needsUpdate = true;
      }
      mat.opacity = Math.max(0.001, fade);
    }
    ground.visible = fade > 0.01;
    const wire = 1 - smooth(0.1, 0.15, p);
    edgeMat.opacity = 0.8 * wire;
    planLines.visible = wire > 0.01;
    (planLines.children as THREE.LineSegments[]).forEach(
      (l, i) => ((l.material as THREE.LineBasicMaterial).opacity = (i ? 0.6 : 0.35) * wire),
    );
    (plan.material as THREE.LineBasicMaterial).opacity = 0.9 * (1 - smooth(0.12, 0.16, p));

    rig.at(p, pos, look);
    const widen =
      camera.aspect < 1
        ? Math.max(1 - smooth(0.2, 0.26, p), smooth(0.93, 0.96, p)) * (1 / camera.aspect - 1) * 0.28
        : 0;
    if (widen > 0)
      pos
        .sub(look)
        .multiplyScalar(1 + widen)
        .add(look);
    camera.position.copy(pos);
    camera.lookAt(look);
    camera.updateMatrixWorld();

    const outdoor = p < 0.23 || p > 0.93;
    sunTarget.copy(outdoor ? pt.set(40, 0, 0) : look);
    const span = outdoor ? 88 : 26;
    sun.target.position.copy(sunTarget);
    sun.position.copy(sunTarget).addScaledVector(L.sunDir, 90);
    sun.color.copy(L.sunColor);
    sun.intensity = L.sun * (p < 0.1 ? 0.8 : 1);
    const cam = sun.shadow.camera;
    if (cam.right !== span) {
      cam.left = -span;
      cam.right = span;
      cam.top = span;
      cam.bottom = -span;
      cam.far = 220;
      cam.updateProjectionMatrix();
    }
    sun.target.updateMatrixWorld();

    // warm 2700K architectural light follows the camera through the rooms
    const wy = Math.min(3.1, 2.8 + Math.max(0, pos.y - 1.7));
    warmA.position.set(pos.x + 0.5, wy, THREE.MathUtils.clamp(pos.z, -3, 3) * 0.4);
    warmB.position.set(pos.x + 6, wy, THREE.MathUtils.clamp(look.z, -5, 3) * 0.5);
    warmA.intensity = L.warm;
    warmB.intensity = L.warm * 0.8;
    cabin.intensity = 9 * smooth(0.6, 0.68, p) * (1 - smooth(0.76, 0.8, p));

    renderer.render(scene, camera);
    rendered = true;
    stage.dataset.sceneReady = "true";
  };

  const overlays = (p: number) => {
    stage.style.setProperty("--headline-o", (1 - smooth(0.02, 0.07, p)).toFixed(3));
    stage.style.setProperty("--rail", `${(p * 100).toFixed(1)}%`);
    const vw = w;
    const vh = h;
    for (const b of bubbles) {
      if (!b.card || !b.dot) continue;
      const o = smooth(b.stop - 0.07, b.stop - 0.03, p) * (1 - smooth(b.stop + 0.035, b.stop + 0.075, p));
      pt.copy(b.anchor).project(camera);
      const behind = pt.z > 1;
      const px = Math.min(vw - 28, Math.max(28, (pt.x * 0.5 + 0.5) * vw));
      const py = Math.min(vh * 0.62, Math.max(vh * 0.2, (-pt.y * 0.5 + 0.5) * vh));
      const vis = behind ? 0 : o;
      b.dot.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
      b.dot.style.opacity = vis.toFixed(3);
      b.card.style.opacity = vis.toFixed(3);
      b.card.style.visibility = vis < 0.02 ? "hidden" : "visible";
      if (vw >= 640) {
        const cw = b.card.offsetWidth || 300;
        const ch = b.card.offsetHeight || 170;
        const cx = Math.min(vw - cw - 20, Math.max(20, px + 30 > vw - cw - 20 ? px - cw - 30 : px + 30));
        const cy = Math.min(vh - ch - 90, Math.max(86, py - ch / 2));
        b.card.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
      } else {
        b.card.style.transform = "none";
      }
    }
    if (unitsEl) {
      const u = smooth(0.91, 0.955, p);
      unitsEl.style.opacity = u.toFixed(3);
      unitsEl.style.visibility = u < 0.02 ? "hidden" : "visible";
    }
  };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    const raw = rawProgress();
    sp = reduced ? raw : sp + (raw - sp) * (1 - Math.exp(-dt * 6));
    if (Math.abs(raw - sp) < 0.0004) sp = raw;

    const id = stopFor(sp);
    const readout = sp.toFixed(2);
    if (readout !== lastReadout) {
      lastReadout = readout;
      stage.dataset.scrollProgress = readout;
    }
    if (id !== lastStop) {
      lastStop = id;
      stage.dataset.activeStop = id;
      railButtons.forEach((btn) => {
        if (btn.dataset.stop === id) btn.setAttribute("aria-current", "true");
        else btn.removeAttribute("aria-current");
      });
      railEl?.style.setProperty("--rail", `${(sp * 100).toFixed(1)}%`);
    }
    const inPool = sp > 0.46 && sp < 0.68;
    if (inPool && now - lastWater > 60 && !reduced) {
      lastWater = now;
      mats.ripple.offset.x = (mats.ripple.offset.x + 0.0016) % 1;
      mats.ripple.offset.y = (mats.ripple.offset.y + 0.0008) % 1;
      dirty = true;
    }
    const key = `${sp.toFixed(4)}|${w}x${h}|${textureOk}`;
    if (!dirty && key === lastKey && rendered) return;
    lastKey = key;
    dirty = false;
    render(sp);
    overlays(sp);
  };
  raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    edgeGeos.forEach((g) => g.dispose());
    edgeMat.dispose();
    [...planLines.children, plan].forEach((l) => {
      (l as THREE.LineSegments).geometry.dispose();
      ((l as THREE.LineSegments).material as THREE.Material).dispose();
    });
    groundGeo.dispose();
    residence.dispose();
    mats.dispose();
    envTarget.dispose();
    renderer.dispose();
    canvas.remove();
  };
}

export default function BuildingScene({ wrapRef, stageRef }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    const stage = stageRef.current;
    const wrap = wrapRef.current;
    if (!host || !stage || !wrap) return;
    return start(host, stage, wrap);
  }, [stageRef, wrapRef]);

  return (
    <div
      ref={hostRef}
      className="pointer-events-none absolute inset-0 touch-pan-y"
      style={{ touchAction: "pan-y" }}
      aria-hidden="true"
      data-testid="building-scene"
    />
  );
}
