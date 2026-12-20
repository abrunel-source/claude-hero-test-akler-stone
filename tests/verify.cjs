// Usage: node tests/verify.cjs <url> <outDir> [mode]
// Behavioural Playwright test against a running production server (next start).
// Env overrides: PLAYWRIGHT_MODULE (path or name of playwright), CHROME_PATH (browser executable).
const fs = require("fs");
const path = require("path");
const os = require("os");

function loadPlaywright() {
  const candidates = [
    process.env.PLAYWRIGHT_MODULE,
    "playwright",
    path.join(os.homedir(), ".local", "lib", "node_modules", "playwright"),
  ].filter(Boolean);
  const errors = [];
  for (const id of candidates) {
    try {
      return require(id);
    } catch (err) {
      errors.push(`${id}: ${err.message.split("\n")[0]}`);
    }
  }
  throw new Error(`Playwright not found. Tried ${errors.join(" | ")}`);
}

const { chromium } = loadPlaywright();

const [url, outDir, mode = "full"] = process.argv.slice(2);
if (!url || !outDir) {
  console.error("Usage: node tests/verify.cjs <url> <outDir> [mode]");
  process.exit(2);
}

const DESKTOP = { w: 1376, h: 1032 };
const MOBILE = { w: 390, h: 844 };
const FRAME_COUNT = 180;
const SECURITY_HEADERS = [
  "content-security-policy",
  "strict-transport-security",
  "x-content-type-options",
  "referrer-policy",
  "x-frame-options",
  "permissions-policy",
];
const MIN_DIFF_PCT = 5;

// [file, chapter id, scroll progress]
const DESKTOP_SHOTS = [
  ["desktop-ch1-blueprint", "arrival", 0],
  ["desktop-ch1-exterior", "arrival", 0.16],
  ["desktop-ch2-lounge-pool", "lounge-pool", 0.38],
  ["desktop-ch3-sauna-residence", "sauna-residence", 0.65],
  ["desktop-ch4-golden-hour", "golden-hour", 0.94],
];
const MOBILE_SHOTS = [
  ["mobile-ch1-exterior", "arrival", 0.16],
  ["mobile-ch2-lounge-pool", "lounge-pool", 0.38],
  ["mobile-ch3-sauna-residence", "sauna-residence", 0.65],
  ["mobile-ch4-golden-hour", "golden-hour", 0.94],
];

const fail = [];
const check = (ok, msg) => {
  if (!ok) fail.push(msg);
};
const count = (page, id) => page.locator(`[data-testid="${id}"]`).count();

/** Scrolls so the stage progress equals p and waits for the damped frame index, chapter and fades to settle. */
async function scrollToProgress(page, p, chapter) {
  await page.evaluate((f) => {
    const runway = document.querySelector('[data-testid="runway"]');
    const stage = document.querySelector('[data-testid="stage"]');
    const top = runway.getBoundingClientRect().top + window.scrollY;
    window.scrollTo(0, top + f * (runway.offsetHeight - stage.offsetHeight));
  }, p);
  await page
    .waitForFunction(
      ([t, id, frames]) => {
        const s = document.querySelector('[data-testid="stage"]');
        const wanted = Math.round(t * (frames - 1));
        return (
          Math.abs(Number(s.dataset.scrollProgress) - t) <= 0.006 &&
          Math.abs(Number(s.dataset.frameIndex) - wanted) <= 0 &&
          (!id || s.dataset.activeChapter === id)
        );
      },
      [p, chapter, FRAME_COUNT],
      { timeout: 20000 },
    )
    .catch(() => undefined);
  await page.waitForTimeout(900);
}

async function stageInfo(page) {
  return page.evaluate(() => {
    const s = document.querySelector('[data-testid="stage"]');
    return {
      chapter: s.dataset.activeChapter,
      progress: Number(s.dataset.scrollProgress),
      frame: Number(s.dataset.frameIndex),
      blueprint: Number(s.dataset.blueprintOpacity),
    };
  });
}

