"use client";

import { useEffect, useRef, type RefObject } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import {
  CALLOUTS,
  CAMERA_PATH,
  LOOK_PATH,
  MODEL_URL,
  SPAN,
  STAGE_LABELS,
  clamp01,
  clipFraction,
  fillOpacity,
  gridSegments,
  smooth,
  stageFor,
} from "@/lib/building";

type Props = {
  wrapRef: RefObject<HTMLDivElement | null>;
  stageRef: RefObject<HTMLElement | null>;
};

function lines(points: number[], color: number, opacity: number) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  return new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
}

/** Records a concrete failure on the stage and warns exactly once. */
function reportFailure(stage: HTMLElement, attr: "data-webgl-fallback-reason" | "data-model-error", reason: string) {
  stage.setAttribute(attr, reason);
  console.warn(`[BuildingScene] ${reason}`);
}

function start(host: HTMLElement, stage: HTMLElement, wrap: HTMLElement): () => void {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.createElement("canvas");
  canvas.dataset.renderer = "webgl";
  canvas.className = "absolute inset-0 h-full w-full";
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch (err) {
    reportFailure(
      stage,
      "data-webgl-fallback-reason",
      `WebGL renderer creation failed: ${err instanceof Error ? err.message : String(err)}`,
    );
    return () => undefined;
  }
  host.appendChild(canvas);
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 200);
  const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xc9d0d9, 1.25));
  const sun = new THREE.DirectionalLight(0xffffff, 1.7);
  sun.position.set(9, 15, 11);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -14;
  sun.shadow.camera.right = 14;
  sun.shadow.camera.top = 14;
  sun.shadow.camera.bottom = -14;
  sun.shadow.camera.far = 50;
  sun.shadow.bias = -0.0004;
  scene.add(sun);
  const warm = new THREE.PointLight(0xffc98a, 0, 20, 1.4);
  warm.position.set(0, 2.1, 0);
  scene.add(warm);

  // Blueprint site grid, ground shadow receiver and the glowing section cut.
  const grid = gridSegments(17);
  const siteGroup = new THREE.Group();
  siteGroup.add(lines(grid.minor, 0x9aa3ae, 0.32));
  siteGroup.add(lines(grid.major, 0x5b6470, 0.55));
  siteGroup.add(lines(grid.axes, 0x1a1d24, 0.85));
  siteGroup.add(lines(grid.ticks, 0x1a1d24, 0.7));
  scene.add(siteGroup);
  const shadowMat = new THREE.ShadowMaterial({ color: 0x1a1d24, opacity: 0, transparent: true });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), shadowMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.003;
  ground.receiveShadow = true;
  scene.add(ground);

  const cutGroup = new THREE.Group();
  const cutW = SPAN + 0.6;
  const cutD = (SPAN * 55.81) / 73.34 + 0.6;
  const cutFill = new THREE.Mesh(
    new THREE.PlaneGeometry(cutW, cutD),
    new THREE.MeshBasicMaterial({
      color: 0xe0a458,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
  );
  cutFill.rotation.x = -Math.PI / 2;
  const outline = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-cutW / 2, 0, -cutD / 2),
      new THREE.Vector3(cutW / 2, 0, -cutD / 2),
      new THREE.Vector3(cutW / 2, 0, cutD / 2),
      new THREE.Vector3(-cutW / 2, 0, cutD / 2),
    ]),
    new THREE.LineBasicMaterial({ color: 0xc9822b, transparent: true, opacity: 0 }),
  );
  cutGroup.add(cutFill, outline);
  scene.add(cutGroup);

  const fillMat = new THREE.MeshStandardMaterial({
    color: 0xe8ebef,
    roughness: 0.78,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
    transparent: true,
    opacity: 0.12,
    side: THREE.DoubleSide,
    clippingPlanes: [clipPlane],
    clipShadows: true,
  });
  const edgeMat = new THREE.LineBasicMaterial({
    color: 0x1a1d24,
    transparent: true,
    opacity: 0.72,
    clippingPlanes: [clipPlane],
  });

  let buildingHeight = 4.6;
  let disposed = false;
  let timer = 0;
  const modelGeometries: THREE.BufferGeometry[] = [];

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  loader.load(
    MODEL_URL,
    (gltf) => {
      if (disposed) return;
      const model = gltf.scene;
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const s = SPAN / size.x;
      const root = new THREE.Group();
      root.add(model);
      root.scale.setScalar(s);
      root.position.set(-center.x * s, -box.min.y * s, -center.z * s);
      buildingHeight = size.y * s;

      const meshes: THREE.Mesh[] = [];
      model.traverse((obj) => {
        if (obj instanceof THREE.Mesh) meshes.push(obj);
      });
      for (const mesh of meshes) {
        mesh.material = fillMat;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (!mesh.geometry.getAttribute("normal")) mesh.geometry.computeVertexNormals();
        modelGeometries.push(mesh.geometry);
      }
      scene.add(root);
      dirty = true;

      // Edge extraction is heavy on 237k triangles: yield once so the first frame paints first.
      timer = window.setTimeout(() => {
        if (disposed) return;
        for (const mesh of meshes) {
          const edges = new THREE.EdgesGeometry(mesh.geometry, 20);
          modelGeometries.push(edges);
          mesh.add(new THREE.LineSegments(edges, edgeMat));
        }
        stage.dataset.modelLoaded = "true";
        dirty = true;
      }, 60);
    },
    undefined,
    (err) => {
      if (disposed) return;
      reportFailure(
        stage,
        "data-model-error",
        `Building model failed to load: ${err instanceof Error ? err.message : String(err)}`,
      );
    },
  );

  let w = 1;
  let h = 1;
  let dirty = true;
  const pins = Array.from(stage.querySelectorAll<HTMLElement>("[data-callout-pin]"));
  const pinSize = pins.map(() => ({ w: 150, h: 28 }));
  const labelEl = stage.querySelector<HTMLElement>("[data-stage-label]");
  const railEl = stage.querySelector<HTMLElement>("[data-stage-rail]");

  const resize = () => {
    w = Math.max(1, host.clientWidth);
    h = Math.max(1, host.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const capped = Math.min(dpr, Math.sqrt(4_200_000 / (w * h)));
    renderer.setPixelRatio(Math.max(1, capped));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    pins.forEach((pin, i) => {
      pinSize[i] = { w: pin.offsetWidth, h: pin.offsetHeight };
    });
    dirty = true;
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  const target = { x: 0, y: 0 };
  const cur = { x: 0, y: 0 };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    target.x = (e.clientX / window.innerWidth - 0.5) * 2;
    target.y = (e.clientY / window.innerHeight - 0.5) * 2;
  };
  if (!reduced) window.addEventListener("pointermove", onMove, { passive: true });

  const rawProgress = () => {
    const rect = wrap.getBoundingClientRect();
    const range = Math.max(1, rect.height - stage.offsetHeight);
    return clamp01(-rect.top / range);
  };

  const lookAt = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const point = new THREE.Vector3();
  let sp = rawProgress();
  let lastKey = "";
  let lastStage = 0;
  let lastReadout = "";
  let last = performance.now();
  let raf = 0;

  const update = (p: number) => {
    const clipY = buildingHeight * clipFraction(p);
    clipPlane.constant = clipY;
    const opacity = fillOpacity(p);
    fillMat.opacity = opacity;
    warm.intensity = 14 * smooth(0.6, 0.8, p);
    shadowMat.opacity = 0.3 * smooth(0.6, 0.8, p);
    const cutOpacity = 1 - smooth(0.58, 0.68, p);
    cutGroup.position.y = Math.min(clipY, buildingHeight * 1.01) + 0.004;
    cutGroup.visible = cutOpacity > 0.001;
    cutFill.material.opacity = 0.1 * cutOpacity;
    outline.material.opacity = 0.9 * cutOpacity;

    CAMERA_PATH.getPoint(p, pos);
    LOOK_PATH.getPoint(p, lookAt);
    // Portrait screens pull the camera back so the full 18 unit span stays inside the frame.
    const widen = camera.aspect < 1.2 ? 1 + (1.2 / camera.aspect - 1) * 0.5 : 1;
    pos.sub(lookAt).multiplyScalar(widen).add(lookAt);
    pos.x += cur.x * 0.55;
    pos.y -= cur.y * 0.18;
    camera.position.copy(pos);
    camera.lookAt(lookAt);
    camera.updateMatrixWorld();

    const pinOpacity = smooth(0.58, 0.68, p) * (1 - smooth(0.92, 0.98, p));
    pins.forEach((pin, i) => {
      const [ax, ay, az] = CALLOUTS[i].anchor;
      point.set(ax, ay, az).project(camera);
      const behind = point.z > 1;
      const px = (point.x * 0.5 + 0.5) * w;
      const py = (-point.y * 0.5 + 0.5) * h;
      const x = Math.min(w - pinSize[i].w - 28, Math.max(12, px));
      const y = Math.min(h * 0.58, Math.max(h * 0.16, py));
      pin.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      pin.style.opacity = behind ? "0" : pinOpacity.toFixed(3);
    });
  };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    const raw = rawProgress();
    sp = reduced ? raw : sp + (raw - sp) * (1 - Math.exp(-dt * 5.5));
    if (Math.abs(raw - sp) < 0.0005) sp = raw;
    cur.x += (target.x - cur.x) * Math.min(1, dt * 3);
    cur.y += (target.y - cur.y) * Math.min(1, dt * 3);

    const id = stageFor(sp);
    const readout = sp.toFixed(2);
    if (readout !== lastReadout) {
      lastReadout = readout;
      stage.dataset.scrollProgress = readout;
      railEl?.style.setProperty("--rail", `${(sp * 100).toFixed(1)}%`);
    }
    if (id !== lastStage) {
      lastStage = id;
      stage.dataset.scrollStage = `stage-${id}`;
      if (labelEl) labelEl.textContent = STAGE_LABELS[id];
    }
    stage.style.setProperty("--headline-o", (1 - smooth(0.5, 0.62, sp)).toFixed(3));
    stage.style.setProperty("--thesis-o", smooth(0.58, 0.68, sp).toFixed(3));
    stage.style.setProperty("--cue-o", (1 - smooth(0.0, 0.04, sp)).toFixed(3));

    const key = `${sp.toFixed(4)}|${cur.x.toFixed(3)}|${cur.y.toFixed(3)}|${w}x${h}`;
    if (!dirty && key === lastKey) return;
    lastKey = key;
    dirty = false;
    update(sp);
    renderer.render(scene, camera);
  };
  raf = requestAnimationFrame(frame);

  return () => {
    disposed = true;
    window.clearTimeout(timer);
    cancelAnimationFrame(raf);
    ro.disconnect();
    window.removeEventListener("pointermove", onMove);
    modelGeometries.forEach((g) => g.dispose());
    [fillMat, edgeMat, shadowMat, cutFill.material, outline.material].forEach((m) => m.dispose());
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
