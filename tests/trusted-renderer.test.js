const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { isTrustedAppUrl } = require("../desktop/trusted-renderer");

const appPath = path.resolve(__dirname, "..", "index.html");
const appUrl = pathToFileURL(appPath).href;

test("allows only the exact PAMS entry point", () => {
  assert.equal(isTrustedAppUrl(appUrl, appPath), true);
  assert.equal(isTrustedAppUrl(appUrl + "#settings", appPath), true);
});

test("rejects other local HTML files, lookalike names and remote origins", () => {
  assert.equal(isTrustedAppUrl(pathToFileURL(path.join(__dirname, "index.html")).href, appPath), false);
  assert.equal(isTrustedAppUrl(pathToFileURL(appPath + ".backup").href, appPath), false);
  assert.equal(isTrustedAppUrl("https://example.com/index.html", appPath), false);
  assert.equal(isTrustedAppUrl("not-a-url", appPath), false);
  assert.equal(isTrustedAppUrl(appUrl, path.join(__dirname, "missing.html")), false);
});

test("rejects malformed or missing URL arguments", () => {
  assert.equal(isTrustedAppUrl(null, appPath), false);
  assert.equal(isTrustedAppUrl(appUrl, null), false);
});
