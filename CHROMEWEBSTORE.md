# Chrome Web Store Listing: BullModel — AI Model Pricing & Quick Setup

> Store listing documentation for the Chrome Web Store Developer Dashboard. Keep the plain-text store copy free of code or API internals.

## Store Listing

- **Extension Name:** BullModel — AI Model Pricing & Quick Setup
- **Short Description (130 chars):** Compare live input/output pricing, cache discounts, and speed for 240+ AI models, estimate $1 token budgets, and copy CLI setups.
- **Category:** Developer Tools
- **Language:** English

### Detailed Description (Plain Text for Chrome Web Store)

Compare live AI model pricing, prompt cache rates, and streaming throughput for 240+ models directly from your browser toolbar, without entering an API key or leaving your current page.

FEATURES
• Live Wholesale & Retail Comparison — Search and filter 240+ Anthropic, OpenAI, Google, DeepSeek, and Qwen models with live discount percentages.
• Budget & Prompt Cache Calculator — Switch between $1, $5, and $20 budgets and toggle prompt caching to see estimated token mileage at a glance.
• Real-Time Speed Metrics — Sort by live tokens per second (tok/s) or time-to-first-token (TTFT) alongside input and output rates.
• One-Click CLI & SDK Setup — Copy model IDs or ready-to-paste setup commands for Claude Code, Codex CLI, and OpenAI-compatible Python SDKs.
• Reliable Offline Fallback — Includes a bundled catalog snapshot so you can still look up pricing and copy configurations when offline.

HOW TO USE
1. Click the BullModel icon in the Chrome toolbar.
2. Search for any model or filter by provider and sort order.
3. Choose $1, $5, or $20 and optionally enable Prompt cache to preview estimated tokens.
4. Click a model row, then copy its model ID or ready-to-use setup command.

PRIVACY
BullModel does not require an account, does not ask for an API key inside the extension, and collects zero personal or browsing data. Preferences and cached public price tables remain locally on your device.

PERMISSIONS
• Local preference and catalog storage — Remembers your chosen budget size, sort order, and cached public price catalog on your device.
• Access to bullmodel.com public pricing feed — Retrieves the latest public model price comparison and benchmark table when you open or refresh the popup.

SUPPORT
Questions or bug reports: https://github.com/BullModel/bullmodel-chrome/issues

Version 1.0.0 — Initial public release with 240+ model catalog, prompt cache estimator, and one-click Claude Code, Codex CLI, and Python setup copy.

## Single Purpose Statement

Look up live AI model pricing, speed metrics, and token budget estimates while generating copyable developer client configurations from one toolbar popup.

## Permissions Justification

| Permission / Host | Why It Is Needed |
|-------------------|------------------|
| `storage` | Stores user UI preferences (budget tier, provider filter, sort selection) and caches the public `price-compare.json` catalog strictly on the local device (`chrome.storage.local`). |
| `https://www.bullmodel.com/*` | Fetches the public, unauthenticated JSON pricing and benchmark feed (`https://www.bullmodel.com/assets/price-compare.json`). Zero user data or page content is ever sent. |

## Data Use Disclosure (Privacy Dashboard)

- **Collects user data?** No — zero telemetry, zero analytics, zero browsing history, zero API keys stored or transmitted.
- **Uses `chrome.storage.sync`?** No — local storage only (`chrome.storage.local`).
- **Executes remote code?** No — all HTML, CSS, and JavaScript modules are bundled inside the extension package.

## Privacy Policy & Support

- **Privacy Policy URL:** https://www.bullmodel.com/privacy/
- **Homepage URL:** https://www.bullmodel.com/
- **Support URL:** https://github.com/BullModel/bullmodel-chrome/issues

## Store Graphics Status

- [x] `icons/icon-16.png` (16x16 PNG)
- [x] `icons/icon-48.png` (48x48 PNG)
- [x] `icons/icon-128.png` (128x128 PNG)
- [x] `store-assets/small-promo-440x280.png` (440x280 PNG)
- [x] `store-assets/screenshot-1-1280x800.png` (1280x800 PNG)

## Version History

- **1.0.0 (2026-12-19):** Initial Manifest V3 release.
