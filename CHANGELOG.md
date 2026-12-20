# Changelog

## 0.4.0

- Rebuilt as The Akler Residence: a pinned 1000vh walkthrough with eight stops (Plan, Exterior, Lounge, Gym, Pool,
  Sauna, Residence, Enquire), a floating story bubble per space and an interactive chapter rail.
- Real CC0 Poly Haven PBR texture sets (18 lossless WebP maps) with ACES filmic tone mapping, a RoomEnvironment PMREM
  environment, soft PCF shadows, physical glass and slate-teal animated pool water.
- One shared coordinate map (`src/lib/residence.ts`) drives geometry and the camera splines; `tests/clip-check.mjs`
  proves the camera never touches a wall or furniture block.
- New unit availability cards and a `Book a Private Viewing` preview modal.
- Removed the GLB skeleton, `SelectedWorks`, `ProjectArt`, `building.ts` and `projects.ts`; CSP no longer needs
  `'wasm-unsafe-eval'`.
- Rewrote `tests/verify.cjs`: ten screenshots, seven pixel diffs, bubbles, rail, menu and modal checks.

## 0.3.0

- Replaced the procedural city with a real MIT-licensed 5-storey BIM building model (`ThatOpen/engine_components`,
  `school_str.ifc`, converted to glTF with `web-ifc` and `@gltf-transform`), loaded with `GLTFLoader` and
  `MeshoptDecoder`, self-hosted.
- Pinned 350vh scroll hero: clipping-plane growth, edge wireframe and frosted concrete materiality, spline camera,
  projected 3D callouts, progress rail and scroll cue.
- Added the charcoal Selected Works showcase and footer.
- CSP `script-src` now allows `'wasm-unsafe-eval'` for the Meshopt decoder; all six security headers kept.
- Removed the 2D city fallback; failures are recorded in `data-webgl-fallback-reason` and `data-model-error`.
- Rewrote `tests/verify.cjs` with scroll-stage screenshots and pixel diffs.

## 0.2.0

- Added Prettier, `.editorconfig` and format scripts.
- Added ESLint bans on server, Node and schema libraries in client code.
- Added fail-closed HTTP security headers and disabled the `X-Powered-By` header.
- WebGL failure is now recorded in `data-webgl-fallback-reason` and warned once; no silent catch remains.
- The inquiry form is clearly labelled as a preview and sends nothing.
- Added metadata (Open Graph, Twitter, canonical), `robots.ts` and `sitemap.ts`.
- Rewrote `tests/verify.cjs` as a behavioural browser test with header checks.
- Added README, LICENSE, CODEOWNERS and this changelog.

## 0.1.0

- Initial hero build.
