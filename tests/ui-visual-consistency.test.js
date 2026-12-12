const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const html = fs.readFileSync(require.resolve("../index.html"), "utf8");
const css = fs.readFileSync(require.resolve("../styles.css"), "utf8");

test("all eight dashboard KPI cards use inline outline SVG icons", () => {
  const cards = [...html.matchAll(/<article class="stat-card">([\s\S]*?)<\/article>/g)].slice(0, 8);
  assert.equal(cards.length, 8, "dashboard must retain eight KPI cards");
  for (const [index, match] of cards.entries()) {
    assert.match(match[1], /class="stat-icon [^"]+" aria-hidden="true">\s*<svg viewBox="0 0 24 24"/, `KPI card ${index + 1} must use an inline SVG icon`);
  }
  assert.doesNotMatch(cards.map(x => x[1]).join("\n"), /[▤▥⚑♙＄]/, "legacy decorative glyph icons must not return");
});

test("shared module form and table typography styles are present", () => {
  assert.match(css, /\.master-module \.panel-title h3/);
  assert.match(css, /\.master-module input,\.master-module select,\.master-module textarea/);
  assert.match(css, /\.master-module table th/);
  assert.match(css, /:root\[data-theme="dark"\] \.master-module form/);
});

test("typography remains offline-first with local font fallbacks", () => {
  assert.match(css, /--font-ui:"Vazirmatn","IRANSans","Segoe UI",Tahoma,Arial,sans-serif/);
  assert.doesNotMatch(css, /fonts\.googleapis\.com|fonts\.gstatic\.com/);
});

test("PAMS identity is bilingual and uses the bundled SVG emblem", () => {
  assert.match(html, /Post-Clearance Audit Management System/);
  assert.match(html, /سیستم مدیریت نظارت پس از ترخیص اموال گمرک/);
  assert.match(html, /assets\/pams-logo\.svg/);
  assert.match(css, /\.brand-logo/);
  assert.match(css, /\.brand-copy small\[lang="en"\]/);
});
test("mobile menu and navigation use consistent outline SVG icons", () => {
  assert.match(html, /id="menuToggle"[\s\S]*?<svg viewBox="0 0 24 24"/);
  assert.match(css, /\.icon-btn\.mobile-menu svg/);
});

test("Dari and English typography is bundled locally for offline desktop use", () => {
  const pkg = JSON.parse(fs.readFileSync(require.resolve("../package.json"), "utf8"));
  assert.equal(pkg.dependencies["@fontsource/vazirmatn"], "5.3.0");
  assert.match(css, /vazirmatn-arabic-400-normal\\.woff2/);
  assert.match(css, /vazirmatn-arabic-700-normal\\.woff2/);
  assert.match(css, /vazirmatn-latin-400-normal\\.woff2/);
  assert.match(css, /vazirmatn-latin-700-normal\\.woff2/);
  assert.doesNotMatch(css, /https?:\\/\\/[^)]*\\.(?:woff2?|ttf)/i);
});

test("Windows installer is configured to generate and use the PAMS ICO emblem", () => {
  const pkg = JSON.parse(fs.readFileSync(require.resolve("../package.json"), "utf8"));
  const script = fs.readFileSync(require.resolve("../scripts/create-windows-icon.ps1"), "utf8");
  assert.equal(pkg.build.win.icon, "assets/pams.ico");
  assert.match(pkg.scripts["prebuild:win"], /create-windows-icon\\.ps1/);
  assert.match(script, /pams\\.ico/);
  assert.match(script, /ImageFormat\\]::Png/);
});
