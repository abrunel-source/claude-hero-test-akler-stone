// Usage: node tests/verify.cjs <url> [outDir] [prefix]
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

const [url, outDir, prefix = "local"] = process.argv.slice(2);
if (!url) {
  console.error("Usage: node tests/verify.cjs <url> [outDir] [prefix]");
  process.exit(2);
}

const VIEWPORTS = [
  { w: 1376, h: 1032 },
  { w: 1440, h: 900 },
  { w: 390, h: 844 },
];
const SECURITY_HEADERS = [
  "content-security-policy",
  "strict-transport-security",
  "x-content-type-options",
  "referrer-policy",
  "x-frame-options",
  "permissions-policy",
];

const results = [];
const fail = [];
const check = (ok, msg) => {
  if (!ok) fail.push(msg);
};

async function count(page, id) {
  return page.locator(`[data-testid="${id}"]`).count();
}

async function runInteractions(page, tag) {
  const controls = {};

  // MENU drawer: open, Escape, close button, backdrop.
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

  // Inquiry modal: empty submit shows an alert, valid submit shows the preview confirmation.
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

  // Featured project cycling through all three, wrap-around, detail modal.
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

  for (const [k, v] of Object.entries(controls)) check(v, `${tag}: control ${k} failed`);
  return controls;
}

(async () => {
  if (outDir) fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" }),
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox"],
  });

  for (const vp of VIEWPORTS) {
    const tag = `${vp.w}x${vp.h}`;
    const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h } });
    const page = await ctx.newPage();
    const consoleErrors = [];
    const pageErrors = [];
    page.on("console", (m) => {
      if (m.type() === "error") consoleErrors.push(m.text());
    });
    page.on("pageerror", (e) => pageErrors.push(String(e)));

    const resp = await page.goto(url, { waitUntil: "networkidle" });
    const status = resp ? resp.status() : 0;
    const headers = resp ? resp.headers() : {};
    const missing = SECURITY_HEADERS.filter((h) => !headers[h]);
    await page.waitForSelector("canvas[data-renderer]", { timeout: 15000 });
    await page.waitForTimeout(1800);

    const overflow = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    const landmarks = await page.evaluate(() => ({
      header: document.querySelectorAll("header").length,
      main: document.querySelectorAll("main").length,
      h1: document.querySelectorAll("h1").length,
      lang: document.documentElement.lang,
    }));
    const canvasInfo = await page.evaluate(() => {
      const c = document.querySelector("canvas[data-renderer]");
      if (!c) return null;
      const copy = document.createElement("canvas");
      copy.width = c.width;
      copy.height = c.height;
      const g = copy.getContext("2d");
      g.drawImage(c, 0, 0);
      const d = g.getImageData(0, 0, copy.width, copy.height).data;
      let dark = 0;
      let drawn = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] > 40) {
          drawn++;
          if (d[i] < 120 && d[i + 1] < 120 && d[i + 2] < 130) dark++;
        }
      }
      return {
        renderer: c.dataset.renderer,
        reason: c.dataset.webglFallbackReason || null,
        w: c.width,
        h: c.height,
        drawn,
        dark,
      };
    });
    const headline = await page.evaluate(() => document.querySelector("h1")?.innerText ?? "");

    if (outDir) await page.screenshot({ path: path.join(outDir, `${prefix}-${tag}.png`) });

    check(status === 200, `${tag}: status ${status}`);
    check(missing.length === 0, `${tag}: missing security headers ${missing.join(",")}`);
    check(overflow.sw <= overflow.iw, `${tag}: horizontal overflow ${overflow.sw} > ${overflow.iw}`);
    check(
      landmarks.header >= 1 && landmarks.main === 1 && landmarks.h1 === 1,
      `${tag}: landmarks ${JSON.stringify(landmarks)}`,
    );
    check(landmarks.lang === "en", `${tag}: html lang ${landmarks.lang}`);
    check(!!canvasInfo && canvasInfo.dark > 400, `${tag}: canvas looks blank ${JSON.stringify(canvasInfo)}`);
    check(
      !!canvasInfo && (canvasInfo.renderer !== "canvas2d" || !!canvasInfo.reason),
      `${tag}: canvas2d fallback without a recorded reason`,
    );
    check(/Shaping Spaces/.test(headline) && /Endure/.test(headline), `${tag}: headline text ${headline}`);

    let controls = {};
    if (vp.w === 1440) controls = await runInteractions(page, tag);
    if (vp.w === 390) {
      const box = await page.locator('[data-testid="feature-card"]').boundingBox();
      controls.mobileCardInView =
        !!box && box.y + box.height <= vp.h + 1 && box.x >= 0 && box.x + box.width <= vp.w + 1;
      check(controls.mobileCardInView, `${tag}: feature card out of viewport ${JSON.stringify(box)}`);
    }

    check(consoleErrors.length === 0, `${tag}: console errors ${JSON.stringify(consoleErrors)}`);
    check(pageErrors.length === 0, `${tag}: page errors ${JSON.stringify(pageErrors)}`);
    results.push({ viewport: tag, status, missingHeaders: missing, overflow, landmarks, canvas: canvasInfo, controls });
    await ctx.close();
  }

  await browser.close();
  console.log(JSON.stringify({ url, results, failures: fail }, null, 1));
  process.exit(fail.length ? 1 : 0);
})().catch((e) => {
  console.error("verify crashed:", e);
  process.exit(2);
});