/** Spread of the canvas pixels: a blank or flat canvas has a standard deviation near 0. */
async function canvasSpread(page) {
  return page.evaluate(() => {
    const c = document.querySelector("canvas");
    const copy = document.createElement("canvas");
    copy.width = c.width;
    copy.height = c.height;
    const g = copy.getContext("2d", { willReadFrequently: true });
    g.drawImage(c, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let sum = 0;
    let sq = 0;
    let n = 0;
    for (let i = 0; i < d.length; i += 64) {
      const l = (d[i] + d[i + 1] + d[i + 2]) / 3;
      sum += l;
      sq += l * l;
      n++;
    }
    const mean = sum / n;
    return {
      mean: Number(mean.toFixed(1)),
      std: Number(Math.sqrt(sq / n - mean * mean).toFixed(1)),
      w: c.width,
      h: c.height,
    };
  });
}

/** Percentage of pixels whose channels differ by more than a small tolerance between two PNG files. */
async function pixelDiff(browser, fileA, fileB) {
  const page = await browser.newPage();
  const toUrl = (f) => `data:image/png;base64,${fs.readFileSync(f).toString("base64")}`;
  const pct = await page.evaluate(
    async ([a, b]) => {
      const load = (src) =>
        new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => reject(new Error("png decode failed"));
          img.src = src;
        });
      const [ia, ib] = await Promise.all([load(a), load(b)]);
      const draw = (img) => {
        const c = document.createElement("canvas");
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const g = c.getContext("2d");
        g.drawImage(img, 0, 0);
        return g.getImageData(0, 0, c.width, c.height).data;
      };
      const da = draw(ia);
      const db = draw(ib);
      let changed = 0;
      for (let i = 0; i < da.length; i += 4) {
        const d = Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
        if (d > 24) changed++;
      }
      return (changed / (da.length / 4)) * 100;
    },
    [toUrl(fileA), toUrl(fileB)],
  );
  await page.close();
  return pct;
}

/** Visible, in-viewport state of an element matching the selector. */
async function boxState(page, selector, vp) {
  return page.evaluate(
    ({ selector, w, h }) => {
      const el = document.querySelector(selector);
      if (!el) return { exists: false };
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return {
        exists: true,
        opacity: Number(cs.opacity),
        visible: cs.visibility === "visible",
        inside: r.left >= -1 && r.top >= -1 && r.right <= w + 1 && r.bottom <= h + 1 && r.width > 0,
        text: el.textContent.trim().slice(0, 60),
      };
    },
    { selector, w: vp.w, h: vp.h },
  );
}

