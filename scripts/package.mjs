import { createWriteStream, readFileSync } from "node:fs";
import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(import.meta.dirname, "..");
const manifest = JSON.parse(readFileSync(path.join(ROOT, "manifest.json"), "utf8"));
const outZip = path.join(ROOT, "dist", `bullmodel-chrome-v${manifest.version}.zip`);

const RUNTIME_FILES = [
  "manifest.json",
  "background.js",
  "popup.html",
  "popup.css",
  "popup.js",
  "pricing.js",
  "data/snapshot.json",
  "icons/icon-16.png",
  "icons/icon-48.png",
  "icons/icon-128.png",
];

// Verify every runtime file exists before packaging
for (const rel of RUNTIME_FILES) {
  await stat(path.join(ROOT, rel));
}

// Use Python zipfile cleanly for deterministic cross-platform zip paths with forward slashes
const pyScript = `
import os, zipfile
root = ${JSON.stringify(ROOT)}
out_zip = ${JSON.stringify(outZip)}
files = ${JSON.stringify(RUNTIME_FILES)}
os.makedirs(os.path.dirname(out_zip), exist_ok=True)
with zipfile.ZipFile(out_zip, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
    for rel in files:
        zf.write(os.path.join(root, rel), arcname=rel)
print("Packaged:", out_zip, os.path.getsize(out_zip), "bytes")
`;

execFileSync("python", ["-c", pyScript], { stdio: "inherit" });
