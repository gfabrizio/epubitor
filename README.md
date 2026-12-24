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

## AI review (local preview)

Run `npm run dev` on localhost. Choose **AI review** at the bottom of the book sidebar. On small screens, open **Book** first.

1. Select **Try local demo** to inspect simulated suggestions and test downloading a copy without a key or network request.
2. For an actual review, choose OpenAI, DeepSeek or OpenRouter. Enter your own provider API key and an available model ID. OpenAI uses the Responses API with a [Platform API key](https://developers.openai.com/codex/auth/). A Codex or ChatGPT session token cannot be used here. DeepSeek and OpenRouter use Chat Completions with JSON output.
3. Choose the current chapter or the entire book. Edit the English or Brazilian Portuguese prompt. Each language has its own local template. Keep secrets out of prompts.
4. **Start review** sends text, metadata, chapter information, layout hints and instructions through a loopback-only Vite route to the selected provider. Long selections are split into independent batches. Provider fees and data policies apply. Cancel stops subsequent requests, but the provider may already have processed the current batch.
5. Inspect each proposed replacement and its reason. Uncheck unwanted changes. Layout suggestions apply to the entire book. **Export revised EPUB** downloads a new file without updating the editor draft. Closing the dialog discards the report and clears the API key field.

The local route accepts same-origin requests on HTTP localhost only. It forwards keys in memory and does not save them. A static build alone cannot run live review. Use a trusted local machine and avoid sharing network traces. The review can miss issues across batches, inline formatting boundaries or complex CSS. Check the final EPUB and reader previews manually.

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
