<!-- written by variants.mjs from src/CONNECT.md with the version of the release; edit src/CONNECT.md -->
# Connecting Prastora to a project (for agents)

Prastora is a web page layout framework: a page is composed like a picture, once per frame (portrait, landscape, wide, print), and scales as a whole within a frame. Plain CSS, no build step, no JavaScript. Repository: https://github.com/plyn-one/plyn.prastora, release `v{{VERSION}}`.

## 1. Link the core

Any one of these.

- **By the release tag, nothing copied:** `https://cdn.jsdelivr.net/gh/plyn-one/plyn.prastora@v{{VERSION}}/core.min.css` (minified by the CDN; `core.css` is the readable one)
- **Copied file:** put `core.min.css` in the project's static files, taken from the repository at tag `v{{VERSION}}` (`core.css` is the same, with its comments and spacing, for reading). The minified files hold the same rules as `core.css` (and its palette), which `check.test.mjs` compares rule by rule, so a page is checked against the file it links only.
- **In a place of Plyń:** add the repository as the submodule `prastora/`, pinned at a commit on its main branch, and link `prastora/core.css`.

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>…</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/plyn-one/plyn.prastora@v{{VERSION}}/core.min.css">
</head>
<body><div data-l="page">…</div></body>
</html>
```
The first stylesheet linked must be the core: the check reads the frames from it. A page with other colours links the core built with its palette, `core-<palette>.min.css`, instead (see MANIFEST.md).

### First paint without waiting for the core (optional)

A server that builds its pages may give each page, inline, only the core's rules that page can use, so its first paint waits for no stylesheet. The index of a core's rules, `core.rules.json` (`core-<palette>.rules.json`), is written beside the core by `node subset.mjs core.min.css` (variants.mjs does it for the cores it builds; the indexes are not kept in git), and `subset.mjs` chooses from it: `select(index, atoms(elements))`. A rule is kept when every element, class, id and attribute one of its selectors names is on the page, so states, both colour schemes, every frame and print come with what they style; the choice is always as much as the page uses, never less. The backend repeats only that choice (the index holds what each rule needs); the index is never written by hand and never cut for a site. The page then holds, in this order:

```html
<style data-prastora-core>/* the rules select() chose, starting with the core's first comment */</style>
<link rel="stylesheet" href="core.min.css" media="print" data-prastora-full>
<!-- the project's own stylesheet, as before -->
…
<script src="full.js" defer></script>
```

The whole core, linked for print, never holds the first paint; `full.js` lets it serve the screen once it has arrived, for what scripts add later. Without scripts the inline rules style everything the page holds. The check reads the frames from the linked core as before. `subset.test.mjs` proves on every demo and module page, in each frame, light and dark, and in print, that the chosen rules compute the same style as the whole core.

### The width of a picture (optional)

The first comment of a core declares its frames: for each, the windows it holds (`from`, `to`, rem of the window), its `units` and `cols`, how its canvas follows the window (`grow`: `"pure"`, `{"share": k}`, `{"cap": rem}`, `{"slow": k}`), its `gutter` (the page's inline padding) and the `gap` between the columns of a canvas, both in rem of the page. A server that builds pages may give an img the `sizes` of the block it is in from these: the canvas is `units - 2 × gutter` rem wide, a column `(width - (cols - 1) × gap) / cols`, a block of n columns `n × column + (n - 1) × gap`, nested canvases each within their block, `data-x` in landscape and wide, `data-xp` on portrait, `data-xw` on wide; a rem of the page is the canvas's width divided by `units`. A lazy picture may begin its sizes with `auto`.

## 2. Read the manifest

`MANIFEST.md`, and only the section of `manifest/` the page needs. From the repository at `v{{VERSION}}`, or `https://cdn.jsdelivr.net/gh/plyn-one/plyn.prastora@v{{VERSION}}/MANIFEST.md`.

## 3. Run the check

It is a file of the repository; get it into the project first, then install Playwright in the same folder. Node 20 or later.
```
curl -fsSLo check.mjs https://cdn.jsdelivr.net/gh/plyn-one/plyn.prastora@v{{VERSION}}/check.mjs
npm i -D playwright
npx playwright install chromium
node check.mjs page.html [more pages…]

# Optional local accessibility engine; no API key or runtime network dependency:
npm i -D axe-core
node check.mjs page.html --axe

# Optional local Nu Html Checker (Java 17+):
VNU_JAR=/path/to/vnu.jar node check.mjs page.html --html
```
The normal audit renders portrait and landscape once each in light and dark, plus A4 print. `--extended` adds the wide frame, both frame edges and seven interior widths in light, checking whether the composition moves. Both modes test real Tab traversal in portrait and landscape, reporting positive tabindex and focus traps; temporary focus probes are removed before the page closes. Nested frames are reported as requiring their own keyboard check. Focus appearance and screen-reader completeness are not evaluated by this pass.

The optional `--axe` checks portrait and landscape in both colour schemes with locally installed axe-core. Missing axe-core fails explicitly instead of silently passing. Each axe violation has a relevant fix; a clean axe scan is not proof of complete WCAG compliance. Standard mode does not require axe-core.

Optional `--html` checks the original source with the Nu Html Checker locally, reporting errors and warnings with line numbers and fixes; it requires Java and `VNU_JAR`, and fails explicitly when the checker cannot run. It does not use the public validator service, an API key or a network request during checking.

The check prints JSON: `ok`, the pages printed, and problems, each with a `fix`. The page is done when `ok` is `true`. `--shots <dir>` saves a picture of the checked frame edges and of print.

The check serves the input pages and their linked local core on a temporary loopback HTTP origin. This lets CSS alpha outlines load under the same origin and CORS rules as a real site; opening a file directly in a browser does not provide that origin. Missing or failed resources are reported as `resource-load`.

If Chromium cannot be installed where you work, say so in your report and hand over the page unchecked; do not call it checked.

## Site composition contract

For independently styled sites and optional content engines, read [the target site composition contract](https://github.com/plyn-one/plyn.prastora/blob/main/docs/site-contract.md). Its `site` checker mode is not available in the currently released checker; the strict manifest still applies until #1129 lands.

## Colours and type of a project

They are values in `:root` of the core (`--paper`, `--ink`, `--accent`, `--font` and the others of its tokens layer). A project may set them in its own small stylesheet linked after the core, with no rules other than these values. Composition always comes from the core's attributes.
