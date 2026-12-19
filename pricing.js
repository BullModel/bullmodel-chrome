export const PRICE_FEED_URL = "https://www.bullmodel.com/assets/price-compare.json";
export const CACHE_KEY = "bullmodel_price_cache_v1";
export const PREFS_KEY = "bullmodel_user_prefs_v1";
export const CACHE_TTL_MS = 2 * 60 * 1000;

/**
 * Normalize either live price-compare.json models or bundled snapshot items
 * into one consistent shape.
 */
export function normalizeCatalog(raw) {
  const updatedAt = raw && !Array.isArray(raw) ? raw.updatedAt || null : null;
  const list = Array.isArray(raw) ? raw : Array.isArray(raw?.models) ? raw.models : [];

  const models = [];
  for (const item of list) {
    if (!item || typeof item.id !== "string" || !item.id) continue;
    if (item.inStock === false) continue;

    const inputPerM = toFiniteNumber(item.ourIn ?? item.in);
    const outputPerM = toFiniteNumber(item.ourOut ?? item.out);
    if (inputPerM === null || outputPerM === null) continue;

    models.push({
      id: item.id,
      prov: normalizeProvider(item.prov, item.id),
      inputPerM,
      outputPerM,
      cacheInPerM: toFiniteNumber(item.cacheIn ?? item.cache),
      discPct: toFiniteNumber(item.disc) ?? 0,
      tps: toFiniteNumber(item.tps),
      ttft: toFiniteNumber(item.ttft),
    });
  }

  return { updatedAt, models };
}

function toFiniteNumber(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return value;
}

function normalizeProvider(prov, id) {
  if (typeof prov === "string" && prov.trim()) {
    return prov.trim().toLowerCase();
  }
  const lower = id.toLowerCase();
  if (lower.startsWith("claude")) return "anthropic";
  if (lower.startsWith("gpt") || /^o\d/.test(lower)) return "openai";
  if (lower.startsWith("gemini")) return "google";
  if (lower.startsWith("deepseek")) return "deepseek";
  if (lower.startsWith("qwen")) return "qwen";
  return "other";
}

/**
 * Filter and sort models deterministically.
 */
export function filterAndSortModels(
  models,
  { query = "", provider = "all", sortBy = "discount" } = {}
) {
  const q = query.trim().toLowerCase();
  const provFilter = provider.trim().toLowerCase();

  const filtered = models.filter((m) => {
    if (provFilter && provFilter !== "all" && m.prov !== provFilter) return false;
    if (!q) return true;
    return m.id.toLowerCase().includes(q) || m.prov.includes(q);
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    if (sortBy === "price-in") {
      return a.inputPerM - b.inputPerM || b.discPct - a.discPct || a.id.localeCompare(b.id);
    }
    if (sortBy === "speed") {
      const tpsA = a.tps ?? -1;
      const tpsB = b.tps ?? -1;
      return tpsB - tpsA || a.inputPerM - b.inputPerM;
    }
    if (sortBy === "ttft") {
      const ttftA = a.ttft ?? Number.POSITIVE_INFINITY;
      const ttftB = b.ttft ?? Number.POSITIVE_INFINITY;
      return ttftA - ttftB || a.inputPerM - b.inputPerM;
    }
    // Default: highest discount % first, then live speed
    return b.discPct - a.discPct || (b.tps ?? 0) - (a.tps ?? 0) || a.id.localeCompare(b.id);
  });

  return sorted;
}

/**
 * Compute estimated tokens purchasable for a given USD budget (default $1).
 * Uses 80% input / 20% output blend unless only input or output is queried.
 */
export function estimateBudgetTokens(model, budgetUsd = 1, { useCache = false } = {}) {
  if (!model || !Number.isFinite(budgetUsd) || budgetUsd <= 0) {
    return { inputTokens: 0, outputTokens: 0, blendedTokens: 0, effectiveInPerM: 0 };
  }
  const effectiveInPerM =
    useCache && model.cacheInPerM !== null && model.cacheInPerM >= 0
      ? model.cacheInPerM
      : model.inputPerM;

  const inputTokens =
    effectiveInPerM > 0 ? Math.floor((budgetUsd / effectiveInPerM) * 1_000_000) : 0;
  const outputTokens =
    model.outputPerM > 0 ? Math.floor((budgetUsd / model.outputPerM) * 1_000_000) : 0;

  // Typical coding-agent ratio: 4 parts prompt input : 1 part completion output
  const blendedPricePerM = effectiveInPerM * 0.8 + model.outputPerM * 0.2;
  const blendedTokens =
    blendedPricePerM > 0 ? Math.floor((budgetUsd / blendedPricePerM) * 1_000_000) : 0;

  return { inputTokens, outputTokens, blendedTokens, effectiveInPerM };
}

export function formatPrice(perMillion) {
  if (perMillion === null || !Number.isFinite(perMillion)) return "--";
  if (perMillion === 0) return "$0";
  if (perMillion < 0.01) return `$${perMillion.toFixed(4)}`;
  if (perMillion < 1) return `$${perMillion.toFixed(3).replace(/0+$/, "").replace(/\.$/, "")}`;
  return `$${perMillion.toFixed(2)}`;
}

export function formatTokenCount(count) {
  if (!Number.isFinite(count) || count <= 0) return "--";
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(2)}M`;
  if (count >= 1_000) return `${Math.round(count / 1_000)}K`;
  return `${count}`;
}

/**
 * Generate zero-dependency CLI / SDK copy snippets for the selected model.
 */
export function buildClientSnippet(modelId, target) {
  const safeId = typeof modelId === "string" && modelId ? modelId : "claude-sonnet-4-6";

  switch (target) {
    case "id":
      return safeId;
    case "claude":
      return [
        "ANTHROPIC_BASE_URL=https://api.bullmodel.com \\",
        'ANTHROPIC_API_KEY="sk-your-bullmodel-key" \\',
        `ANTHROPIC_MODEL="${safeId}" \\`,
        "claude",
      ].join("\n");
    case "codex":
      return [
        "OPENAI_BASE_URL=https://api.bullmodel.com/v1 \\",
        'OPENAI_API_KEY="sk-your-bullmodel-key" \\',
        `codex -m ${safeId}`,
      ].join("\n");
    case "python":
      return [
        "from openai import OpenAI",
        "",
        "client = OpenAI(",
        '    base_url="https://api.bullmodel.com/v1",',
        '    api_key="sk-your-bullmodel-key",',
        ")",
        "resp = client.chat.completions.create(",
        `    model="${safeId}",`,
        '    messages=[{"role": "user", "content": "Hello"}],',
        ")",
      ].join("\n");
    default:
      return safeId;
  }
}

export function pickDefaultModel(models) {
  const preferred = [
    "claude-sonnet-4-6",
    "claude-opus-4-6",
    "gpt-5.4",
    "deepseek-chat",
    "gemini-2.5-pro",
  ];
  for (const id of preferred) {
    const found = models.find((m) => m.id === id);
    if (found) return found;
  }
  return models[0] || null;
}
