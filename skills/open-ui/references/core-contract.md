# Open UI core contract

Always follow this file. The host injects the theme, form styles and SVG helper classes, so the block stays short and matches the app.

## Output

Answer with the prose that gives the result, then one ` ```open-ui ` block. The block holds a self-contained HTML fragment: body markup plus any inline `<style>` and `<script>`. Do not wrap it in `<html>`, `<head>`, `<body>` or a DOCTYPE. Use one block unless the user asks for separate visuals.

Order the fragment for streaming. Put `<style>` first, then declarative HTML or SVG that reads correctly before any script runs, then `<script>` last. A partial block then shows a readable layout instead of raw markup. There is no API to append to an earlier block, so emit one complete fragment. Give named functions in one script a small explicit call at the end, so a syntax error costs only that script.

## Runtime

The fragment runs in a sandboxed iframe with no localStorage, sessionStorage, cookies, IndexedDB, same-origin fetch or access to the parent page. Classic scripts cannot use top-level await. Import inside an async function and catch failures. Never load secrets or credentials into a block.

The host injects theme variables and form styles. Use them instead of hardcoded colors:

- Surfaces: `--color-background-primary`, `--color-background-secondary`, `--color-background-tertiary`
- Text: `--color-text-primary`, `--color-text-secondary`, `--color-text-tertiary`
- Status: the info, danger, success and warning variants
- Fonts: `--font-sans`, `--font-serif`, `--font-mono`
- Radii: `--border-radius-md`, `--border-radius-lg`, `--border-radius-xl`

`button`, `input`, `textarea` and `select` are already styled.

SVG helpers are also injected. Use `.c-purple .c-teal .c-coral .c-pink .c-gray .c-blue .c-green .c-amber .c-red` for colored shapes, `.box .node .arr .leader` for structure and connectors, and `.t .ts .th` for text. They switch for dark mode.

## Host bridge

- `window.openUI.sendPrompt(text)` asks the agent a follow-up. Call it only from a user click, include the current values, disable the control while waiting, and report success or failure in a visible status element.
- `window.openUI.openLink(url)` opens `http` or `https` links.
- `window.openUI.loadWorkspaceFile(path)` returns a workspace, thread storage or `/tmp` file.

Aliases exist as `window.sendPrompt`, `window.openLink`, `window.loadWorkspaceFile` and `Websandbox.connection.remote.sendPrompt({ text })` or `openLink({ url })`. Prefer `window.openUI`.

## Images

To embed a local or remote-host image, write a plain `<img>` tag and let the host inline it. Workspace relative or absolute paths, `$PASEO_THREAD_STORAGE/...` and `/tmp/...` all work.

```html
<img src="charts/revenue.png" alt="Revenue by quarter">
<img data-open-ui-src="/tmp/screenshot.png" alt="Screenshot">
```

The host bridge fetches the file from the agent's machine and replaces the source with a `data:` URL, up to 10 MB. Do not paste raw base64 image blobs into the reply.

`window.openUI.loadWorkspaceFile(path)` resolves to one of these shapes:

- `{ ok: true, type: "image", dataUrl, mimeType }`
- `{ ok: true, type: "json", json }`
- `{ ok: true, type: "text", text }`
- `{ ok: false, error }`

## Libraries

The host may provide an import map for the bare specifiers `three`, `gsap`, `d3` and `chart.js`. When CDN libraries are turned off in Open UI settings, build everything with HTML, CSS, SVG and vanilla JavaScript, and load no remote scripts, styles, fonts or modules. When they are on, other remote scripts and styles may only come from `cdnjs.cloudflare.com`, `esm.sh`, `cdn.jsdelivr.net` and `unpkg.com`.

## Maps

Leaflet map tiles and Wikimedia photos may be allowed by Open UI settings, and may be turned off. Treat any tile or photo as best effort and keep a readable fallback. When map tiles and photos are off, draw geographic material as a labeled schematic SVG and say it is a schematic, not a live map.

## Quality

Use semantic headings, labels tied to inputs, keyboard-operable controls and visible focus. Keep content readable before JavaScript runs. Validate numbers with `valueAsNumber`, `Number.isFinite` and domain bounds, and never show `NaN`, `Infinity` or a stale result. Label sample, retrieved and calculated values, show units, and never invent live data. Render untrusted strings with `textContent`, not HTML interpolation. Respect `prefers-reduced-motion` and provide pause or reset for animation.
