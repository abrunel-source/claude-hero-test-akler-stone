# Akler & Stone hero

A single-page architecture studio hero with an interactive isometric wireframe city, a menu drawer, a featured project
carousel and a project inquiry preview form.

## Stack

- Next.js (App Router), React, TypeScript (strict)
- Tailwind CSS 4
- Three.js for the WebGL scene, with a deterministic 2D canvas fallback
- ESLint and Prettier, Playwright for browser tests

## Architecture

- `src/app`: layout, page, `robots.ts`, `sitemap.ts`, icon
- `src/components`: `Hero` (page shell and panels), `CityScene` (renderer), `Modal` (dialog and drawer), `ProjectArt`
- `src/lib`: `city` (geometry and framing), `projects` (content), `site` (canonical URL and metadata strings)
- `tests/verify.cjs`: behavioural end-to-end test

### Rendering and fallback

`CityScene` tries WebGL first. If it cannot start, the 2D canvas renderer is used. The canvas carries
`data-renderer="canvas2d"`. The fallback is never silent: the concrete reason is stored in
`data-webgl-fallback-reason` and logged with `console.warn`.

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

`tests/verify.cjs` drives a real browser against the production server at 1376x1032, 1440x900 and 390x844. It checks
the status and all six security headers, console and page errors, horizontal overflow, landmarks, a non-blank canvas,
the menu drawer (open, Escape, backdrop), inquiry validation and confirmation, and project cycling with wrap-around and
the detail modal. Environment overrides: `PLAYWRIGHT_MODULE` and `CHROME_PATH`.

## License

MIT, see `LICENSE`.
