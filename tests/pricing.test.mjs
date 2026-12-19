import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  buildClientSnippet,
  estimateBudgetTokens,
  filterAndSortModels,
  formatPrice,
  formatTokenCount,
  normalizeCatalog,
} from "../pricing.js";

const ROOT = path.resolve(import.meta.dirname, "..");

test("normalizeCatalog merges live price-compare shape and skips out-of-stock rows", () => {
  const catalog = normalizeCatalog({
    updatedAt: "2026-12-19T12:00:00Z",
    models: [
      { id: "claude-sonnet-4-6", prov: "Anthropic", ourIn: 1.5, ourOut: 7.5, cacheIn: 0.15, disc: 50, tps: 88, ttft: 0.9, inStock: true },
      { id: "offline-model", prov: "other", ourIn: 1, ourOut: 2, inStock: false },
    ],
  });
  assert.equal(catalog.models.length, 1);
  assert.equal(catalog.models[0].prov, "anthropic");
  assert.equal(catalog.models[0].cacheInPerM, 0.15);
  assert.equal(catalog.updatedAt, "2026-12-19T12:00:00Z");
});

test("filterAndSortModels filters by query/provider and sorts accurately", () => {
  const { models } = normalizeCatalog(
    JSON.parse(readFileSync(path.join(ROOT, "data", "snapshot.json"), "utf8"))
  );
  assert.ok(models.length >= 200, "bundled snapshot should include 200+ in-stock models");

  const anthropic = filterAndSortModels(models, { provider: "anthropic", sortBy: "price-in" });
  assert.ok(anthropic.length > 0);
  assert.ok(anthropic.every((m) => m.prov === "anthropic"));
  for (let i = 1; i < anthropic.length; i++) {
    assert.ok(anthropic[i - 1].inputPerM <= anthropic[i].inputPerM);
  }
});

test("estimateBudgetTokens switches cleanly between standard input and prompt cache", () => {
  const sample = { id: "claude-sonnet-4-6", inputPerM: 1.5, outputPerM: 7.5, cacheInPerM: 0.15 };
  const uncached = estimateBudgetTokens(sample, 1, { useCache: false });
  const cached = estimateBudgetTokens(sample, 1, { useCache: true });

  assert.equal(uncached.effectiveInPerM, 1.5);
  assert.equal(cached.effectiveInPerM, 0.15);
  assert.ok(cached.blendedTokens > uncached.blendedTokens);
  assert.equal(formatPrice(0.15), "$0.15");
  assert.equal(formatTokenCount(cached.blendedTokens).endsWith("K"), true);
});

test("buildClientSnippet emits clean endpoints without tracking parameters", () => {
  const claude = buildClientSnippet("claude-sonnet-4-6", "claude");
  assert.match(claude, /ANTHROPIC_BASE_URL=https:\/\/api\.bullmodel\.com/);
  assert.doesNotMatch(claude, /utm_/);

  const codex = buildClientSnippet("gpt-5.4", "codex");
  assert.match(codex, /OPENAI_BASE_URL=https:\/\/api\.bullmodel\.com\/v1/);
  assert.match(codex, /codex -m gpt-5\.4/);
});

test("manifest, popup CSP, and PNG icons pass Chrome Web Store readiness rules", () => {
  const manifest = JSON.parse(readFileSync(path.join(ROOT, "manifest.json"), "utf8"));
  assert.equal(manifest.manifest_version, 3);
  assert.ok(manifest.description.length <= 132);
  assert.deepEqual(manifest.permissions, ["storage"]);
  assert.deepEqual(manifest.host_permissions, ["https://www.bullmodel.com/*"]);

  for (const size of [16, 48, 128]) {
    const iconPath = path.join(ROOT, manifest.icons[String(size)]);
    const buf = readFileSync(iconPath);
    assert.equal(buf.toString("hex", 0, 8), "89504e470d0a1a0a", `icon-${size} must be valid PNG`);
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    assert.equal(width, size);
    assert.equal(height, size);
    assert.ok(statSync(iconPath).size > 0);
  }

  const popupHtml = readFileSync(path.join(ROOT, "popup.html"), "utf8");
  assert.doesNotMatch(popupHtml, /<script(?![^>]*src=)[^>]*>/i, "no inline scripts allowed");
  assert.doesNotMatch(popupHtml, /\son[a-z]+\s*=/i, "no inline event handlers allowed");
  assert.match(popupHtml, /<meta name="color-scheme" content="light dark">/i);
});
