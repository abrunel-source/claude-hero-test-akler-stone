# Akler & Stone hero

A single-page architecture studio site. A pinned 350vh scroll hero loads a real 3D building model that grows upward
through a Three.js clipping plane while the camera zooms in, travels around and pulls back out along a
`CatmullRomCurve3` spline, then unpins into a charcoal Selected Works showcase. It also has a menu drawer, a featured
project carousel and a project inquiry preview form.

## Stack

- Next.js (App Router), React, TypeScript (strict)
- Tailwind CSS 4
- Three.js with `GLTFLoader` and `MeshoptDecoder`, 100% self-hosted
- ESLint and Prettier, Playwright for browser tests

## 3D model attribution

- Asset: `public/models/architectural-building.glb` (2.72 MB, served at `/models/architectural-building.glb`)
- Source: `ThatOpen/engine_components`, `resources/ifc/school_str.ifc` (https://github.com/ThatOpen/engine_components)
- License: MIT License (see `LICENSE`)
- Processing: converted from IFC to glTF binary with `web-ifc` and optimised with `@gltf-transform` (`weld`,
  `quantize`, `EXT_meshopt_compression`).

## Architecture

- `src/app`: layout, page, `robots.ts`, `sitemap.ts`, icon
- `src/components`: `Hero` (page shell, pinned stage and panels), `BuildingScene` (renderer, scroll and callouts),
  `SelectedWorks` (charcoal showcase and footer), `Modal` (dialog and drawer), `ProjectArt`
- `src/lib`: `building` (stage maths, camera splines, callouts, grid), `projects` (content), `site` (metadata strings)
- `tests/verify.cjs`: behavioural end-to-end test

### Scroll and rendering

Native page scroll drives progress 0 to 1 across the 350vh wrapper (no scroll-jacking, `touch-action: pan-y`). The
stage exposes `data-scroll-stage` (`stage-1` to `stage-4`), `data-scroll-progress` and `data-model-loaded`. Reduced
motion removes damping and pointer parallax. The CSP allows `'wasm-unsafe-eval'` for the Meshopt decoder only.

### Failure handling

If WebGL cannot start the stage carries `data-webgl-fallback-reason`; if the model cannot load it carries
`data-model-error`. Each failure is warned once with `console.warn` and never swallowed silently.

### Inquiry form

The Start Project form is an interactive preview. It validates name and email with inline `role="alert"` messages and
confirms on screen. It does not send or store anything.

## Commands

```bash
npm install
npm run dev          # development server
npm run build        # production build
npm run start        # serve the production build
npm run lint         # ESLint, zero warnings expected
npm run typecheck    # tsc --noEmit
npm run format       # write Prettier formatting
npm run format:check # verify formatting
npm run test:e2e -- http://127.0.0.1:3000   # browser tests against a running `npm run start`
```

Set `NEXT_PUBLIC_SITE_URL` to the canonical origin for correct canonical, Open Graph, sitemap and robots URLs.

## Security headers

`next.config.ts` applies these to every route: Content-Security-Policy, Strict-Transport-Security,
X-Content-Type-Options, Referrer-Policy, X-Frame-Options and Permissions-Policy. `poweredByHeader` is disabled.
ESLint bans server, Node and schema libraries from `src/components` and `src/lib` so they cannot leak into the client
bundle.

## Testing

`node tests/verify.cjs <url> <outDir> [mode]` drives a real browser against the production server. It checks HTTP 200
for the page, the model, `robots.txt` and `sitemap.xml`, all six security headers, waits for the model, scrolls to 0%,
35%, 70% and 100% (screenshots at 1376x1032 plus 390x844 at 70%), asserts more than 3% pixel change between stages,
zero console and page errors, no horizontal overflow, three visible callout pins, the charcoal Selected Works
section, and all interactive controls. Environment overrides: `PLAYWRIGHT_MODULE` and `CHROME_PATH`.

## License

MIT, see `LICENSE`.