async function runInteractions(page) {
  const controls = {};
  await scrollToProgress(page, 0, "arrival");
  controls.homeLink = (await page.locator('header a[href="/"]').count()) === 1;
  controls.lenisActive = await page.evaluate(() => document.documentElement.classList.contains("lenis"));

  await page.click('[data-testid="menu-open"]');
  controls.menuOpen = (await count(page, "menu-drawer")) === 1;
  await page.keyboard.press("Escape");
  controls.menuEscape = (await count(page, "menu-drawer")) === 0;
  await page.click('[data-testid="menu-open"]');
  await page.click('[data-testid="menu-close"]');
  controls.menuCloseBtn = (await count(page, "menu-drawer")) === 0;
  await page.click('[data-testid="menu-open"]');
  await page.locator('[data-testid="menu-drawer-backdrop"]').click({ position: { x: 20, y: 200 } });
  controls.menuBackdrop = (await count(page, "menu-drawer")) === 0;

  // MENU jump link scrolls to the chapter and closes the drawer.
  await page.click('[data-testid="menu-open"]');
  await page.click('[data-menu-chapter="sauna-residence"]');
  controls.menuJump = await page
    .waitForFunction(
      () => document.querySelector('[data-testid="stage"]').dataset.activeChapter === "sauna-residence",
      null,
      { timeout: 20000 },
    )
    .then(() => true)
    .catch(() => false);
  controls.menuJumpClosed = (await count(page, "menu-drawer")) === 0;

  // Chapter rail: clicking a chapter scrolls there and marks it current.
  await page.click('[data-chapter-rail] [data-stop="lounge-pool"]');
  controls.railNavigates = await page
    .waitForFunction(
      () => {
        const s = document.querySelector('[data-testid="stage"]');
        return s.dataset.activeChapter === "lounge-pool" && Math.abs(Number(s.dataset.scrollProgress) - 0.38) <= 0.01;
      },
      null,
      { timeout: 20000 },
    )
    .then(() => true)
    .catch(() => false);
  controls.railAriaCurrent =
    (await page.locator('[data-chapter-rail] [data-stop="lounge-pool"][aria-current="true"]').count()) === 1;
  controls.railProgress = /\d+%/.test(await page.locator("[data-rail-progress]").innerText());

  // Viewing modal from the top pill.
  await page.click('[data-testid="book-viewing-top"]');
  controls.topPillOpensViewing = (await count(page, "viewing-modal")) === 1;
  await page.keyboard.press("Escape");
  controls.viewingEscape = (await count(page, "viewing-modal")) === 0;

  // Unit cards, modal with unit pre-selection, validation and confirmation.
  await scrollToProgress(page, 0.94, "golden-hour");
  controls.unitCards = (await page.locator('[data-testid="unit-cards"] li').count()) === 3;
  controls.unitCardsVisible = await page.locator('[data-testid="unit-cards"]').isVisible();
  await page.click('[data-testid="unit-penthouse"]');
  controls.viewingOpen = (await count(page, "viewing-modal")) === 1;
  controls.unitPreselected = (await page.locator('[data-testid="viewing-unit"]').inputValue()) === "penthouse";
  await page.click('[data-testid="viewing-submit"]');
  controls.viewingValidation =
    (await count(page, "viewing-error")) === 1 &&
    (await page.locator('[data-testid="viewing-error"]').getAttribute("role")) === "alert";
  await page.fill('input[name="name"]', "Test Person");
  await page.fill('input[name="email"]', "not-an-email");
  await page.click('[data-testid="viewing-submit"]');
  controls.viewingBadEmail = (await count(page, "viewing-error")) === 1;
  await page.fill('input[name="email"]', "test@example.com");
  await page.click('[data-testid="viewing-submit"]');
  controls.viewingConfirm = (await count(page, "viewing-confirmation")) === 1;
  controls.viewingIsPreview = /preview/i.test(await page.locator('[data-testid="viewing-confirmation"]').innerText());
  await page.click('[data-testid="viewing-close"]');
  controls.viewingClose = (await count(page, "viewing-modal")) === 0;
  await page.click('[data-testid="unit-one-bed"]');
  controls.unitOneBedPreselected = (await page.locator('[data-testid="viewing-unit"]').inputValue()) === "one-bed";
  await page.locator('[data-testid="viewing-modal-backdrop"]').click({ position: { x: 10, y: 10 } });
  controls.viewingBackdrop = (await count(page, "viewing-modal")) === 0;

  for (const [k, v] of Object.entries(controls)) check(v, `control ${k} failed`);
  return controls;
}

async function httpChecks(browser) {
  const ctx = await browser.newContext();
  const out = {};
  for (const route of ["/", "/frames/frame-0001.webp", "/frames/frame-0180.webp", "/robots.txt", "/sitemap.xml"]) {
    const res = await ctx.request.get(new URL(route, url).toString());
    out[route] = res.status();
    check(res.status() === 200, `HTTP ${route} returned ${res.status()}`);
    if (route === "/") {
      const headers = res.headers();
      const missing = SECURITY_HEADERS.filter((h) => !headers[h]);
      check(missing.length === 0, `missing security headers ${missing.join(",")}`);
      check(!headers["x-powered-by"], "x-powered-by header present");
      const html = await res.text();
      check(
        /<link[^>]+rel="preload"[^>]+href="\/frames\/frame-0001\.webp"/.test(html) ||
          /<link[^>]+href="\/frames\/frame-0001\.webp"[^>]+rel="preload"/.test(html),
        "frame-0001 preload link missing from HTML",
      );
      out.csp = headers["content-security-policy"];
    }
  }
  const gone = await ctx.request.get(new URL("/textures/oak_albedo.webp", url).toString());
  out.removedTexture = gone.status();
  check(gone.status() === 404, `removed texture still served (${gone.status()})`);
  await ctx.close();
  return out;
}

