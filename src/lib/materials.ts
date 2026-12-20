import * as THREE from "three";

/** The six CC0 Poly Haven PBR sets staged in public/textures (albedo, roughness and normal each, lossless WebP). */
export const TEXTURE_SETS = [
  { name: "travertine", tile: 1.1 },
  { name: "concrete", tile: 2.6 },
  { name: "oak", tile: 1.3 },
  { name: "cedar", tile: 1.1 },
  { name: "plaster", tile: 3.2 },
  { name: "stone_deck", tile: 1.8 },
] as const;
type SetName = (typeof TEXTURE_SETS)[number]["name"];
export const TEXTURE_TOTAL = TEXTURE_SETS.length * 3;

export type TextureHooks = {
  onLoaded: (count: number) => void;
  onError: (url: string) => void;
};

function noiseTexture(size: number, seed: number, contrast: number) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("2D canvas context unavailable for procedural texture");
  const img = g.createImageData(size, size);
  let s = seed;
  for (let i = 0; i < size * size; i++) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const v = 128 + ((s >>> 24) / 255 - 0.5) * 255 * contrast;
    img.data[i * 4] = v;
    img.data[i * 4 + 1] = v;
    img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

/** Tileable ripple normal map: a sum of integer-frequency sines so it repeats seamlessly. */
function rippleNormal(size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("2D canvas context unavailable for ripple texture");
  const img = g.createImageData(size, size);
  const h = (x: number, y: number) => {
    const u = (x / size) * Math.PI * 2;
    const v = (y / size) * Math.PI * 2;
    return Math.sin(u * 3 + v * 2) * 0.5 + Math.sin(u * 5 - v * 4 + 1.3) * 0.3 + Math.sin(u * 9 + v * 7 + 2.1) * 0.15;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = h(x + 1, y) - h(x - 1, y);
      const dy = h(x, y + 1) - h(x, y - 1);
      const i = (y * size + x) * 4;
      img.data[i] = 128 - dx * 90;
      img.data[i + 1] = 128 - dy * 90;
      img.data[i + 2] = 255;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 3);
  return tex;
}

