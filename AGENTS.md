# AGENTS.md

This file provides guidance for AI coding agents and other automated tools working in this repository.

## Project Overview

TuringNest is a Hugo static site for a personal blog at https://blog.turingzy.cn. The content is primarily Chinese. The customized YinYang theme lives in `themes/yinyang/`, and the site is deployed through Cloudflare Pages.

## Commands

```bash
hugo server -D                         # Start the local server, including drafts
hugo                                   # Build the site into public/
hugo new content posts/<category>/<title>.md   # Create a draft from archetypes/default.md
```

There is no package manager, Makefile, linter, or test suite configured. A successful `hugo` build is the primary validation check. Keep the local Hugo version aligned with the version configured for Cloudflare Pages; see the note at the top of `hugo.toml`.

## Repository Structure

- `content/posts/<category>/` contains posts grouped into categories such as algorithm, backend-development, copy, film-review, others, and travel.
- `content/about.md`, `content/games.md`, `content/travel-map.md`, and `content/photography.md` are the top-level content pages.
- `data/` contains `games.json`, `china-provinces.json`, `travel-spots.yaml`, and `photography.yaml`, providing structured data to dedicated pages.
- `themes/yinyang/layouts/` contains the home, games, travel map, photography, and 404 templates, shared partials, and the search index template `index.json`. The `_default/` directory contains the base, article, list, and taxonomy templates and the Markdown image render hook.
- `themes/yinyang/assets/css/` groups styles under `vendor/`, `base/`, `components/`, and `pages/`. The `styles.html` partial bundles shared CSS and selects the page stylesheet.
- `themes/yinyang/assets/js/` contains shared scripts (`common.js`, `widget.js`) and page scripts (`home.js`, `article.js`, `travel-map.js`).
- `static/` contains files copied directly to the generated site.
- `archetypes/default.md` defines the front matter template for new posts.

## Content Conventions

Posts use YAML front matter. Preserve existing fields and style (`title`, `slug`, `categories`, `date`) when editing or creating content. Fill in the draft's empty `categories` field before publishing. Keep post URLs stable (`/posts/:slug/`).

## Theme Customizations

Key YinYang partials and components:

- `head.html` applies the theme before paint, starts the homepage loading overlay, and includes the page styles, metadata, and KaTeX when applicable.
- `seo.html` generates structured metadata for the current page.
- `header.html`: Navigation, light/dark theme switching, and search trigger
- `search.html` renders the search dialog. `common.js` fetches `index.json` when the dialog opens and ranks matches across titles, categories, and summaries.
- `_default/single.html` renders articles, the table of contents, and Giscus comments. `article.js` handles table of contents interactions and comment session recovery.
- `page.html` identifies the page type for `styles.html` and `scripts.html`. Both asset partials minify and fingerprint their outputs.
- `sponsor.html`: Modal popover for donations/sponsorship (Ko-fi lazy iframe, WeChat/Alipay QR tabs)
- `layouts/index.html` renders the homepage loading overlay, canvas, and heatmap data. `home.js` renders the ink plum animation, poetry, and heatmap. The overlay clears when the DOM and deferred scripts are ready, with a two-second fallback.
- `related.html`: Weighted related post recommendations

Prefer extending the existing theme override points and page templates. Avoid modifying generated files under `public/`.

## Script and Widget Conventions

Third-party scripts and client-side interactions follow a tiered loading and performance strategy:

- `assets/js/common.js` handles uptime, theme switching, code copying, search, external link confirmation, and the gallery lightbox. It also initializes KaTeX when available and provides a fallback for game covers.
- `assets/js/widget.js` loads Mailbike feedback and initializes the sponsor popover. The Ko-fi iframe loads when the international sponsor panel opens.
- Giscus loads on posts through `_default/single.html`. Leaflet loads on the travel map through `styles.html` and `scripts.html`.
- **Analytics & Tracking**: Configured via `params.extraHead` and guarded by `hugo.IsProduction` in `head.html` to prevent dev-environment data contamination.

## Configuration Notes

- The canonical site URL is `https://blog.turingzy.cn`.
- The main content section is `posts`.
- Markdown permits inline math delimited by `$...$`; code highlighting uses the Monokai style with line numbers.
- Math typesetting uses KaTeX (loaded on demand for formula-bearing pages).
- Search index is generated at build time via `layouts/index.json` and fetched on demand.
- Images are commonly hosted on `cdn.img.turingzy.cn`. Regular content images and photography cards open in the unified lightbox, while images wrapped in `<a>` bypass it.
- Giscus comments use the `turingzy-dev/blog-giscus` repository.
- Permalinks for posts use `/posts/:slug/`.

## Validation and Change Scope

After changing templates, configuration, or content, run `hugo`. For interactive pages, also run `hugo server -D` and check the affected route locally. Do not commit `public/`, generated Hugo resources, local editor settings, scripts, or AI-tool configuration unless the task explicitly requires them.
