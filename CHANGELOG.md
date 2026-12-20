# Changelog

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