async function openPage(browser, vp, extra = {}) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, hasTouch: vp.w < 500, ...extra });
  const page = await ctx.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  const badResponses = [];
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") consoleErrors.push(`${m.type()}: ${m.text()}`);
  });
  page.on("pageerror", (e) => pageErrors.push(String(e)));
  page.on("response", (r) => {
    if (r.status() >= 400) badResponses.push(`${r.status()} ${r.url()}`);
  });
  await page.goto(url, { waitUntil: "load" });
  await page.waitForSelector('[data-poster-ready="true"]', { timeout: 60000, state: "attached" });
  await page.waitForFunction(
    (n) => Number(document.querySelector('[data-testid="stage"]').dataset.framesLoaded) >= n,
    FRAME_COUNT,
    { timeout: 120000 },
  );
  await page.waitForTimeout(800);
  return { ctx, page, consoleErrors, pageErrors, badResponses };
}

async function overflowOf(page) {
  return page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
}

async function shoot(page, vp, shots, report, prefix) {
  const files = {};
  const frames = [];
  for (const [file, chapter, p] of shots) {
    await scrollToProgress(page, p, chapter);
    const dest = path.join(outDir, `${file}.png`);
    await page.screenshot({ path: dest });
    files[file] = dest;
    const info = await stageInfo(page);
    const spread = await canvasSpread(page);
    const entry = { file, ...info, canvas: spread };
    check(info.chapter === chapter, `${prefix} ${file}: active chapter ${info.chapter}, expected ${chapter}`);
    check(info.frame === Math.round(p * (FRAME_COUNT - 1)), `${prefix} ${file}: frame ${info.frame} for progress ${p}`);
    check(spread.std > 8, `${prefix} ${file}: canvas looks blank ${JSON.stringify(spread)}`);
    if (p >= 0.16) {
      const b = await boxState(page, `[data-story-bubble="${chapter}"]`, vp);
      entry.bubble = b;
      check(
        b.exists && b.visible && b.opacity > 0.9 && b.inside,
        `${prefix} ${chapter}: story bubble ${JSON.stringify(b)}`,
      );
      check(info.blueprint === 0, `${prefix} ${file}: blueprint opacity ${info.blueprint}, expected 0`);
    } else {
      check(info.blueprint >= 0.95, `${prefix} ${file}: blueprint opacity ${info.blueprint}, expected ~1`);
    }
    if (chapter === "golden-hour") {
      const u = await boxState(page, "[data-units]", vp);
      entry.units = u;
      check(u.exists && u.visible && u.opacity > 0.9 && u.inside, `${prefix} unit cards ${JSON.stringify(u)}`);
    }
    frames.push(info.frame);
    report[prefix].shots.push(entry);
  }
  check(
    frames.every((f, i) => i === 0 || f > frames[i - 1]),
    `${prefix}: frame index does not advance across chapters ${frames.join(",")}`,
  );
  return files;
}

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" }),
    args: ["--no-sandbox"],
  });
  const report = { url, mode, desktop: { shots: [] }, mobile: { shots: [] } };
  report.http = await httpChecks(browser);

  {
    const { ctx, page, consoleErrors, pageErrors, badResponses } = await openPage(browser, DESKTOP);
    const errAttr = await page.evaluate(
      () => document.querySelector('[data-testid="stage"]').dataset.frameError || null,
    );
    check(!errAttr, `desktop: frame error ${errAttr}`);

    // Blueprint dissolve is monotonic: ~1 at 0%, partial at 6%, 0 by 16%.
    const dissolve = [];
    for (const p of [0, 0.06, 0.12, 0.16]) {
      await scrollToProgress(page, p, null);
      dissolve.push((await stageInfo(page)).blueprint);
    }
    report.desktop.dissolve = dissolve;
    check(dissolve[0] >= 0.95 && dissolve[3] === 0, `blueprint dissolve ${dissolve.join(",")}`);
    check(dissolve[1] > 0.05 && dissolve[1] < 0.95, `blueprint not partial at 6%: ${dissolve[1]}`);

    const files = await shoot(page, DESKTOP, DESKTOP_SHOTS, report, "desktop");
    const overflow = await overflowOf(page);
    check(overflow.sw <= overflow.iw, `desktop: horizontal overflow ${overflow.sw} > ${overflow.iw}`);
    report.desktop.overflow = overflow;
    const landmarks = await page.evaluate(() => ({
      header: document.querySelectorAll("header").length,
      main: document.querySelectorAll("main").length,
      h1: document.querySelectorAll("h1").length,
      footer: document.querySelectorAll("footer").length,
      lang: document.documentElement.lang,
      runwayVh: document.querySelector('[data-testid="runway"]').offsetHeight / window.innerHeight,
    }));
    check(
      landmarks.header >= 1 && landmarks.main === 1 && landmarks.h1 === 1 && landmarks.footer === 1,
      `desktop: landmarks ${JSON.stringify(landmarks)}`,
    );
    check(landmarks.lang === "en", `desktop: html lang ${landmarks.lang}`);
    check(Math.abs(landmarks.runwayVh - 8) < 0.05, `desktop: runway ${landmarks.runwayVh}vh/100, expected 8`);
    report.desktop.landmarks = landmarks;

    report.desktop.controls = await runInteractions(page);
    check(consoleErrors.length === 0, `desktop: console errors ${JSON.stringify(consoleErrors)}`);
    check(pageErrors.length === 0, `desktop: page errors ${JSON.stringify(pageErrors)}`);
    check(badResponses.length === 0, `desktop: 4xx/5xx responses ${JSON.stringify(badResponses)}`);
    report.desktop.consoleErrors = consoleErrors.length;
    report.desktop.pageErrors = pageErrors.length;
    report.desktop.badResponses = badResponses.length;
    await ctx.close();

    report.diffs = {};
    const names = DESKTOP_SHOTS.map((s) => s[0]);
    for (let i = 0; i < names.length - 1; i++) {
      const pct = await pixelDiff(browser, files[names[i]], files[names[i + 1]]);
      report.diffs[`${names[i]}->${names[i + 1]}`] = Number(pct.toFixed(2));
      check(
        pct > MIN_DIFF_PCT,
        `pixel diff ${names[i]}->${names[i + 1]} is ${pct.toFixed(2)}%, needs > ${MIN_DIFF_PCT}%`,
      );
    }
  }

  {
    const { ctx, page, consoleErrors, pageErrors, badResponses } = await openPage(browser, MOBILE);
    await shoot(page, MOBILE, MOBILE_SHOTS, report, "mobile");
    const overflow = await overflowOf(page);
    check(overflow.sw <= overflow.iw, `mobile: horizontal overflow ${overflow.sw} > ${overflow.iw}`);
    report.mobile.overflow = overflow;
    check(consoleErrors.length === 0, `mobile: console errors ${JSON.stringify(consoleErrors)}`);
    check(pageErrors.length === 0, `mobile: page errors ${JSON.stringify(pageErrors)}`);
    check(badResponses.length === 0, `mobile: 4xx/5xx responses ${JSON.stringify(badResponses)}`);
    report.mobile.consoleErrors = consoleErrors.length;
    report.mobile.pageErrors = pageErrors.length;
    await ctx.close();
  }

  {
    // Reduced motion: no Lenis smoothing and the frame snaps straight to the scroll position.
    const { ctx, page } = await openPage(browser, DESKTOP, { reducedMotion: "reduce" });
    const lenis = await page.evaluate(() => document.documentElement.classList.contains("lenis"));
    await page.evaluate(() => {
      const runway = document.querySelector('[data-testid="runway"]');
      const stage = document.querySelector('[data-testid="stage"]');
      window.scrollTo(
        0,
        runway.getBoundingClientRect().top + window.scrollY + 0.5 * (runway.offsetHeight - stage.offsetHeight),
      );
    });
    await page.waitForTimeout(300);
    const info = await stageInfo(page);
    report.reducedMotion = { lenis, ...info };
    check(!lenis, "reduced motion: Lenis still active");
    check(info.frame === Math.round(0.5 * (FRAME_COUNT - 1)), `reduced motion: frame ${info.frame} did not snap`);
    await ctx.close();
  }

  await browser.close();
  report.failures = fail;
  console.log(JSON.stringify(report, null, 1));
  process.exit(fail.length ? 1 : 0);
})().catch((e) => {
  console.error("verify crashed:", e);
  process.exit(2);
});
