# BullModel Chrome Extension (MV3)

Compare live AI model pricing, prompt-cache rates, and real-time throughput (`tok/s`, `TTFT`) across **240+ models** directly from your browser toolbar — without entering an API key.

![BullModel Store Preview](store-assets/screenshot-1-1280x800.png)

## Features

- **Live Catalog + Offline Snapshot Fallback**: Reads `https://www.bullmodel.com/assets/price-compare.json` and falls back cleanly to a bundled snapshot when offline.
- **Budget & Prompt Cache Calculator**: Switch between `$1`, `$5`, and `$20` tiers and toggle prompt caching to preview estimated token mileage.
- **1-Click Client Setup**: Copy any model ID or ready-to-run setup snippet for **Claude Code**, **Codex CLI**, and **Python OpenAI SDK**.
- **Privacy First (MV3)**: Zero telemetry, zero `<all_urls>`, zero remote code execution, and zero API keys collected inside the extension.

## Install Unpacked Locally (Developer Mode)

1. Open `chrome://extensions` in Chrome or Edge.
2. Enable **Developer mode** in the top-right corner.
3. Click **Load unpacked** and select this repository folder (containing `manifest.json`).

## Development & Packaging

```bash
npm test      # Runs Node unit tests & Manifest V3 / PNG checks
npm run package  # Builds clean Chrome Web Store zip -> dist/bullmodel-chrome-v1.0.0.zip
```

See [CHROMEWEBSTORE.md](CHROMEWEBSTORE.md) for the complete Chrome Web Store listing copy, single-purpose statement, permission justifications, and privacy disclosures.

## Links

- Live Pricing & Speed Benchmarks: https://www.bullmodel.com/compare/
- Console & API Keys: https://www.bullmodel.com/console/sign-in
- Privacy Policy: https://www.bullmodel.com/privacy/
