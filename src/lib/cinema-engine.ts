import Lenis from "lenis";
import {
  CHAPTERS,
  FRAME_COUNT,
  FRAME_HEIGHT,
  FRAME_WIDTH,
  blueprintOpacity,
  bubbleOpacity,
  chapterAt,
  clamp,
  drawCover,
  framePath,
  nearestLoaded,
  nextFrameToLoad,
  unitsOpacity,
  type Chapter,
  type ChapterId,
} from "./chapters";

const CONCURRENCY = 6;
const DAMPING = 0.16;

export type CinemaOptions = {
  runway: HTMLElement;
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  blueprint: HTMLElement;
  bubbles: Partial<Record<ChapterId, HTMLElement | null>>;
  units: HTMLElement | null;
  readout: HTMLElement | null;
  onChapter: (id: ChapterId) => void;
};

export type Cinema = {
  scrollToChapter: (chapter: Chapter) => void;
  pause: () => void;
  resume: () => void;
  destroy: () => void;
};

/** Writes opacity and visibility only when the value changed, so idle frames cause no style work. */
function setFade(el: HTMLElement | null | undefined, opacity: number) {
  if (!el) return;
  const value = opacity.toFixed(2);
  if (el.dataset.fade === value) return;
  el.dataset.fade = value;
  el.style.opacity = value;
  el.style.visibility = opacity < 0.01 ? "hidden" : "visible";
}

/** Mounts the scroll-scrubbed canvas engine on a runway and returns a cleanup handle. */
export function mountCinema(opts: CinemaOptions): Cinema {
  const { runway, stage, canvas, blueprint, bubbles, units, readout, onChapter } = opts;
  const ctx = canvas.getContext("2d");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lenis = reduced ? null : new Lenis({ lerp: 0.1, smoothWheel: true, autoRaf: false });

  const frames: (HTMLImageElement | undefined)[] = new Array(FRAME_COUNT);
  const requested: boolean[] = new Array(FRAME_COUNT).fill(false);
  let alive = true;
  let raf = 0;
  let inFlight = 0;
  let loaded = 0;
  let warned = false;
  let current = 0;
  let drawn = -1;
  let shownIndex = -1;
  let shownProgress = "";
  let activeChapter: ChapterId | null = null;
  let top = 0;
  let range = 1;

  const measure = () => {
    top = runway.getBoundingClientRect().top + window.scrollY;
    range = Math.max(1, runway.offsetHeight - stage.offsetHeight);
  };

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    drawn = -1;
    measure();
  };

  const draw = (index: number) => {
    const img = frames[index];
    if (!ctx || !img) return;
    ctx.imageSmoothingQuality = "high";
    drawCover(ctx, img, FRAME_WIDTH, FRAME_HEIGHT, canvas.width, canvas.height);
    drawn = index;
  };

  const load = (index: number) => {
    requested[index] = true;
    inFlight++;
    const img = new Image();
    img.decoding = "async";
    img.src = framePath(index);
    img
      .decode()
      .then(() => {
        frames[index] = img;
        loaded++;
        stage.dataset.framesLoaded = String(loaded);
        if (index === 0) stage.dataset.posterReady = "true";
      })
      .catch(() => {
        if (!warned) {
          warned = true;
          stage.dataset.frameError = framePath(index);
          console.warn(`Cinema frame failed to load: ${framePath(index)}`);
        }
      })
      .finally(() => {
        inFlight--;
        pump();
      });
  };

  const pump = () => {
    while (alive && inFlight < CONCURRENCY && frames[0]) {
      const next = nextFrameToLoad(requested, Math.round(current));
      if (next < 0) break;
      load(next);
    }
  };

  const tick = (time: number) => {
    if (!alive) return;
    lenis?.raf(time);
    const progress = clamp((window.scrollY - top) / range);
    const target = progress * (FRAME_COUNT - 1);
    current = reduced || Math.abs(target - current) < 0.01 ? target : current + (target - current) * DAMPING;
    const index = Math.round(current);

    const want = nearestLoaded(frames, index);
    if (want >= 0 && want !== drawn) draw(want);

    if (index !== shownIndex) {
      shownIndex = index;
      stage.dataset.frameIndex = String(index);
      pump();
    }
    const progressText = progress.toFixed(2);
    if (progressText !== shownProgress) {
      shownProgress = progressText;
      stage.dataset.scrollProgress = progressText;
      if (readout) readout.textContent = `${Math.round(progress * 100)}%`;
    }
    const blueprintValue = blueprintOpacity(progress);
    stage.dataset.blueprintOpacity = blueprintValue.toFixed(2);
    blueprint.style.opacity = blueprintValue.toFixed(2);
    blueprint.style.visibility = blueprintValue < 0.01 ? "hidden" : "visible";
    blueprint.style.clipPath = `inset(0 0 ${((1 - blueprintValue) * 40).toFixed(1)}% 0)`;

    for (const chapter of CHAPTERS) setFade(bubbles[chapter.id], bubbleOpacity(chapter, progress));
    setFade(units, unitsOpacity(progress));

    const id = chapterAt(progress).id;
    if (id !== activeChapter) {
      activeChapter = id;
      stage.dataset.activeChapter = id;
      onChapter(id);
    }
    raf = requestAnimationFrame(tick);
  };

  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  observer.observe(runway);
  resize();
  load(0);
  raf = requestAnimationFrame(tick);

  return {
    scrollToChapter: (chapter) => {
      const y = top + chapter.anchor * range;
      if (lenis) {
        // A closing drawer pauses Lenis until React's effect runs, so resume before scrolling.
        lenis.start();
        lenis.scrollTo(y, { duration: 1.8 });
      } else window.scrollTo({ top: y, behavior: "auto" });
    },
    pause: () => lenis?.stop(),
    resume: () => lenis?.start(),
    destroy: () => {
      alive = false;
      cancelAnimationFrame(raf);
      observer.disconnect();
      lenis?.destroy();
    },
  };
}
