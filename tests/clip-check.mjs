// Usage: node tests/clip-check.mjs
// Samples the camera spline and fails if the camera is within 0.3 m of any wall, column or furniture block.
import { findClipping } from "../src/lib/residence.ts";

const hits = findClipping(4000, 0.3);
console.log(JSON.stringify({ samples: 4001, hits: hits.length, first: hits.slice(0, 8) }, null, 1));
process.exit(hits.length ? 1 : 0);