function radialShadow() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("2D canvas context unavailable for contact shadow");
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, "rgba(0,0,0,0.85)");
  grad.addColorStop(0.55, "rgba(0,0,0,0.38)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

export function createMaterials(renderer: THREE.WebGLRenderer, hooks: TextureHooks) {
  const loader = new THREE.TextureLoader();
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const textures: THREE.Texture[] = [];
  let loaded = 0;

  const load = (url: string, srgb: boolean, tile: number) => {
    const t = loader.load(
      url,
      () => {
        loaded += 1;
        hooks.onLoaded(loaded);
      },
      undefined,
      () => hooks.onError(url),
    );
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / tile, 1 / tile);
    t.anisotropy = aniso;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    textures.push(t);
    return t;
  };

  const sets = {} as Record<SetName, { map: THREE.Texture; roughnessMap: THREE.Texture; normalMap: THREE.Texture }>;
  for (const { name, tile } of TEXTURE_SETS) {
    sets[name] = {
      map: load(`/textures/${name}_albedo.webp`, true, tile),
      roughnessMap: load(`/textures/${name}_roughness.webp`, false, tile),
      normalMap: load(`/textures/${name}_normal.webp`, false, tile),
    };
  }

  const pbr = (
    set: SetName,
    color: number,
    roughness = 1,
    normal = 0.7,
    extra: THREE.MeshStandardMaterialParameters = {},
  ) =>
    new THREE.MeshStandardMaterial({
      ...sets[set],
      color,
      roughness,
      metalness: 0,
      normalScale: new THREE.Vector2(normal, normal),
      ...extra,
    });

  const linenBump = noiseTexture(128, 7, 0.9);
  const rubberBump = noiseTexture(128, 91, 1);
  const ripple = rippleNormal(256);
  const shadowTex = radialShadow();
  textures.push(linenBump, rubberBump, ripple, shadowTex);

  /** Ultra-clear architectural glass: no transmission pass, so nothing behind it is ever washed out or milky. */
  const glass = (opacity: number) =>
    new THREE.MeshPhysicalMaterial({
      color: 0xd8e2e6,
      transparent: true,
      opacity,
      roughness: 0.05,
      metalness: 0.12,
      depthWrite: false,
      envMapIntensity: 1.4,
    });

  const m = {
    travertine: pbr("travertine", 0xeae5dc, 0.8, 0.5),
    travertineDeck: pbr("travertine", 0xe0dbd1, 1, 0.6),
    concrete: pbr("concrete", 0xb9b5ae, 1, 0.8),
    oak: pbr("oak", 0xa88f74, 0.9, 0.7),
    oakSmoked: pbr("oak", 0x6f5a47, 0.85, 0.7),
    teak: pbr("oak", 0xb98c5c, 0.85, 0.6),
    cedar: pbr("cedar", 0xe2b172, 0.9, 0.6),
    plaster: pbr("plaster", 0xece7dd, 1, 0.5),
    slate: pbr("plaster", 0x3d3b39, 0.9, 0.5),
    plasterDark: pbr("plaster", 0x9a958c, 1, 0.5),
    stoneDeck: pbr("stone_deck", 0xa9a39a, 1, 0.8),
    basalt: pbr("stone_deck", 0x38383a, 0.8, 0.9),
    poolTile: pbr("stone_deck", 0x6a8084, 0.7, 0.6),
    ground: pbr("stone_deck", 0x8f8b85, 1, 0.8),
    plinth: pbr("stone_deck", 0x56534f, 0.95, 0.9),
    lawn: pbr("plaster", 0x6c7757, 1, 0.9),
    bark: new THREE.MeshStandardMaterial({ color: 0x2c2723, roughness: 0.9 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, side: THREE.DoubleSide }),
    blade: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 }),
    courtWater: new THREE.MeshPhysicalMaterial({
      color: 0x0d1a1d,
      roughness: 0.03,
      metalness: 0.35,
      envMapIntensity: 1.8,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
    }),
    bronze: new THREE.MeshStandardMaterial({ color: 0x242220, metalness: 0.85, roughness: 0.32 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xb08d57, metalness: 1, roughness: 0.3 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x1b1c1e, metalness: 0.8, roughness: 0.45 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0x9a9da0, metalness: 0.95, roughness: 0.28 }),
    mirror: new THREE.MeshPhysicalMaterial({ color: 0xe6eaee, metalness: 0.96, roughness: 0.03, envMapIntensity: 2.0 }),
    charcoal: new THREE.MeshStandardMaterial({ color: 0x2b2c2e, roughness: 0.82, metalness: 0.05 }),
    linen: new THREE.MeshStandardMaterial({ color: 0xcdc1aa, roughness: 1, bumpMap: linenBump, bumpScale: 1.2 }),
    linenLight: new THREE.MeshStandardMaterial({ color: 0xe0d6c3, roughness: 1, bumpMap: linenBump, bumpScale: 1.2 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x2e2e31, roughness: 0.95, bumpMap: rubberBump, bumpScale: 1.6 }),
    glass: glass(0.16),
    glassSauna: glass(0.14),
    water: new THREE.MeshPhysicalMaterial({
      color: 0x194852,
      roughness: 0.06,
      metalness: 0.1,
      normalMap: ripple,
      normalScale: new THREE.Vector2(0.35, 0.35),
      transparent: true,
      opacity: 0.88,
      clearcoat: 0.6,
      clearcoatRoughness: 0.05,
    }),
    warm: new THREE.MeshBasicMaterial({ color: 0xffd6a3 }),
    ember: new THREE.MeshStandardMaterial({
      color: 0x2a1208,
      emissive: 0xff7a1c,
      emissiveIntensity: 2.2,
      roughness: 0.8,
    }),
    sage: new THREE.MeshStandardMaterial({ color: 0x59634a, roughness: 1 }),
    olive: new THREE.MeshStandardMaterial({ color: 0x3f4932, roughness: 1 }),
    grass: new THREE.MeshStandardMaterial({ color: 0x6b7650, roughness: 1 }),
    contact: new THREE.MeshBasicMaterial({
      map: shadowTex,
      color: 0x000000,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  };

  const all = Object.values(m) as THREE.Material[];
  return {
    m,
    all,
    ripple,
    dispose: () => {
      all.forEach((mat) => mat.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}

export type Materials = ReturnType<typeof createMaterials>["m"];
