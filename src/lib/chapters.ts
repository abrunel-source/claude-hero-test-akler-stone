export const FRAME_COUNT = 180;
export const KEYFRAME_STEP = 8;
export const FRAME_WIDTH = 1280;
export const FRAME_HEIGHT = 720;
/** Scroll progress at which the blueprint overlay has fully dissolved. */
export const BLUEPRINT_END = 0.12;

export type ChapterId = "arrival" | "lounge-pool" | "sauna-residence" | "golden-hour";

export type Chapter = {
  id: ChapterId;
  number: string;
  /** Short label used by the rail and the menu. */
  label: string;
  title: string;
  body: string;
  pill: string;
  start: number;
  end: number;
  anchor: number;
  /** Progress window in which the story bubble is fully shown. */
  bubble: [number, number];
};

export const CHAPTERS: readonly Chapter[] = [
  {
    id: "arrival",
    number: "01",
    label: "Arrival",
    title: "ARRIVAL & WATER COURT",
    body: "Sunlit travertine and bronze rise across a still black-stone reflection court.",
    pill: "126 m glazed frontage",
    start: 0,
    end: 0.26,
    anchor: 0.16,
    bubble: [0.14, 0.25],
  },
  {
    id: "lounge-pool",
    number: "02",
    label: "Lounge & Pool",
    title: "RESIDENTS' LOUNGE & LAP POOL",
    body: "A double-height travertine lounge, oatmeal linen sofas and oak slats open onto the 25m slate-teal infinity lap pool.",
    pill: "25m Heated Infinity Pool",
    start: 0.26,
    end: 0.52,
    anchor: 0.38,
    bubble: [0.28, 0.5],
  },
  {
    id: "sauna-residence",
    number: "03",
    label: "Sauna & Residence",
    title: "NORDIC SAUNA & SHOW RESIDENCE",
    body: "A honed travertine gallery passes the frameless-glass honey-cedar sauna and dark basalt plunge into the sunlit show residence.",
    pill: "184 m² · 3-Bed Residence",
    start: 0.52,
    end: 0.78,
    anchor: 0.65,
    bubble: [0.54, 0.76],
  },
  {
    id: "golden-hour",
    number: "04",
    label: "Golden Hour",
    title: "GOLDEN-HOUR TERRACE & RESIDENCES",
    body: "A twilight travertine terrace and reflective infinity pool frame the residences still available.",
    pill: "Three residences available",
    start: 0.78,
    end: 1,
    anchor: 0.94,
    bubble: [0.8, 1],
  },
];

export type Unit = { id: string; label: string; size: string };

export const UNITS: readonly Unit[] = [
  { id: "one-bed", label: "1-Bed Residence", size: "78\u00a0m²" },
  { id: "two-bed", label: "2-Bed Residence", size: "126\u00a0m²" },
  { id: "penthouse", label: "Penthouse", size: "248\u00a0m²" },
];

/** Progress at which the unit availability cards are fully shown. */
export const UNITS_FROM = 0.84;

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

export function chapterAt(p: number): Chapter {
  return CHAPTERS.find((c) => p < c.end) ?? CHAPTERS[CHAPTERS.length - 1];
}

/** 1 at the top of the page, easing to 0 at BLUEPRINT_END. */
export function blueprintOpacity(p: number): number {
  const t = clamp(p / BLUEPRINT_END);
  return 1 - t * t * (3 - 2 * t);
}

const FADE = 0.02;

/** Opacity of a chapter story bubble at progress p (fades at both edges of its window). */
export function bubbleOpacity(chapter: Chapter, p: number): number {
  const [from, to] = chapter.bubble;
  const fadeIn = clamp((p - (from - FADE)) / FADE);
  const fadeOut = chapter.end >= 1 ? 1 : clamp((to + FADE - p) / FADE);
  return fadeIn * fadeOut;
}

export function unitsOpacity(p: number): number {
  return clamp((p - (UNITS_FROM - FADE)) / FADE);
}

export function framePath(index: number): string {
  return `/frames/frame-${String(index + 1).padStart(4, "0")}.webp`;
}

/** Frame loading order: keyframes first, then everything else by distance from the current index. */
export function nextFrameToLoad(requested: boolean[], current: number): number {
  for (let i = 0; i < FRAME_COUNT; i += KEYFRAME_STEP) if (!requested[i]) return i;
  if (!requested[FRAME_COUNT - 1]) return FRAME_COUNT - 1;
  let best = -1;
  let bestDistance = Infinity;
  for (let i = 0; i < FRAME_COUNT; i++) {
    if (requested[i]) continue;
    const d = Math.abs(i - current);
    if (d < bestDistance) {
      best = i;
      bestDistance = d;
    }
  }
  return best;
}

/** Closest decoded frame to the wanted index, so the canvas never goes blank. */
export function nearestLoaded(frames: (HTMLImageElement | undefined)[], wanted: number): number {
  for (let d = 0; d < FRAME_COUNT; d++) {
    if (frames[wanted - d]) return wanted - d;
    if (frames[wanted + d]) return wanted + d;
  }
  return -1;
}

/** Draws an image with exact object-fit: cover center-crop math. */
export function drawCover(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource,
  iw: number,
  ih: number,
  cw: number,
  ch: number,
) {
  const scale = Math.max(cw / iw, ch / ih);
  const sw = cw / scale;
  const sh = ch / scale;
  ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, 0, 0, cw, ch);
}
