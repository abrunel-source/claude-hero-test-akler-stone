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
const SECURITY_HEADERS = [
  "content-security-policy",
  "strict-transport-security",
  "x-content-type-options",
  "referrer-policy",
  "x-frame-options",
  "permissions-policy",
];
const MIN_DIFF_PCT = 5;

const STOPS = [
  ["01-blueprint", "blueprint", 0],
  ["02-finished-exterior", "exterior", 0.14],
  ["03-lounge", "lounge", 0.28],
  ["04-gym", "gym", 0.42],
  ["05-pool", "pool", 0.56],
  ["06-sauna", "sauna", 0.7],
  ["07-apartment", "apartment", 0.84],
  ["08-enquire", "enquire", 0.97],
];

const fail = [];
const check = (ok, msg) => {
  if (!ok) fail.push(msg);
};
const count = (page, id) => page.locator(`[data-testid="${id}"]`).count();

/** Scrolls so the hero scroll progress equals `p` and waits for damping, the active stop and a painted frame. */
async function scrollToProgress(page, p, expectedStop) {
  await page.evaluate((f) => {
    const wrap = document.querySelector('[data-testid="hero-scroll"]');
    const stage = document.querySelector('[data-testid="hero"]');
    const top = wrap.getBoundingClientRect().top + window.scrollY;
    window.scrollTo(0, top + f * (wrap.offsetHeight - stage.offsetHeight));
  }, p);
  await page
    .waitForFunction(
      ([t, stop]) => {
        const s = document.querySelector('[data-testid="hero"]');
        return Math.abs(Number(s.dataset.scrollProgress) - t) <= 0.006 && (!stop || s.dataset.activeStop === stop);
      },
      [p, expectedStop],
      { timeout: 20000 },
    )
    .catch(() => undefined);
  await page.waitForTimeout(1600);
}

async function stageInfo(page) {
  return page.evaluate(() => {
    const s = document.querySelector('[data-testid="hero"]');
    return { stop: s.dataset.activeStop, progress: s.dataset.scrollProgress };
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

/** Visible, in-viewport state of the story bubble for a stop. */
async function bubbleState(page, id, vp) {
  return page.evaluate(
    ({ id, w, h }) => {
      const el = document.querySelector(`[data-story-bubble="${id}"]`);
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
    { id, w: vp.w, h: vp.h },
  );
}

async function runInteractions(page) {
  const controls = {};
  await scrollToProgress(page, 0, "blueprint");
  controls.homeLink = (await page.locator('header a[href="#top"]').count()) === 1;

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

  // Chapter rail: clicking a stop scrolls straight there.
  await page.click('[data-chapter-rail] [data-stop="pool"]');
  controls.railNavigates = await page
    .waitForFunction(() => document.querySelector('[data-testid="hero"]').dataset.activeStop === "pool", null, {
      timeout: 20000,
    })
    .then(() => true)
    .catch(() => false);
  controls.railAriaCurrent =
    (await page.locator('[data-chapter-rail] [data-stop="pool"][aria-current="true"]').count()) === 1;

  // Viewing modal from the top pill.
  await page.click('[data-testid="book-viewing-top"]');
  controls.topPillOpensViewing = (await count(page, "viewing-modal")) === 1;
  await page.keyboard.press("Escape");

  // Enquire stop: unit cards, CTA, modal with unit pre-selection, validation and confirmation.
  await scrollToProgress(page, 0.97, "enquire");
  controls.unitCards = (await page.locator('[data-testid="unit-cards"] li').count()) === 3;
  controls.unitCardsVisible = await page.locator('[data-testid="unit-cards"]').isVisible();
  const cta = page.locator('[data-testid="book-viewing-cta"]');
  controls.ctaVisible = (await cta.isVisible()) && /Book a Private Viewing/.test(await cta.innerText());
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

  for (const [k, v] of Object.entries(controls)) check(v, `control ${k} failed`);
  return controls;
}

async function httpChecks(browser) {
  const ctx = await browser.newContext();
  const out = {};
  for (const route of ["/", "/robots.txt", "/sitemap.xml"]) {
    const res = await ctx.request.get(new URL(route, url).toString());
    out[route] = res.status();
    check(res.status() === 200, `HTTP ${route} returned ${res.status()}`);
    if (route === "/") {
      const headers = res.headers();
      const missing = SECURITY_HEADERS.filter((h) => !headers[h]);
      check(missing.length === 0, `missing security headers ${missing.join(",")}`);
      check(!headers["x-powered-by"], "x-powered-by header present");
      check(!/wasm-unsafe-eval/.test(headers["content-security-policy"] || ""), "CSP still allows wasm-unsafe-eval");
      out.csp = headers["content-security-policy"];
    }
  }
  const glb = await ctx.request.get(new URL("/models/architectural-building.glb", url).toString());
  out.removedGlb = glb.status();
  check(glb.status() === 404, `removed GLB still served (${glb.status()})`);
  await ctx.close();
  return out;
}

async function openPage(browser, vp) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, hasTouch: vp.w < 500 });
  const page = await ctx.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  page.on("console", (m) => {
    if (m.type() === "error") consoleErrors.push(m.text());
  });
  page.on("pageerror", (e) => pageErrors.push(String(e)));
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-textures-loaded="true"]', { timeout: 90000, state: "attached" });
  await page.waitForSelector('[data-scene-ready="true"]', { timeout: 90000, state: "attached" });
  await page.waitForTimeout(1500);
  return { ctx, page, consoleErrors, pageErrors };
}

