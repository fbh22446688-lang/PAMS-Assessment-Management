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
  assert.match(css, /font-family:"Vazirmatn","IRANSans","Segoe UI",Tahoma,Arial,sans-serif/);
  assert.doesNotMatch(css, /fonts\.googleapis\.com|fonts\.gstatic\.com/);
});
