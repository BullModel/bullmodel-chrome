import { CACHE_KEY, CACHE_TTL_MS, PRICE_FEED_URL, normalizeCatalog } from "./pricing.js";

async function warmPriceCache() {
  try {
    const stored = await chrome.storage.local.get(CACHE_KEY);
    const existing = stored[CACHE_KEY];
    if (existing && Date.now() - existing.fetchedAt < CACHE_TTL_MS) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(PRICE_FEED_URL, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!res.ok) return;
      const raw = await res.json();
      const catalog = normalizeCatalog(raw);
      if (catalog.models.length > 0) {
        await chrome.storage.local.set({
          [CACHE_KEY]: {
            fetchedAt: Date.now(),
            updatedAt: catalog.updatedAt,
            models: catalog.models,
          },
        });
      }
    } finally {
      clearTimeout(timer);
    }
  } catch {
    // Graceful degradation: popup uses bundled snapshot.json if offline.
  }
}

chrome.runtime.onInstalled.addListener(() => {
  void warmPriceCache();
});
