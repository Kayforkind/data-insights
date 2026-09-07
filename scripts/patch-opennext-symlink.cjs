/**
 * Postinstall patch for @opennextjs/aws on Windows.
 *
 * copyTracedFiles.js recreates pnpm-style package symlinks with
 * `symlinkSync(target, to)`. Without a type argument, Windows defaults to a
 * file-symbolic-link, which requires Administrator privileges (EPERM for
 * everyone else) — the build dies on the first linked package (sharp).
 * Junctions need no elevation, so on win32 we pass "junction".
 *
 * Idempotent: safe to run on every npm install. Upstream fix tracked in the
 * backlog; delete this script when the patched version ships.
 */
const fs = require("node:fs");
const path = require("node:path");

const target = path.join(
  __dirname,
  "..",
  "node_modules",
  "@opennextjs",
  "aws",
  "dist",
  "build",
  "copyTracedFiles.js",
);

if (!fs.existsSync(target)) {
  console.log("[patch-opennext] @opennextjs/aws not installed — nothing to patch.");
  process.exit(0);
}

let src = fs.readFileSync(target, "utf8");
if (src.includes('symlinkSync(symlink, to, "junction")')) {
  console.log("[patch-opennext] already patched.");
  process.exit(0);
}

if (src.includes("symlinkSync(symlink, to)")) {
  src = src.replace(
    "symlinkSync(symlink, to)",
    'symlinkSync(symlink, to, process.platform === "win32" ? "junction" : undefined)',
  );
  fs.writeFileSync(target, src);
  console.log("[patch-opennext] patched symlinkSync → junction on win32.");
} else {
  console.log("[patch-opennext] upstream code changed — patch not applied (build may still work).");
}