async function overflowOf(page) {
  return page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
}

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" }),
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox"],
  });
  const report = { url, mode };
  report.http = await httpChecks(browser);

  {
    const { ctx, page, consoleErrors, pageErrors } = await openPage(browser, DESKTOP);
    const attrs = await page.evaluate(() => {
      const s = document.querySelector('[data-testid="hero"]');
      return { fallback: s.dataset.webglFallbackReason || null, textureError: s.dataset.textureError || null };
    });
    check(!attrs.fallback && !attrs.textureError, `webgl/texture failure ${JSON.stringify(attrs)}`);
    report.desktop = { stops: [], attrs };
    const files = {};
    for (const [file, stop, p] of STOPS) {
      await scrollToProgress(page, p, stop);
      const dest = path.join(outDir, `${file}.png`);
      await page.screenshot({ path: dest });
      files[file] = dest;
      const info = await stageInfo(page);
      const entry = { file, ...info };
      check(info.stop === stop, `desktop ${file}: active stop ${info.stop}, expected ${stop}`);
      if (["lounge", "gym", "pool", "sauna", "apartment"].includes(stop)) {
        const b = await bubbleState(page, stop, DESKTOP);
        entry.bubble = b;
        check(
          b.exists && b.visible && b.opacity > 0.9 && b.inside,
          `desktop ${stop}: story bubble ${JSON.stringify(b)}`,
        );
      }
      report.desktop.stops.push(entry);
    }
    const overflow = await overflowOf(page);
    check(overflow.sw <= overflow.iw, `desktop: horizontal overflow ${overflow.sw} > ${overflow.iw}`);
    report.desktop.overflow = overflow;
    const landmarks = await page.evaluate(() => ({
      header: document.querySelectorAll("header").length,
      main: document.querySelectorAll("main").length,
      h1: document.querySelectorAll("h1").length,
      footer: document.querySelectorAll("footer").length,
      lang: document.documentElement.lang,
      stageHeight: document.querySelector('[data-testid="hero-scroll"]').offsetHeight / window.innerHeight,
    }));
    check(
      landmarks.header >= 1 && landmarks.main === 1 && landmarks.h1 === 1 && landmarks.footer === 1,
      `desktop: landmarks ${JSON.stringify(landmarks)}`,
    );
    check(landmarks.lang === "en", `desktop: html lang ${landmarks.lang}`);
    check(
      Math.abs(landmarks.stageHeight - 10) < 0.05,
      `desktop: scroll height ${landmarks.stageHeight}vh/100, expected 10`,
    );
    report.desktop.landmarks = landmarks;

    report.desktop.controls = await runInteractions(page);
    check(consoleErrors.length === 0, `desktop: console errors ${JSON.stringify(consoleErrors)}`);
    check(pageErrors.length === 0, `desktop: page errors ${JSON.stringify(pageErrors)}`);
    report.desktop.consoleErrors = consoleErrors.length;
    report.desktop.pageErrors = pageErrors.length;
    await ctx.close();

    report.diffs = {};
    for (let i = 0; i < STOPS.length - 1; i++) {
      const a = STOPS[i][0];
      const b = STOPS[i + 1][0];
      const pct = await pixelDiff(browser, files[a], files[b]);
      report.diffs[`${a}->${b}`] = Number(pct.toFixed(2));
      check(pct > MIN_DIFF_PCT, `pixel diff ${a}->${b} is ${pct.toFixed(2)}%, needs > ${MIN_DIFF_PCT}%`);
    }
  }

  {
    const { ctx, page, consoleErrors, pageErrors } = await openPage(browser, MOBILE);
    report.mobile = { stops: [] };
    for (const [file, stop, p] of [
      ["mobile-05-pool", "pool", 0.56],
      ["mobile-07-apartment", "apartment", 0.84],
    ]) {
      await scrollToProgress(page, p, stop);
      await page.screenshot({ path: path.join(outDir, `${file}.png`) });
      const b = await bubbleState(page, stop, MOBILE);
      report.mobile.stops.push({ file, bubble: b });
      check(b.exists && b.visible && b.opacity > 0.9 && b.inside, `mobile ${stop}: story bubble ${JSON.stringify(b)}`);
    }
    const overflow = await overflowOf(page);
    check(overflow.sw <= overflow.iw, `mobile: horizontal overflow ${overflow.sw} > ${overflow.iw}`);
    report.mobile.overflow = overflow;
    check(consoleErrors.length === 0, `mobile: console errors ${JSON.stringify(consoleErrors)}`);
    check(pageErrors.length === 0, `mobile: page errors ${JSON.stringify(pageErrors)}`);
    report.mobile.consoleErrors = consoleErrors.length;
    report.mobile.pageErrors = pageErrors.length;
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
