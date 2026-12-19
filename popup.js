import {
  CACHE_KEY,
  CACHE_TTL_MS,
  PREFS_KEY,
  PRICE_FEED_URL,
  buildClientSnippet,
  estimateBudgetTokens,
  filterAndSortModels,
  formatPrice,
  formatTokenCount,
  normalizeCatalog,
  pickDefaultModel,
} from "./pricing.js";

const PAGE_LIMIT = 50;

const state = {
  models: [],
  filtered: [],
  selectedId: "",
  budgetUsd: 1,
  useCache: false,
  query: "",
  provider: "all",
  sortBy: "discount",
  showAll: false,
  source: "snapshot",
  updatedAt: null,
};

const els = {
  feedStatus: document.getElementById("feed-status"),
  refreshBtn: document.getElementById("refresh-btn"),
  searchInput: document.getElementById("search-input"),
  providerSelect: document.getElementById("provider-select"),
  sortSelect: document.getElementById("sort-select"),
  budgetButtons: Array.from(document.querySelectorAll(".pill-btn[data-budget]")),
  cacheCheckbox: document.getElementById("cache-checkbox"),
  resultCount: document.getElementById("result-count"),
  modelList: document.getElementById("model-list"),
  showMoreBtn: document.getElementById("show-more-btn"),
  selectedHeading: document.getElementById("selected-model-heading"),
  selectedBudget: document.getElementById("selected-model-budget"),
  copyButtons: Array.from(document.querySelectorAll(".copy-btn[data-target]")),
  liveStatus: document.getElementById("live-status"),
};

function hasChromeStorage() {
  return typeof chrome !== "undefined" && Boolean(chrome.storage?.local);
}

async function storageGet(key) {
  if (!hasChromeStorage()) return undefined;
  const result = await chrome.storage.local.get(key);
  return result[key];
}

async function storageSet(key, value) {
  if (!hasChromeStorage()) return;
  await chrome.storage.local.set({ [key]: value });
}

async function savePrefs() {
  await storageSet(PREFS_KEY, {
    budgetUsd: state.budgetUsd,
    useCache: state.useCache,
    sortBy: state.sortBy,
    provider: state.provider,
    selectedId: state.selectedId,
  });
}

async function loadSnapshotCatalog() {
  const url =
    typeof chrome !== "undefined" && chrome.runtime?.getURL
      ? chrome.runtime.getURL("data/snapshot.json")
      : "./data/snapshot.json";
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to read bundled snapshot");
  const raw = await res.json();
  return normalizeCatalog(raw);
}

async function fetchLiveCatalog() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(PRICE_FEED_URL, {
      cache: "no-store",
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const raw = await res.json();
    const catalog = normalizeCatalog(raw);
    if (catalog.models.length === 0) throw new Error("Empty live catalog");
    await storageSet(CACHE_KEY, {
      fetchedAt: Date.now(),
      updatedAt: catalog.updatedAt,
      models: catalog.models,
    });
    return { ...catalog, source: "live" };
  } finally {
    clearTimeout(timer);
  }
}

async function loadCatalog(forceLive = false) {
  if (!forceLive) {
    const cached = await storageGet(CACHE_KEY);
    if (cached && Array.isArray(cached.models) && cached.models.length > 0) {
      applyCatalog(cached, Date.now() - cached.fetchedAt < CACHE_TTL_MS ? "cached" : "snapshot");
      if (Date.now() - cached.fetchedAt >= CACHE_TTL_MS) {
        void refreshLiveQuietly();
      }
      return;
    }
  }

  try {
    const live = await fetchLiveCatalog();
    applyCatalog(live, "live");
  } catch {
    const fallback = await loadSnapshotCatalog();
    applyCatalog(fallback, "snapshot");
  }
}

async function refreshLiveQuietly() {
  els.refreshBtn.dataset.loading = "true";
  try {
    const live = await fetchLiveCatalog();
    applyCatalog(live, "live");
  } catch {
    // Keep existing cached or snapshot catalog silently
  } finally {
    delete els.refreshBtn.dataset.loading;
  }
}

