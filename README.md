# The Akler Residence by Akler & Stone

A single-page, scroll-driven 3D walkthrough. A pinned 1000vh stage turns a blueprint plan into a finished, sunlit
residence, then travels down oak-slatted galleries through five furnished spaces (lounge, gym, heated lap pool, Nordic
sauna, show apartment) and out to a golden-hour exterior with unit cards and a `Book a Private Viewing` modal.

## Stack

- Next.js (App Router), React, TypeScript (strict), Tailwind CSS 4
- Three.js: `MeshStandardMaterial` and `MeshPhysicalMaterial` PBR, `ACESFilmicToneMapping`, a `PMREMGenerator`
  environment from `RoomEnvironment`, soft PCF shadows, 100% self-hosted
- ESLint, Prettier, Playwright for browser tests

## Finish

- Six real CC0 Poly Haven PBR sets (albedo, roughness and normal, 18 lossless 512x512 WebP maps) in
  `public/textures`, loaded with `THREE.TextureLoader`, `RepeatWrapping`, anisotropy up to 8, sRGB albedo and linear
  roughness and normal maps. UVs are authored in metres so tiling stays physical.
- Procedural linen and rubber bump maps, a ripple normal map for the pool, dark anodized bronze (`#242220`, metalness
  0.85, roughness 0.32) for mullions and fixtures, physical glass (`transmission` 0.78, `ior` 1.5).
- Contact-shadow quads ground the furniture; warm 2700K light follows the camera through each room.

## Texture attribution (all CC0 1.0, Poly Haven, https://polyhaven.com)

| Files in `public/textures` | Poly Haven asset    | Used for                                      |
| -------------------------- | ------------------- | --------------------------------------------- |
| `travertine_*`             | `marble_01`         | lobby, reception, pool deck, kitchen island   |
| `concrete_*`               | `concrete_floor_01` | slabs, columns, roofs                         |
| `oak_*`                    | `oak_veneer_01`     | gallery slats, soffits, dining table, floors  |
| `cedar_*`                  | `fine_grained_wood` | sauna walls, ceiling and benches              |
| `plaster_*`                | `plastered_wall_04` | facade and interior walls                     |
| `stone_deck_*`             | `stone_tiles_02`    | terrace decking, basalt surrounds, pool basin |

## Architecture

- `src/lib/residence.ts`: the one coordinate map (rooms, galleries, portals, furniture footprints), the eight stops,
  story copy, light profiles per stop and the `CatmullRomCurve3` camera and look-at splines.
- `src/lib/materials.ts`: texture loading and every material. `src/lib/build-residence.ts`: all geometry.
- `src/components/BuildingScene.tsx`: renderer, scroll damping, clip-plane growth, lighting and overlay projection.
- `src/components/Hero.tsx`: page shell, top bar, story bubbles, chapter rail, unit cards, menu and viewing modal.
- `tests/verify.cjs`: behavioural end-to-end test. `tests/clip-check.mjs`: samples the camera spline against every wall
  and furniture block from `residence.ts` and fails on any hit.

### Scroll and rendering

Native scroll drives progress 0 to 1 across the 1000vh wrapper (`touch-action: pan-y`, immediate settle under
`prefers-reduced-motion`). The stage exposes `data-active-stop` (`blueprint`, `exterior`, `lounge`, `gym`, `pool`,
`sauna`, `apartment`, `enquire`), `data-scroll-progress` and `data-textures-loaded="true"` once all 18 maps are loaded.
Stops sit at 0.00, 0.14, 0.28, 0.42, 0.56, 0.70, 0.84 and 0.97.

### Failure handling

If WebGL cannot start the stage carries `data-webgl-fallback-reason`; if a texture cannot load it carries
`data-texture-error`. Each failure is warned once with `console.warn` and never swallowed silently.

### Viewing form

The `Book a Private Viewing` form is an interactive preview. It validates name and email with `role="alert"` messages,
pre-selects the unit and confirms on screen. It does not send or store anything.

## Commands

```bash
npm install
npm run dev
npm run build
npm run start
npm run lint
npm run typecheck
npm run format:check
node tests/clip-check.mjs
npm run test:e2e -- http://127.0.0.1:3000 ./out   # against a running `npm run start`
```

Set `NEXT_PUBLIC_SITE_URL` to the canonical origin for correct canonical, Open Graph, sitemap and robots URLs.

## Security headers

`next.config.ts` applies Content-Security-Policy, Strict-Transport-Security, X-Content-Type-Options, Referrer-Policy,
X-Frame-Options and Permissions-Policy to every route; `poweredByHeader` is disabled. ESLint bans server, Node and
schema libraries from `src/components` and `src/lib`.

## License

MIT, see `LICENSE`. Texture maps are CC0 (Poly Haven).
