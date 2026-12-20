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
  fovScaleAt,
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

function lineSet(points: number[], color: number, opacity: number, clip?: THREE.Plane) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity, clippingPlanes: clip ? [clip] : [] });
  return new THREE.LineSegments(geo, mat);
}

/** Flat drafting bands lying on the plan: each segment becomes a quad `width` metres wide at height y. */
function ribbons(segs: [number, number, number, number, number][], y: number, color: number, opacity: number) {
  const pos: number[] = [];
  for (const [x0, z0, x1, z1, width] of segs) {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz) || 1;
    const nx = (-dz / len) * (width / 2);
    const nz = (dx / len) * (width / 2);
    // extend each band by half its width so corners meet cleanly
    const ex = (dx / len) * (width / 2);
    const ez = (dz / len) * (width / 2);
    const a = [x0 - ex + nx, y, z0 - ez + nz];
    const b = [x1 + ex + nx, y, z1 + ez + nz];
    const c = [x1 + ex - nx, y, z1 + ez - nz];
    const d = [x0 - ex - nx, y, z0 - ez - nz];
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  return new THREE.Mesh(geo, mat);
}

const SKY_VERT = `varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const SKY_FRAG = `uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uGZenith;
uniform vec3 uGMid;
uniform vec3 uGHorizon;
uniform vec3 uBg;
uniform vec3 uSun;
uniform float uMix;
uniform float uFade;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, 0.0, 1.0);
  float s = max(dot(d, normalize(uSun)), 0.0);
  vec3 day = mix(uHorizon, uZenith, pow(h, 0.5));
  day += vec3(1.0, 0.95, 0.85) * (pow(s, 6.0) * 0.08 + pow(s, 48.0) * 0.16);
  vec3 gold = mix(uGHorizon, uGMid, smoothstep(0.0, 0.32, h));
  gold = mix(gold, uGZenith, smoothstep(0.22, 0.85, h));
  vec2 fd = normalize(d.xz + vec2(0.0001));
  float glow = pow(max(dot(fd, normalize(vec2(-0.35, -0.94))), 0.0), 5.0) * (1.0 - smoothstep(0.0, 0.5, h));
  gold += vec3(1.0, 0.78, 0.5) * glow * 0.3;
  gold += vec3(1.0, 0.85, 0.6) * (smoothstep(0.9975, 0.9996, s) * 0.5 + pow(s, 20.0) * 0.18);
  vec3 col = mix(day, gold, uMix);
  col = mix(uBg, col, uFade);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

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
  scene.fog = new THREE.FogExp2(background, 0);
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
  const glowC = new THREE.PointLight(0xffc680, 0, 34, 2);
  glowC.position.set(54, 3.4, 0);
  scene.add(warmA, warmB, cabin, glowC);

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

  // Sky dome: a BackSide sphere with a gradient shader, re-centred on the camera every frame.
  const skyGeo = new THREE.SphereGeometry(240, 32, 24);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthTest: false,
    depthWrite: false,
    fog: false,
    uniforms: {
      uZenith: { value: new THREE.Color("#9FB4C9") },
      uHorizon: { value: new THREE.Color("#E8E6E1") },
      uGZenith: { value: new THREE.Color("#3E4B63") },
      uGMid: { value: new THREE.Color("#C98C6B") },
      uGHorizon: { value: new THREE.Color("#F2C894") },
      uBg: { value: new THREE.Color(0xf5f6f7) },
      uSun: { value: new THREE.Vector3(-0.5, 0.72, 0.62) },
      uMix: { value: 0 },
      uFade: { value: 0 },
    },
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.renderOrder = -1000;
  sky.frustumCulled = false;
  scene.add(sky);

  // Blueprint: unclipped drafting sheet (grid, crisp plan bands, dimension ticks) plus EdgesGeometry lines on every shell mesh.
  const grid: number[] = [];
  const major: number[] = [];
  for (let x = -70; x <= 190; x += 5) (x % 25 === 0 ? major : grid).push(x, 0.02, -70, x, 0.02, 80);
  for (let z = -70; z <= 80; z += 5) (z % 25 === 0 ? major : grid).push(-70, 0.02, z, 190, 0.02, z);
  const planLines = new THREE.Group();
  planLines.add(lineSet(grid, 0x8c96a2, 0.5), lineSet(major, 0x4b5560, 0.85));
  const bands: [number, number, number, number, number][] = [];
  const thin: [number, number, number, number, number][] = [];
  const ticks: number[] = [];
  residence.outlines.forEach(([x0, x1, z0, z1], i) => {
    const w = i < 10 ? 0.55 : 0.3;
    const out = i < 10 ? bands : thin;
    out.push([x0, z0, x1, z0, w], [x1, z0, x1, z1, w], [x1, z1, x0, z1, w], [x0, z1, x0, z0, w]);
    if (i < 10)
      for (const [cx, cz] of [
        [x0, z0],
        [x1, z0],
        [x1, z1],
        [x0, z1],
      ])
        ticks.push(cx - 1.6, 0.04, cz, cx + 1.6, 0.04, cz, cx, 0.04, cz - 1.6, cx, 0.04, cz + 1.6);
  });
  // dimension string along the street front with a tick at every room and gallery boundary
  const dimZ = 22;
  const dimX = [...new Set(residence.outlines.slice(0, 9).flatMap(([x0, x1]) => [x0, x1]))].sort((a, b) => a - b);
  const dims: [number, number, number, number, number][] = [[dimX[0], dimZ, dimX[dimX.length - 1], dimZ, 0.22]];
  const ext: number[] = [];
  for (const x of dimX) {
    dims.push([x, dimZ - 1.2, x, dimZ + 1.2, 0.22]);
    ext.push(x, 0.04, 10, x, 0.04, dimZ - 1.2);
  }
  const planBands = ribbons(bands, 0.04, 0x1a1d24, 0.92);
  const planThin = ribbons([...thin, ...dims], 0.04, 0x1a1d24, 0.92);
  const planTicks = lineSet([...ticks, ...ext], 0x1a1d24, 0.92);
  const plan = new THREE.Group();
  plan.add(planBands, planThin, planTicks);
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
  let baseFov = 40;
  const resize = () => {
    w = Math.max(1, host.clientWidth);
    h = Math.max(1, host.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(Math.max(1, Math.min(dpr, Math.sqrt(3_600_000 / (w * h)))));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    baseFov = camera.aspect < 0.8 ? 68 : camera.aspect < 1.2 ? 52 : 40;
    camera.fov = baseFov;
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
    const fog = scene.fog as THREE.FogExp2;
    fog.color.copy(L.bg);
    fog.density = L.fog > 0.02 ? 0.0046 * L.fog : 0;
    hemi.intensity = L.hemi;
    scene.environmentIntensity = L.env;
    renderer.toneMappingExposure = L.exposure;

    // clip plane sweep 0 -> 0.10, finished surfaces crossfade 0.07 -> 0.135
    const grow = smooth(0, 0.1, p);
    clipPlane.constant = p >= 0.1 ? 1000 : 0.06 + BUILDING_TOP * 1.02 * grow;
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
    mats.m.contact.opacity = 0.55 * fade;
    const wire = 1 - smooth(0.1, 0.15, p);
    edgeMat.opacity = 0.8 * wire;
    planLines.visible = wire > 0.01;
    (planLines.children as THREE.LineSegments[]).forEach(
      (l, i) => ((l.material as THREE.LineBasicMaterial).opacity = (i ? 0.85 : 0.5) * wire),
    );
    const planFade = 1 - smooth(0.12, 0.16, p);
    plan.visible = planFade > 0.01;
    (plan.children as THREE.Mesh[]).forEach((o) => ((o.material as THREE.Material).opacity = 0.92 * planFade));

    // sky dome: fades in with the finished surfaces and warms into golden hour for the finale
    const gold = smooth(0.85, 1, p);
    sky.visible = fade > 0.01;
    skyMat.uniforms.uMix.value = gold;
    skyMat.uniforms.uFade.value = fade;
    (skyMat.uniforms.uBg.value as THREE.Color).copy(L.bg);
    (skyMat.uniforms.uSun.value as THREE.Vector3).copy(L.sunDir);

    rig.at(p, pos, look);
    camera.fov = baseFov * (1 + (fovScaleAt(p) - 1) * (camera.aspect >= 0.8 ? 1 : 0.25));
    camera.updateProjectionMatrix();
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
    sky.position.copy(pos);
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
    // finale: the warm lights leave the camera and glow from inside the lounge, pool hall and apartment
    const park = smooth(0.9, 0.95, p);
    const glowK = smooth(0.93, 0.97, p);
    warmA.position.lerp(pt.set(2, 3.4, -1), park);
    warmB.position.lerp(pt.set(100, 2.8, 0), park);
    warmA.intensity = L.warm * (1 - glowK) + 34 * glowK;
    warmB.intensity = L.warm * 0.8 * (1 - glowK) + 30 * glowK;
    glowC.intensity = 34 * glowK;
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
        // pinned to the lower-left so the room's hero furniture stays clear of the card
        const ch = b.card.offsetHeight || 170;
        const cy = Math.max(86, vh - ch - 96);
        b.card.style.transform = `translate3d(28px, ${cy.toFixed(1)}px, 0)`;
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
    [...planLines.children, ...plan.children].forEach((l) => {
      (l as THREE.LineSegments).geometry.dispose();
      ((l as THREE.LineSegments).material as THREE.Material).dispose();
    });
    skyGeo.dispose();
    skyMat.dispose();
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