function applyCatalog(catalog, source) {
  state.models = catalog.models;
  state.updatedAt = catalog.updatedAt || null;
  state.source = source;

  populateProviderOptions();

  if (!state.selectedId || !state.models.some((m) => m.id === state.selectedId)) {
    const def = pickDefaultModel(state.models);
    state.selectedId = def ? def.id : "";
  }

  render();
}

function populateProviderOptions() {
  const prev = state.provider;
  const counts = new Map();
  for (const m of state.models) {
    counts.set(m.prov, (counts.get(m.prov) || 0) + 1);
  }

  const opts = [];
  const allOpt = document.createElement("option");
  allOpt.value = "all";
  allOpt.textContent = `All providers (${state.models.length})`;
  opts.push(allOpt);

  const sortedProviders = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  for (const [prov, count] of sortedProviders) {
    const opt = document.createElement("option");
    opt.value = prov;
    opt.textContent = `${prov} (${count})`;
    opts.push(opt);
  }

  els.providerSelect.replaceChildren(...opts);
  if (prev === "all" || counts.has(prev)) {
    els.providerSelect.value = prev;
  } else {
    state.provider = "all";
    els.providerSelect.value = "all";
  }
}

function renderStatus() {
  const sourceLabel =
    state.source === "live"
      ? "Live pricing"
      : state.source === "cached"
        ? "Cached live"
        : "Offline snapshot";
  els.feedStatus.textContent = `${sourceLabel} · ${state.models.length} models`;
}

function renderModelRow(model) {
  const li = document.createElement("li");
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "model-row";
  btn.dataset.modelId = model.id;
  btn.setAttribute("aria-pressed", String(model.id === state.selectedId));

  const top = document.createElement("div");
  top.className = "model-top";

  const idSpan = document.createElement("span");
  idSpan.className = "model-id";
  idSpan.textContent = model.id;

  const badges = document.createElement("div");
  badges.className = "badges";

  const provSpan = document.createElement("span");
  provSpan.className = "prov-badge";
  provSpan.textContent = model.prov;
  badges.appendChild(provSpan);

  if (model.discPct > 0) {
    const discSpan = document.createElement("span");
    discSpan.className = "disc-badge";
    discSpan.textContent = `-${Math.round(model.discPct)}%`;
    badges.appendChild(discSpan);
  }

  top.append(idSpan, badges);

  const metrics = document.createElement("div");
  metrics.className = "model-metrics";

  const prices = document.createElement("span");
  const est = estimateBudgetTokens(model, state.budgetUsd, { useCache: state.useCache });
  const inPrefix = state.useCache && model.cacheInPerM !== null ? "Cache" : "In";
  const speedText = model.tps !== null ? ` · ${Math.round(model.tps)} tok/s` : "";
  prices.textContent = `${inPrefix} ${formatPrice(est.effectiveInPerM)} · Out ${formatPrice(model.outputPerM)}${speedText}`;

  const budgetSpan = document.createElement("span");
  budgetSpan.className = "budget-estimate";
  budgetSpan.textContent = `${formatTokenCount(est.blendedTokens)} / $${state.budgetUsd}`;

  metrics.append(prices, budgetSpan);
  btn.append(top, metrics);
  li.appendChild(btn);
  return li;
}

function renderDock() {
  const model = state.models.find((m) => m.id === state.selectedId) || null;
  if (!model) {
    els.selectedHeading.textContent = "Select a model";
    els.selectedBudget.textContent = "";
    return;
  }
  els.selectedHeading.textContent = model.id;
  const est = estimateBudgetTokens(model, state.budgetUsd, { useCache: state.useCache });
  els.selectedBudget.textContent = `${formatTokenCount(est.blendedTokens)} tok / $${state.budgetUsd}`;
}

