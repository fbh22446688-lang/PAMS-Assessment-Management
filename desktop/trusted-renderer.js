const path = require("node:path");
const { fileURLToPath } = require("node:url");

/**
 * Permit only the exact packaged PAMS entry point as a renderer origin.
 * Hash navigation remains valid; sibling/local HTML files do not.
 */
function isTrustedAppUrl(rawUrl, appIndexPath) {
  if (typeof rawUrl !== "string" || typeof appIndexPath !== "string") return false;
  try {
    const candidate = new URL(rawUrl);
    if (candidate.protocol !== "file:") return false;
    const candidatePath = path.resolve(fileURLToPath(candidate));
    const expectedPath = path.resolve(appIndexPath);
    const actual = process.platform === "win32" ? candidatePath.toLowerCase() : candidatePath;
    const expected = process.platform === "win32" ? expectedPath.toLowerCase() : expectedPath;
    return actual === expected;
  } catch {
    return false;
  }
}

module.exports = { isTrustedAppUrl };
