# Changelog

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