function render() {
  renderStatus();
  state.filtered = filterAndSortModels(state.models, {
    query: state.query,
    provider: state.provider,
    sortBy: state.sortBy,
  });

  els.resultCount.textContent = `${state.filtered.length} models`;

  if (state.filtered.length === 0) {
    const empty = document.createElement("li");
    empty.className = "empty-state";
    empty.textContent = "No models match this search or provider filter.";
    els.modelList.replaceChildren(empty);
    els.showMoreBtn.hidden = true;
    renderDock();
    return;
  }

  const limit = state.showAll ? state.filtered.length : PAGE_LIMIT;
  const slice = state.filtered.slice(0, limit);
  els.modelList.replaceChildren(...slice.map(renderModelRow));

  if (state.filtered.length > limit) {
    els.showMoreBtn.hidden = false;
    els.showMoreBtn.textContent = `Show all ${state.filtered.length} models`;
  } else {
    els.showMoreBtn.hidden = true;
  }

  renderDock();
}

async function copySnippet(target, buttonEl) {
  const snippet = buildClientSnippet(state.selectedId, target);
  try {
    await navigator.clipboard.writeText(snippet);
  } catch {
    // Fallback for restricted preview frames without clipboard permission
    const area = document.createElement("textarea");
    area.value = snippet;
    area.className = "visually-hidden";
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }

  const original = buttonEl.textContent;
  buttonEl.dataset.copied = "true";
  buttonEl.textContent = "Copied!";
  els.liveStatus.textContent = `Copied ${target} setup for ${state.selectedId}`;
  setTimeout(() => {
    delete buttonEl.dataset.copied;
    buttonEl.textContent = original;
  }, 1400);
}

function bindEvents() {
  els.searchInput.addEventListener("input", () => {
    state.query = els.searchInput.value;
    state.showAll = false;
    render();
  });

  els.providerSelect.addEventListener("change", () => {
    state.provider = els.providerSelect.value;
    state.showAll = false;
    render();
    void savePrefs();
  });

  els.sortSelect.addEventListener("change", () => {
    state.sortBy = els.sortSelect.value;
    render();
    void savePrefs();
  });

  for (const btn of els.budgetButtons) {
    btn.addEventListener("click", () => {
      state.budgetUsd = Number(btn.dataset.budget) || 1;
      for (const peer of els.budgetButtons) {
        peer.setAttribute("aria-pressed", String(peer === btn));
      }
      render();
      void savePrefs();
    });
  }

  els.cacheCheckbox.addEventListener("change", () => {
    state.useCache = els.cacheCheckbox.checked;
    render();
    void savePrefs();
  });

  els.modelList.addEventListener("click", (event) => {
    const row = event.target.closest(".model-row[data-model-id]");
    if (!row) return;
    state.selectedId = row.dataset.modelId || "";
    render();
    void savePrefs();
  });

  els.showMoreBtn.addEventListener("click", () => {
    state.showAll = true;
    render();
  });

  els.refreshBtn.addEventListener("click", async () => {
    els.refreshBtn.dataset.loading = "true";
    try {
      await loadCatalog(true);
      els.liveStatus.textContent = `Refreshed ${state.models.length} models`;
    } finally {
      delete els.refreshBtn.dataset.loading;
    }
  });

  for (const btn of els.copyButtons) {
    btn.addEventListener("click", () => {
      void copySnippet(btn.dataset.target, btn);
    });
  }
}

async function init() {
  const prefs = await storageGet(PREFS_KEY);
  if (prefs) {
    if ([1, 5, 20].includes(prefs.budgetUsd)) state.budgetUsd = prefs.budgetUsd;
    if (typeof prefs.useCache === "boolean") state.useCache = prefs.useCache;
    if (typeof prefs.sortBy === "string") state.sortBy = prefs.sortBy;
    if (typeof prefs.provider === "string") state.provider = prefs.provider;
    if (typeof prefs.selectedId === "string") state.selectedId = prefs.selectedId;
  }

  els.cacheCheckbox.checked = state.useCache;
  els.sortSelect.value = state.sortBy;
  for (const btn of els.budgetButtons) {
    btn.setAttribute("aria-pressed", String(Number(btn.dataset.budget) === state.budgetUsd));
  }

  bindEvents();
  await loadCatalog(false);
}

void init();
