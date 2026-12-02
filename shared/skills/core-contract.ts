export interface GuidanceOptions {
  allowCdnLibraries: boolean;
  allowMapTilesAndPhotos: boolean;
}

export const DEFAULT_GUIDANCE_OPTIONS: GuidanceOptions = {
  allowCdnLibraries: true,
  allowMapTilesAndPhotos: true,
};

export const OPEN_UI_FENCE_OPEN = "```open-ui";
export const OPEN_UI_FENCE_CLOSE = "```";

function librarySection(options: GuidanceOptions): string {
  if (!options.allowCdnLibraries) {
    return "CDN libraries are turned off. Build everything with HTML, CSS, SVG and vanilla JavaScript. Do not load remote scripts, styles, fonts or modules.";
  }
  return [
    "Bare imports are available for three, gsap, d3 and chart.js.",
    "Other remote scripts and styles may only come from cdnjs.cloudflare.com, esm.sh, cdn.jsdelivr.net and unpkg.com.",
  ].join(" ");
}

function mapSection(options: GuidanceOptions): string {
  return options.allowMapTilesAndPhotos
    ? "Leaflet map tiles and Wikimedia photos are allowed. Treat any tile or photo as best effort and keep a readable fallback."
    : "Map tiles and remote photos are turned off. Draw geographic material as a labeled schematic SVG and say it is a schematic, not a live map.";
}

/** Always included with a routed answer. The host injects the theme, form styles and SVG classes. */
export function coreContract(options: GuidanceOptions = DEFAULT_GUIDANCE_OPTIONS): string {
  return `# Open UI core contract

## Output
Answer with the prose that gives the result, then one ${OPEN_UI_FENCE_OPEN} block. The block holds a self-contained HTML fragment: body markup plus any inline <style> and <script>. Do not wrap it in <html>, <head>, <body> or a DOCTYPE. Use one block unless the user asks for separate visuals.

## Runtime
The fragment runs in a sandboxed iframe with no localStorage, sessionStorage, cookies, IndexedDB, same-origin fetch or access to the parent page. Classic scripts cannot use top-level await. Import inside an async function and catch failures.

The host injects theme variables and form styles. Use them instead of hardcoded colors:
--color-background-primary, --color-background-secondary, --color-background-tertiary,
--color-text-primary, --color-text-secondary, --color-text-tertiary,
plus the info, danger, success and warning variants,
--font-sans, --font-serif, --font-mono,
--border-radius-md, --border-radius-lg, --border-radius-xl.
button, input, textarea and select are already styled.

SVG helpers are also injected: .c-purple .c-teal .c-coral .c-pink .c-gray .c-blue .c-green .c-amber .c-red for colored shapes, .box .node .arr .leader for structure and connectors, and .t .ts .th for text.

## Host bridge
- window.openUI.sendPrompt(text) asks the agent a follow-up. Call it only from a user click, include the current values, disable the control while waiting, and report success or failure in a visible status element.
- window.openUI.openLink(url) opens http or https links.
- window.openUI.loadWorkspaceFile(path) returns a workspace, thread storage or /tmp file.
Aliases exist as window.sendPrompt, window.openLink, window.loadWorkspaceFile and Websandbox.connection.remote.sendPrompt({ text }) or openLink({ url }). Prefer window.openUI.

## Libraries
${librarySection(options)}

## Maps
${mapSection(options)}

## Quality
Use semantic headings, labels tied to inputs, keyboard-operable controls and visible focus. Keep content readable before JavaScript runs. Validate numbers with valueAsNumber, Number.isFinite and domain bounds; never show NaN, Infinity or a stale result. Label sample, retrieved and calculated values, show units, and never invent live data. Render untrusted strings with textContent, not HTML interpolation. Respect prefers-reduced-motion and provide pause or reset for animation.`;
}
