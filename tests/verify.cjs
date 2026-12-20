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
const MIN_DIFF_PCT = 3;

const fail = [];
const check = (ok, msg) => {
  if (!ok) fail.push(msg);
};

const count = (page, id) => page.locator(`[data-testid="${id}"]`).count();

/** Scrolls so the hero scroll progress equals `fraction` (1 also reveals half a viewport of the next section). */
async function scrollToStage(page, fraction) {
  const target = await page.evaluate((f) => {
    const wrap = document.querySelector('[data-testid="hero-scroll"]');
    const stage = document.querySelector('[data-testid="hero"]');
    const top = wrap.getBoundingClientRect().top + window.scrollY;
    const range = wrap.offsetHeight - stage.offsetHeight;
    const y = top + f * range + (f >= 1 ? window.innerHeight * 0.5 : 0);
    window.scrollTo(0, y);
    return Math.min(1, f);
  }, fraction);
  await page
    .waitForFunction(
      (t) => {
        const p = Number(document.querySelector('[data-testid="hero"]').dataset.scrollProgress);
        return Math.abs(p - t) <= 0.01;
      },
      target,
      { timeout: 15000 },
    )
    .catch(() => undefined);
  await page.waitForTimeout(800);
}

async function stageInfo(page) {
  return page.evaluate(() => {
    const s = document.querySelector('[data-testid="hero"]');
    return { stage: s.dataset.scrollStage, progress: s.dataset.scrollProgress };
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

async function pinsInViewport(page, vp) {
  return page.evaluate(
    ({ w, h }) => {
      const pins = Array.from(document.querySelectorAll("[data-callout-pin]"));
      return pins.map((p) => {
        const r = p.getBoundingClientRect();
        return {
          id: p.dataset.calloutPin,
          text: p.textContent.trim(),
          opacity: Number(getComputedStyle(p).opacity),
          inside: r.left >= 0 && r.top >= 0 && r.right <= w && r.bottom <= h && r.width > 0,
        };
      });
    },
    { w: vp.w, h: vp.h },
  );
}

async function runInteractions(page, tag) {
  const controls = {};
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);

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

  await page.click('[data-testid="start-project-top"]');
  controls.topPillOpensInquiry = (await count(page, "inquiry-modal")) === 1;
  await page.keyboard.press("Escape");

  await page.click('[data-testid="start-project-bottom"]');
  controls.inquiryOpen = (await count(page, "inquiry-modal")) === 1;
  await page.click('[data-testid="inquiry-submit"]');
  controls.inquiryValidation =
    (await count(page, "inquiry-error")) === 1 &&
    (await page.locator('[data-testid="inquiry-error"]').getAttribute("role")) === "alert";
  await page.fill('input[name="name"]', "Test Person");
  await page.fill('input[name="email"]', "not-an-email");
  await page.click('[data-testid="inquiry-submit"]');
  controls.inquiryBadEmail = (await count(page, "inquiry-error")) === 1;
  await page.fill('input[name="email"]', "test@example.com");
  await page.click('[data-testid="inquiry-submit"]');
  controls.inquiryConfirm = (await count(page, "inquiry-confirmation")) === 1;
  controls.inquiryIsPreview = /preview/i.test(await page.locator('[data-testid="inquiry-confirmation"]').innerText());
  await page.click('[data-testid="inquiry-close"]');
  controls.inquiryClose = (await count(page, "inquiry-modal")) === 0;

  const title = () => page.locator('[data-testid="feature-title"]').innerText();
  const titles = [await title()];
  await page.click('[data-testid="feature-next"]');
  titles.push(await title());
  await page.click('[data-testid="feature-next"]');
  titles.push(await title());
  const idx3 = await page.locator('[data-testid="feature-index"]').innerText();
  await page.click('[data-testid="feature-next"]');
  const wrapped = await title();
  await page.click('[data-testid="feature-prev"]');
  const back = await title();
  controls.featureCycle =
    new Set(titles).size === 3 && wrapped === titles[0] && back === titles[2] && /03 \/ 03/.test(idx3);
  await page.click('[data-testid="feature-open"]');
  controls.projectOpen = (await count(page, "project-modal")) === 1;
  await page.click('[data-testid="project-close"]');
  controls.projectClose = (await count(page, "project-modal")) === 0;

  // Selected Works showcase: card opens the detail modal, CTA opens the inquiry.
  await page.locator('[data-testid="work-aarau"]').scrollIntoViewIfNeeded();
  await page.click('[data-testid="work-aarau"]');
  controls.workOpensDetail =
    (await count(page, "project-modal")) === 1 &&
    /Aarau Timber Lofts/.test(await page.locator('[data-testid="project-modal"]').innerText());
  await page.click('[data-testid="project-close"]');
  await page.locator('[data-testid="start-project-works"]').scrollIntoViewIfNeeded();
  await page.click('[data-testid="start-project-works"]');
  controls.worksCta = (await count(page, "inquiry-modal")) === 1;
  await page.keyboard.press("Escape");

  for (const [k, v] of Object.entries(controls)) check(v, `${tag}: control ${k} failed`);
  return controls;
}

async function httpChecks(browser) {
  const ctx = await browser.newContext();
  const out = {};
  for (const route of ["/", "/models/architectural-building.glb", "/robots.txt", "/sitemap.xml"]) {
    const res = await ctx.request.get(new URL(route, url).toString());
    out[route] = res.status();
    check(res.status() === 200, `HTTP ${route} returned ${res.status()}`);
    if (route === "/") {
      const headers = res.headers();
      const missing = SECURITY_HEADERS.filter((h) => !headers[h]);
      check(missing.length === 0, `missing security headers ${missing.join(",")}`);
      check(!headers["x-powered-by"], "x-powered-by header present");
      check(/wasm-unsafe-eval/.test(headers["content-security-policy"] || ""), "CSP lacks wasm-unsafe-eval");
      out.csp = headers["content-security-policy"];
    }
  }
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
  await page.waitForSelector('[data-model-loaded="true"]', { timeout: 60000 });
  await page.waitForTimeout(1200);
  return { ctx, page, consoleErrors, pageErrors };
}

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" }),
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox"],
  });
  const report = { url, mode };

  report.http = await httpChecks(browser);

  // Desktop: four scroll stages, shots and pixel diffs.
  {
    const { ctx, page, consoleErrors, pageErrors } = await openPage(browser, DESKTOP);
    const stages = [
      ["00", 0, "stage-1"],
      ["35", 0.35, "stage-2"],
      ["70", 0.7, "stage-3"],
      ["100", 1, "stage-4"],
    ];
    report.desktop = { stages: [] };
    const files = {};
    for (const [label, fraction, expectedStage] of stages) {
      await scrollToStage(page, fraction);
      const file = path.join(outDir, `stage-${label}.png`);
      await page.screenshot({ path: file });
      files[label] = file;
      const info = await stageInfo(page);
      report.desktop.stages.push({ label, ...info });
      check(info.stage === expectedStage, `desktop ${label}%: stage ${info.stage}, expected ${expectedStage}`);
    }

    const overflow = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    check(overflow.sw <= overflow.iw, `desktop: horizontal overflow ${overflow.sw} > ${overflow.iw}`);
    report.desktop.overflow = overflow;

    const landmarks = await page.evaluate(() => ({
      header: document.querySelectorAll("header").length,
      main: document.querySelectorAll("main").length,
      h1: document.querySelectorAll("h1").length,
      footer: document.querySelectorAll("footer").length,
      lang: document.documentElement.lang,
    }));
    check(
      landmarks.header >= 1 && landmarks.main === 1 && landmarks.h1 === 1 && landmarks.footer === 1,
      `desktop: landmarks ${JSON.stringify(landmarks)}`,
    );
    check(landmarks.lang === "en", `desktop: html lang ${landmarks.lang}`);
    report.desktop.landmarks = landmarks;

    // Callouts at 70%.
    await scrollToStage(page, 0.7);
    const pins = await pinsInViewport(page, DESKTOP);
    report.desktop.pins = pins;
    check(pins.length === 3, `desktop: expected 3 callout pins, found ${pins.length}`);
    for (const p of pins) check(p.inside && p.opacity > 0.9, `desktop: pin ${p.id} not visible inside viewport`);

    // Charcoal Selected Works at 100%.
    await scrollToStage(page, 1);
    const works = await page.evaluate(() => {
      const el = document.querySelector('[data-section="selected-works"]');
      const r = el.getBoundingClientRect();
      return {
        bg: getComputedStyle(el).backgroundColor,
        top: r.top,
        visible: r.top < window.innerHeight && r.bottom > 0,
        heading: el.querySelector("h2")?.textContent,
        cards: el.querySelectorAll('[data-testid^="work-"]').length,
      };
    });
    report.desktop.works = works;
    check(works.bg === "rgb(17, 18, 20)", `desktop: selected works bg ${works.bg}`);
    check(
      works.visible && works.heading === "Selected Works" && works.cards === 3,
      `desktop: works ${JSON.stringify(works)}`,
    );

    report.desktop.controls = await runInteractions(page, "desktop");

    check(consoleErrors.length === 0, `desktop: console errors ${JSON.stringify(consoleErrors)}`);
    check(pageErrors.length === 0, `desktop: page errors ${JSON.stringify(pageErrors)}`);
    report.desktop.consoleErrors = consoleErrors.length;
    report.desktop.pageErrors = pageErrors.length;
    await ctx.close();

    report.diffs = {};
    for (const [a, b] of [
      ["00", "35"],
      ["35", "70"],
      ["70", "100"],
    ]) {
      const pct = await pixelDiff(browser, files[a], files[b]);
      report.diffs[`${a}->${b}`] = Number(pct.toFixed(2));
      check(pct > MIN_DIFF_PCT, `pixel diff ${a}->${b} is ${pct.toFixed(2)}%, needs > ${MIN_DIFF_PCT}%`);
    }
  }

  // Mobile: 70% callouts, no overflow, no errors.
  {
    const { ctx, page, consoleErrors, pageErrors } = await openPage(browser, MOBILE);
    await scrollToStage(page, 0.7);
    await page.screenshot({ path: path.join(outDir, "mobile-stage-70.png") });
    const pins = await pinsInViewport(page, MOBILE);
    check(pins.length === 3, `mobile: expected 3 callout pins, found ${pins.length}`);
    for (const p of pins) check(p.inside && p.opacity > 0.9, `mobile: pin ${p.id} not visible inside viewport`);
    const overflow = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    check(overflow.sw <= overflow.iw, `mobile: horizontal overflow ${overflow.sw} > ${overflow.iw}`);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(600);
    const box = await page.locator('[data-testid="feature-card"]').boundingBox();
    const cardOk = !!box && box.y + box.height <= MOBILE.h + 1 && box.x >= 0 && box.x + box.width <= MOBILE.w + 1;
    check(cardOk, `mobile: feature card out of viewport ${JSON.stringify(box)}`);
    check(consoleErrors.length === 0, `mobile: console errors ${JSON.stringify(consoleErrors)}`);
    check(pageErrors.length === 0, `mobile: page errors ${JSON.stringify(pageErrors)}`);
    report.mobile = { pins, overflow, cardOk, consoleErrors: consoleErrors.length, pageErrors: pageErrors.length };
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
