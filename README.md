# The Akler Residence by Akler & Stone

A single-page, scroll-scrubbed cinematic walkthrough in the style of an Apple product page. A pinned 800vh stage plays
180 pre-rendered 1280x720 WebP frames on a canvas as the visitor scrolls, from an architectural blueprint dissolve
through four luxury chapters to a golden-hour terrace with unit cards and a `Book a Private Viewing` modal.

## Stack

- Next.js (App Router), React, TypeScript (strict), Tailwind CSS 4
- Lenis for inertial wheel and touch smoothing (disabled under `prefers-reduced-motion`)
- A DPR-aware 2D canvas with exact `object-fit: cover` crop math
- ESLint, Prettier, Playwright for browser tests

## Frames

`public/frames/frame-0001.webp` to `frame-0180.webp`: 180 frames at 1280x720, about 17 MB in total, cross-faded between
four cinema clips and encoded with `libwebp` at quality 82. `frame-0001.webp` is preloaded in the document head with
`fetchpriority="high"` so the first frame paints with no flash.

## Chapters

| Chapter                             | Range     | Anchor | Id                |
| ----------------------------------- | --------- | ------ | ----------------- |
| 01 Arrival & Water Court            | 0 to 26   | 0.16   | `arrival`         |
| 02 Residents' Lounge & Lap Pool     | 26 to 52  | 0.38   | `lounge-pool`     |
| 03 Nordic Sauna & Show Residence    | 52 to 78  | 0.65   | `sauna-residence` |
| 04 Golden-Hour Terrace & Residences | 78 to 100 | 0.94   | `golden-hour`     |

The blueprint drafting overlay dissolves from full opacity at 0% to zero at 12% scroll. The chapter rail, the MENU
drawer and the unit cards all scroll through Lenis.

## Architecture

- `src/lib/chapters.ts`: chapters, units, fade curves, frame paths, loading order and cover-crop drawing helper.
- `src/lib/cinema-engine.ts`: `mountCinema()` runtime. Lenis, canvas sizing, frame preloading and the animation loop,
  returning a cleanup handle.
- `src/components/CinemaWalkthrough.tsx`: page shell, top bar, story bubbles, chapter rail, unit cards and drawer.
- `src/components/Blueprint.tsx`, `ViewingForm.tsx`, `Modal.tsx`: the blueprint overlay, the viewing form and the
  accessible dialog.
- `tests/verify.cjs`: behavioural end-to-end test.

### Scroll and rendering

Native scroll drives progress 0 to 1 across the runway. The frame index follows the target with a damped lerp
(`current += (target - current) * 0.16`); under `prefers-reduced-motion` it snaps to the scroll position. The stage
exposes `data-frame-index` (0 to 179), `data-active-chapter`, `data-scroll-progress`, `data-blueprint-opacity`,
`data-frames-loaded` and `data-poster-ready="true"`.

### Preloading

Frame 1 loads first and is painted as soon as it decodes. Every 8th frame follows, then the rest load through a
six-request queue ordered outward from the current scroll index. If the wanted frame is not decoded yet, the nearest
decoded frame is drawn, so the canvas never goes blank. A failed frame is warned once with `console.warn` and recorded in
`data-frame-error`.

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
npm run test:e2e -- http://127.0.0.1:3000 ./out   # against a running `npm run start`
```

Set `NEXT_PUBLIC_SITE_URL` to the canonical origin for correct canonical, Open Graph, sitemap and robots URLs.

## Security headers

`next.config.ts` applies Content-Security-Policy, Strict-Transport-Security, X-Content-Type-Options, Referrer-Policy,
X-Frame-Options and Permissions-Policy to every route; `poweredByHeader` is disabled. The policy only allows `'self'`
for images and scripts. ESLint bans server, Node and schema libraries from `src/components` and `src/lib`.

## License

MIT, see `LICENSE`.
