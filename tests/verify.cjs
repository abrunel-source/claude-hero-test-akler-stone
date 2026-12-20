// Usage: node tests/verify.cjs <url> <outDir> <prefix>
// Playwright smoke test: 3 viewports, console/page errors, overflow, canvas pixels, controls.
const { chromium } = require("/home/box/.local/lib/node_modules/playwright");
const fs = require("fs");
const path = require("path");

const [url, outDir, prefix] = process.argv.slice(2);
const VIEWPORTS = [
  { w: 1376, h: 1032 },
  { w: 1440, h: 900 },
  { w: 390, h: 844 },
];

const results = [];
const fail = [];
const check = (ok, msg) => {
  if (!ok) fail.push(msg);
};

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({
    executablePath: "/usr/bin/google-chrome",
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
    await page.waitForSelector("canvas[data-renderer]", { timeout: 15000 });
    await page.waitForTimeout(1800);

    const bodyText = await page.evaluate(() => document.body.innerText);
    const loginWall = /vercel.*(log in|login)|authentication required/i.test(bodyText) && !/Shaping Spaces/.test(bodyText);
    const overflow = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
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
      return { renderer: c.dataset.renderer, w: c.width, h: c.height, drawn, dark };
    });
    const headline = await page.evaluate(() => document.querySelector("h1")?.innerText ?? "");

    await page.screenshot({ path: path.join(outDir, `${prefix}-${tag}.png`) });

    check(status === 200, `${tag}: status ${status}`);
    check(!loginWall, `${tag}: login wall`);
    check(overflow.sw <= overflow.iw, `${tag}: horizontal overflow ${overflow.sw} > ${overflow.iw}`);
    check(canvasInfo && canvasInfo.dark > 400, `${tag}: canvas looks blank ${JSON.stringify(canvasInfo)}`);
    check(/Shaping Spaces/.test(headline) && /Endure/.test(headline), `${tag}: headline text ${headline}`);

    const controls = {};
    if (vp.w === 1440) {
      // MENU drawer: open, Escape, reopen, close button, backdrop.
      await page.click('[data-testid="menu-open"]');
      controls.menuOpen = (await page.locator('[data-testid="menu-drawer"]').count()) === 1;
      await page.keyboard.press("Escape");
      controls.menuEscape = (await page.locator('[data-testid="menu-drawer"]').count()) === 0;
      await page.click('[data-testid="menu-open"]');
      await page.click('[data-testid="menu-close"]');
      controls.menuCloseBtn = (await page.locator('[data-testid="menu-drawer"]').count()) === 0;
      await page.click('[data-testid="menu-open"]');
      await page.mouse.click(60, 450);
      controls.menuBackdrop = (await page.locator('[data-testid="menu-drawer"]').count()) === 0;

      // Inquiry modal: open, validate, submit, confirmation, close.
      await page.click('[data-testid="start-project-bottom"]');
      controls.inquiryOpen = (await page.locator('[data-testid="inquiry-modal"]').count()) === 1;
      await page.click('[data-testid="inquiry-submit"]');
      controls.inquiryValidation = (await page.locator('[data-testid="inquiry-error"]').count()) === 1;
      await page.fill('input[name="name"]', "Test Person");
      await page.fill('input[name="email"]', "test@example.com");
      await page.click('[data-testid="inquiry-submit"]');
      controls.inquiryConfirm = (await page.locator('[data-testid="inquiry-confirmation"]').count()) === 1;
      await page.click('[data-testid="inquiry-close"]');
      controls.inquiryClose = (await page.locator('[data-testid="inquiry-modal"]').count()) === 0;
      await page.click('[data-testid="start-project-top"]');
      controls.inquiryTopOpen = (await page.locator('[data-testid="inquiry-modal"]').count()) === 1;
      await page.keyboard.press("Escape");

      // Featured project cycling through all three.
      const titles = [];
      titles.push(await page.locator('[data-testid="feature-title"]').innerText());
      await page.click('[data-testid="feature-next"]');
      titles.push(await page.locator('[data-testid="feature-title"]').innerText());
      await page.click('[data-testid="feature-next"]');
      titles.push(await page.locator('[data-testid="feature-title"]').innerText());
      const idx3 = await page.locator('[data-testid="feature-index"]').innerText();
      await page.click('[data-testid="feature-next"]');
      const wrapped = await page.locator('[data-testid="feature-title"]').innerText();
      await page.click('[data-testid="feature-prev"]');
      const back = await page.locator('[data-testid="feature-title"]').innerText();
      controls.featureTitles = titles;
      controls.featureCycle = new Set(titles).size === 3 && wrapped === titles[0] && back === titles[2] && /03 \/ 03/.test(idx3);

      // Project detail modal.
      await page.click('[data-testid="feature-open"]');
      controls.projectOpen = (await page.locator('[data-testid="project-modal"]').count()) === 1;
      await page.click('[data-testid="project-close"]');
      controls.projectClose = (await page.locator('[data-testid="project-modal"]').count()) === 0;

      for (const [k, v] of Object.entries(controls)) {
        if (typeof v === "boolean") check(v, `${tag}: control ${k} failed`);
      }
    }

    // Mobile: controls reachable and not clipped.
    if (vp.w === 390) {
      const box = await page.locator('[data-testid="feature-card"]').boundingBox();
      controls.mobileCardInView = !!box && box.y + box.height <= vp.h + 1 && box.x >= 0 && box.x + box.width <= vp.w + 1;
      check(controls.mobileCardInView, `${tag}: feature card out of viewport ${JSON.stringify(box)}`);
    }

    check(consoleErrors.length === 0, `${tag}: console errors ${JSON.stringify(consoleErrors)}`);
    check(pageErrors.length === 0, `${tag}: page errors ${JSON.stringify(pageErrors)}`);
    results.push({ viewport: tag, status, overflow, canvas: canvasInfo, consoleErrors, pageErrors, controls });
    await ctx.close();
  }

  await browser.close();
  console.log(JSON.stringify({ url, results, failures: fail }, null, 1));
  process.exit(fail.length ? 1 : 0);
})().catch((e) => {
  console.error("verify crashed:", e);
  process.exit(2);
});
