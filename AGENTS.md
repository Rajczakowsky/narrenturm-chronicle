# Narrenturm Chronicle — Project Instructions

## What this is
Unofficial fan site for Andrzej Sapkowski's Hussite Trilogy (*Narrenturm*, *Boży bojownicy*, *Lux perpetua*). Polish-only at launch (`pl/`), architected so English (`en/`) can be added later without changing schemas or component structure.

## Locked Stack
- **Framework:** Astro 7.5 (static output) + React islands (`@astrojs/react`)
- **Hosting:** Cloudflare Pages (site) + Cloudflare R2 (images via custom domain)
- **Content:** Astro 7.5 Content Collections (`src/content.config.ts`, `glob()` loaders, strict Zod schemas) storing **YAML** files under `src/content/pl/<collection>/<slug>.yaml`
- **Collections:** `books`, `characters` (full pages), `whos-who` (minor cards), `places`, `battles`, `factions`, `map-stops`, `timeline`
- **Cross-links:** Use Astro `reference()` between collections; compute reverse relationships (backlinks) in `src/lib/content.ts` instead of duplicating lists in YAML.
- **Map:** Leaflet (`react-leaflet`) or MapLibre GL as a React island on `/mapa` using `map-stops` (`lat`, `lon`, `approximate`, route orders) over a georeferenced painted base map.

## Visual Design System
- Follow the existing dark **inferno-codex** large-panel mockups in `/Users/mrsky/Development/Narrenturm/narrenturm-prototype` (near-black/ember browns, dull gold accents, serif headings, readable Polish typography, numbered gold section emblems, sticky desktop index).
- Do NOT introduce generic starter themes or rewrite the visual style.
- Prefer zero-JS Astro components (`src/components/astro/`) for static panels and `<details>` toggles; reserve React (`src/components/react/`) for genuinely interactive islands (Map & Timeline, Who's Who filter/search, tabs, carousels).

## Media & Images
- **Never commit large raw PNG/JPG paintings to Git.** Master art stays on the local Mac; `scripts/sync-media-r2.ts` converts to WebP sizes (`400`, `800`, `1600`) and uploads to Cloudflare R2 with `Cache-Control: public, max-age=31536000, immutable`.
- YAML files reference images ONLY by logical key (e.g. `places/wroclaw/hero`), resolved via `src/lib/media.ts` and `src/data/media-manifest.json`. Missing keys must render a clean styled placeholder, never a broken `<img>`.

## Content, Spoilers & Copyright Rules
- **Books win over history** where they disagree. History notes stay in clearly labelled drill-downs.
- **No book extracts, EPUBs, or PDFs in this repository.** Only short attributed quotes already approved in the content files.
- **Strip internal sections** (`SPRAWDZENIA W TEKŚCIE`, `Luki`, `Do decyzji`, `Do sprawdzenia`) during `.md -> .yaml` conversion—never render them on the site.
- **Spoilers:** Site carries a global spoiler disclaimer; gate only **major spoilers** (deaths, battle outcomes, late-book twists) behind per-book spoiler latches (`I`, `II`, `III`, `history`).
- **URLs:** Polish default routes without `/pl/` prefix (`prefixDefaultLocale: false`: `/postacie/[slug]`, `/miejsca/[slug]`, `/bitwy/[slug]`, `/frakcje/[slug]`, `/ksiazki/[slug]`, `/mapa`).

## Working Conventions
- Run `npx astro check` and `npm run build` to verify schema, TypeScript, and static generation after structural changes.
- Keep `scripts/` (Drive `.md -> .yaml` importer, R2 image sync) outside `src/`.

## Design system & styling (single source of truth)
- `src/styles/tokens.css` (colors, surfaces, ember/gold accents, ink hierarchy, typography, spacing) and `src/styles/base.css` (header, sticky section index, gold section medals, spoiler latch, panel/card frames) are **already extracted and canonical**.
- Import both globally in the base Astro layout (`src/layouts/BaseLayout.astro`).
- **Never** copy inline `<style>` blocks or hardcode hex colors, font families, or spacing values from the HTML mockups — always use variables from `tokens.css` and shared classes from `page-furniture.css`.
- Add page-specific CSS only in scoped Astro `<style>` blocks when a layout genuinely isn't covered by `page-furniture.css`, and keep it using `var(--...)` tokens.

## Visual reference (`../narrenturm-prototype/`, read-only)
- The `../narrenturm-prototype/` folder has been cleaned to contain only the canonical `*-panels.html` reference layouts.
- Use those HTML files strictly for **section order, panel structure, and visual hierarchy** — port layout and motion patterns from prototype CSS onto \`tokens.css` variables, never copy their inline CSS verbatim, dummy text, or hardcoded image paths into the Astro repo.
- Do not modify anything inside `../narrenturm-prototype/`.

## Stack & project rules
- **Astro 7.5+** (static output) + `@astrojs/react` (use React islands only for interactive parts like `/mapa` or client-side filters; keep content pages zero-JS or minimal vanilla JS for spoiler latches).
- **Content:** Polish-only for launch under `src/content/pl/<collection>/*.yaml` validated by `src/content.config.ts` (`import { z } from 'astro/zod'`). Put shared Polish UI/chrome strings in `src/i18n/pl.ts`, not hardcoded in `.astro` files.
- **Media:** Never put full image URLs in YAML. Store logical keys (e.g. `places/wroclaw/hero`) resolved through `src/lib/media.ts`.
- **Repo hygiene:** Never commit book extracts, PDFs, or files from `../content-staging/` into Git.
## Media sync to R2 (`npm run media:sync`)

`scripts/sync-media-r2.ts` uploads only the images the site references. It collects keys from the content YAML, literal keys in `src/`, and keys built in code (character/place/faction `tom-N` and `tom-N-scene`, faction `branch-N`, battle `phase-N` and `side-N`, book `act-N`, circle strips, portraits). Each source becomes 400/800/1600w WebP, never upscaled, stored at `<key>/<hash>/<w>.webp`, where `hash` is the first 10 hex characters of the source file's SHA-256. Objects get `Cache-Control: public, max-age=31536000, immutable`. The script writes `src/data/media-manifest.json` as `{ "<key>": { "hash", "widths", "width", "height" } }`, and `src/lib/media.ts` builds `PUBLIC_MEDIA_BASE/<key>/<hash>/<w>.webp` from it. An empty manifest (`{}`) keeps the old behaviour. `getMediaSources(key)` returns the `srcset` data.

Setup, once, on the Mac:
1. In the Cloudflare dashboard go to R2 > Manage API tokens > Create API token. Choose **Object Read & Write** and scope it to the `narrenturm-media` bucket only. Copy the Access Key ID and Secret Access Key; the Account ID is on the R2 overview page.
2. `cp .env.example .env` and fill in `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` and `R2_BUCKET` (default `narrenturm-media`). `.env` is gitignored. `MEDIA_SRC` is the master images folder (default `../images`, next to the repo).
3. `npm install`.

Commands:
- `npm run media:sync -- --dry-run`: shows what would be uploaded and the missing/unused report, with no credentials needed and nothing written.
- `npm run media:sync`: converts and uploads new or changed images, then updates the manifest. Commit the manifest afterwards.
- `npm run media:sync -- --force`: re-uploads everything.
- `npm run media:sync -- --prune`: lists old hash folders in the bucket. Add `--delete` to remove them.
- `npm run media:sync -- --list-keys`: prints every referenced key.

Files under folders starting with `_` (for example `_archive/`) are ignored. A key like `books/narrenturm-hero` falls back to `books/narrenturm/hero.*`, the same rule the dev-media lookup uses.
