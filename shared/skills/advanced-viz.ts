import type { GuidanceOptions } from "./core-contract";

function librarySection(options: GuidanceOptions): string {
  if (!options.allowCdnLibraries) {
    return `## Libraries
CDN libraries are turned off. Use HTML, CSS, SVG and vanilla JavaScript only. Do not import three, d3, gsap, chart.js or any remote module. Build charts from SVG or canvas and animate with requestAnimationFrame.`;
  }
  return `## Libraries
The host provides an import map for the bare specifiers three, gsap, d3 and chart.js. Classic scripts cannot use static imports or top-level await. Import inside an async function and handle failures:

\`\`\`js
async function setupScene() {
  const THREE = await import("three");
  const { OrbitControls } = await import("three/examples/jsm/controls/OrbitControls.js");
  // Create geometry, materials, lights, camera, controls and a responsive renderer.
}
function showSetupError() {
  document.getElementById("status").textContent = "The visual could not load. Please retry.";
}
\`\`\`

Call setupScene().catch(showSetupError) from a small script. Keep an initially readable explanation and an element with id="status". Other remote scripts are limited to cdnjs.cloudflare.com, esm.sh, cdn.jsdelivr.net and unpkg.com.`;
}

function mapSection(options: GuidanceOptions): string {
  if (!options.allowMapTilesAndPhotos) {
    return `## Geography
Map tiles and remote photos are turned off. Draw places as a labeled schematic SVG or a coordinate-free relationship diagram. Say clearly that it is a schematic, not a live map, and do not show invented roads, traffic, opening hours or driving times.`;
  }
  return `## Live geographic maps
Use a real Leaflet map for places, geographic exploration or an explicit live map request. The configured provider is USGS The National Map with US topographic coverage, so do not claim global detail. Use maxNativeZoom 16 and maxZoom 18, and explain the coverage limit when a location is outside it. Tiles are allowed from https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}, and Wikimedia Commons photos from upload.wikimedia.org or thumb.wikimedia.org. No other remote images.

Load Leaflet 1.9.4 with a script element and await its load event inside an async setup function. Fetch its CSS, check response.ok, and insert the text into a style element because remote stylesheet links are blocked. Use circleMarker or inline divIcon markers, give the container a fixed responsive height, call map.invalidateSize() after setup, and use scrollWheelZoom:false. Keep zoom controls, details and attribution visible. Attribute "USGS The National Map" with a link to https://www.usgs.gov/programs/national-geospatial-program/national-map. Request only visible tiles, with no prefetch or offline caching, and show loading, loaded and failed states from real tile events. Never leave an unlabeled blank map.

A basemap does not establish a driving route. Unless directions were retrieved, label connecting lines "Illustrative connections, not verified driving directions" and omit mileage and duration.`;
}

function tripSection(options: GuidanceOptions): string {
  const map = options.allowMapTilesAndPhotos
    ? "Use a real 300px-high Leaflet map, numbered divIcon pins and a thin connecting line behind them."
    : "Use a schematic SVG map or a vertical list of stops with numbered markers, labeled as a schematic.";
  return `## Trip itineraries
For a multi-stop journey build a compact editorial card: short title and subtitle, day and stop chips, ${map} Then add a horizontally scrollable row of stop cards with a 110px photo crop when photos are allowed, or a text-only card when they are not. The motion is pins landing one by one, not a traveling dot or a traced route.

The host installs window.createTripAnimator. Use it instead of separate timers. Options are { stopCount, durationMs: 6000, pinElements, onFrame, onState }. It calls onFrame immediately and then with { progress, pinIndex, pinProgress, activeStop }. Pass the inner numbered dot elements, never Leaflet's outer marker wrapper, and create markers with the dots at opacity 0 first. The controller exposes play, pause, replay, seek(stopIndex) and dispose, and respects reduced motion by showing all pins at once. Fit all stops once, keep the camera steady during playback, show Pause and Replay, and update a polite status only when the active stop changes.`;
}

/** Charts, simulations, 3D scenes, maps and trips. */
export function advancedVizSkill(options: GuidanceOptions): string {
  return `# Advanced visualization guidance

Do not turn every answer into a dashboard. Use several sections only when the task needs them, and keep headings, assumptions, units and sources inside the block.

## Streaming and structure
Put all CSS in a single <style> element and keep the HTML meaningful before scripts run. Put named functions in one script and start them from a small call, so a partially rendered block still explains itself. There is no API to append to an earlier block; emit one complete fragment.

## Data and calculations
Use user input or actual tool data, and label illustrative numbers as sample data. Never invent live metrics, weather or source links. Check empty input, finite numbers, domain limits and zero divisors. HTML min and max do not validate typed values:

\`\`\`js
function readAmount() {
  const input = document.getElementById("amount");
  const amount = input.valueAsNumber;
  if (!Number.isFinite(amount) || amount < 0 || amount > 1000000) {
    document.getElementById("result").textContent = "Enter an amount from 0 to 1,000,000.";
    input.setAttribute("aria-invalid", "true");
    return null;
  }
  input.removeAttribute("aria-invalid");
  return amount;
}
\`\`\`

Give the input a visible label and the result role="status". Keep full precision internally and format with Intl.NumberFormat. State the formula, units and limits. Do not evaluate user formulas with eval. Reset defaults and results together.

## Controls and layout
Use real buttons, associated labels, keyboard focus and status feedback. A form submit must prevent navigation, and non-submit buttons need type="button". For tabs either implement the ARIA keyboard behavior or use buttons with aria-pressed. Sorting and filtering must derive from the same source data. Render user or retrieved strings with textContent.

Use theme variables for text, surfaces and borders, and read canvas colors through getComputedStyle. Responsive grids should collapse without overflow:
grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr)).
Bound chart containers and resize them with a ResizeObserver instead of recreating the chart on every input. Provide a text summary or data table beside canvas and SVG charts, and use labels and patterns as well as color. Respect reduced motion.

For 3D, use Three.js geometry, camera controls, lighting, antialiasing and a responsive canvas. Handle WebGL failure visibly, keep one animation loop, pause it when hidden, and dispose resources. Reset a simulation by updating state, not by starting a second loop. Prefer SVG or HTML when it communicates the idea with less complexity.

## Agent follow-ups
Filtering, sorting, sliders and computation stay local. A user click may send a concise request with the current validated values:

\`\`\`js
async function askAboutSelection(button) {
  const status = document.getElementById("followup-status");
  button.disabled = true;
  status.textContent = "Sending question...";
  try {
    await window.openUI.sendPrompt("Explain the assumptions behind the current selection.");
    status.textContent = "Question sent.";
  } catch (error) {
    status.textContent = "Could not send. Please try again or type your question in chat.";
  } finally {
    button.disabled = false;
  }
}
\`\`\`

Never send on load, on a timer or on an ordinary input change, and never include secrets. Open external links with window.openUI.openLink and an http or https URL.

${librarySection(options)}

${mapSection(options)}

${tripSection(options)}`;
}

export const ADVANCED_VIZ_SKILL = advancedVizSkill({
  allowCdnLibraries: true,
  allowMapTilesAndPhotos: true,
});
