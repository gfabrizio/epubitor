# Epubitor

[![Tests](https://github.com/gfabrizio/epubitor/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/gfabrizio/epubitor/actions/workflows/tests.yml)
[![Playwright](https://img.shields.io/badge/Playwright-Chromium-247748)](tests/editor.spec.js)
[![EPUBCheck](https://img.shields.io/badge/EPUBCheck-5.2.1-6640dc)](.github/workflows/tests.yml)
[![License](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](LICENSE)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-gfabrizio-FFDD00?logo=buymeacoffee&logoColor=black)](https://www.buymeacoffee.com/gfabrizio)

Epubitor is a browser editor for reflowable EPUB books. Write a chapter, adjust the layout, and see how the pages might break on Kindle and Kobo screens.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/dark.png">
  <img src="docs/editor.png" alt="Epubitor with chapter navigation, manuscript and paginated preview">
</picture>

## Run locally

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. The first session includes an editable sample book. To build a static site, run `npm run build` and serve `dist/` over HTTPS or localhost.

## Edit and export

1. Select **Open** to import an EPUB 2 or 3 file, or **New book** to start an EPUB 3. Click the cover to change the title, author, book language or cover image.
2. Use **+** to add a chapter and **…** to rename, reorder or delete one. Edit the manuscript in the center pane. Pasted text loses its original formatting.
3. Use **Book layout** to set margins, line spacing and paragraph indentation in the exported CSS. The **Aa** controls change the preview only.
4. Pick a device and use the arrows to turn pages. Page numbers restart in each chapter.
5. Select **Export EPUB** or press **Ctrl+S** or **⌘S** to download a copy. Review it in Kindle Previewer and on your target devices before publishing.

The browser stores **one local EPUB draft** in IndexedDB. Wait for **Saved locally** before closing the tab. Download a copy before switching books, changing browsers or clearing site data. Editing and EPUB export run locally. AI review is optional and sends selected content to your provider only when you start a review.

## AI review

Review a chapter or an entire book, compare suggested corrections, and download a separate EPUB with only the changes you approve. **Your original draft stays unchanged.**

Run `npm run dev` and open **AI review** at the bottom of the book sidebar. On small screens, select **Book** first. To explore the workflow without an API key, select **Try local demo**. The demo generates sample suggestions locally and sends nothing to a provider.

### Set up a review

1. Choose **OpenAI / Codex**, **DeepSeek** or **OpenRouter**. Enter a model ID available to your account and your provider’s API key. For OpenAI, use a [Platform API key](https://developers.openai.com/codex/auth/) instead of a ChatGPT or Codex session token.
2. Under **Review scope**, choose **Current chapter** or **Entire book**. Start with one chapter to see how the model handles your writing style.
3. Choose English or Brazilian Portuguese for the prompt and report, independently of the interface language. The default prompts ask the model to preserve the manuscript’s language and voice while checking grammar, punctuation, consistency, margins, indentation, spacing and publication readiness.
4. Edit **Editorial prompt** to add instructions such as “Preserve regional dialogue and flag inconsistent character names.” The browser remembers each language’s edits separately. **Restore default** resets the selected template.
5. Select **Start review** to send the request. Long selections are reviewed in batches. **Cancel** stops further requests, though the provider may already have processed the current batch.

<img src="docs/ai-review-setup.png" width="650" alt="AI review settings with OpenAI selected, an empty API key field, current chapter scope and the editable English prompt">

### Choose corrections and export

Each suggestion shows the original text in red, the proposed replacement in green and a brief explanation. **Manual checks** lists issues for you to investigate. Uncheck changes you want to skip. **Layout changes apply to the whole book**, even when you review just one chapter.

In this demo, the punctuation change is selected and the margin change is unchecked. **Export revised EPUB (1)** downloads a copy with the punctuation change and keeps the original 6% margins.

<img src="docs/ai-review-report.png" width="650" alt="Local demo report with one punctuation change selected and a proposed margin reduction from 6% to 5% unchecked">

Closing the dialog discards the report and clears the API key field. Open the downloaded copy to inspect it before publishing. Review can miss issues across batches, inline formatting boundaries and complex CSS.

### Privacy and costs

Live review requires the local Vite server. A static build alone supports the demo only. The local route forwards the API key in memory and sends the selected text, metadata, chapter information, layout hints and prompt to your chosen provider. Provider fees and data policies apply. Keep secrets out of saved prompts and avoid sharing network traces.

## Interface and previews

English is the default. Select **PT-BR** for Brazilian Portuguese. The interface uses Lato and follows the system theme until you select light or dark mode. The browser remembers the language, theme and device. Changing interface preferences leaves the manuscript and exported typography intact.

| Reader | Preview profiles |
| --- | --- |
| Kindle | Basic, Paperwhite 6″, 6.8″ and 7″, Oasis 7″, Colorsoft 7″ |
| Kindle Scribe | 10.2″, 11″ and Colorsoft 11″ |
| Kobo | Clara and Libra |

These [profiles](src/devices.js) approximate the reading area using browser CSS. Monochrome profiles use grayscale. Colorsoft profiles reduce saturation. Screen colors, fonts, margins and page breaks can differ after KDP conversion or on physical devices. Publishing is manual.

## Compatibility

- Imports require XHTML reading content. Limits are 100 MB compressed and 150 MB unpacked. Encrypted content and obfuscated fonts are unsupported.
- Structural edits rebuild the table of contents with one entry per reading file. Check internal links after deleting chapters.
- Keep the original file for fixed layouts, SVG, math, scripts or multimedia. Visual editing can remove complex markup. Replacing the package cover may leave a separate cover page unchanged.

## Tests

```sh
npx playwright install chromium
npm test
```

The [CI workflow](.github/workflows/tests.yml) builds the app, runs Chromium tests and checks exported files in `test-results/` with EPUBCheck. Tests cover editing, persistence, reimport, navigation, images, interface preferences and automated accessibility checks at three screen widths.

## License

[MIT + NO CLAUDE License (MITNC-1.0)](LICENSE) · `LicenseRef-MITNC-1.0`. See the [license project](https://github.com/the-shop/mitnc) for background.
