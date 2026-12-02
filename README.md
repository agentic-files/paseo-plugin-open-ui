# Open UI for Paseo

**Agents answer with interactive HTML, SVG diagrams, charts, maps and small tools rendered inline in the Paseo chat timeline.**

Web and desktop only. A block runs in a sandboxed iframe with no cookies, storage or same-origin access.

## Install

```bash
paseo plugin add git:agentic-files/paseo-plugin-open-ui
```

Or from a local checkout:

```bash
npm install
paseo plugin install .
```

Requires Paseo 0.14.0 or later.

## What an answer looks like

The agent writes one ` ```open-ui ` block holding a self-contained HTML fragment. The host mounts it under the Paseo theme and streams a preview while the block is still arriving.

~~~html
<style>
  .total { font-size: 28px; color: var(--color-text-primary); }
</style>
<h2>Split the bill</h2>
<label>Bill <input id="bill" type="number" value="128" /></label>
<p class="total" id="total">-</p>
<script>
  const bill = document.getElementById("bill");
  const total = document.getElementById("total");
  const render = () => {
    const value = bill.valueAsNumber;
    total.textContent = Number.isFinite(value) ? `$${(value / 4).toFixed(2)} each` : "-";
  };
  bill.addEventListener("input", render);
  render();
</script>
~~~

## Hierarchical router

The system prompt stays small. It only tells the agent to call one tool, `open_ui_route`, before writing a block that benefits from a visual. The tool returns private guidance assembled from four skills:

- `core-contract`, always included: block contract, theme variables, SVG classes, host bridge and the library and map rules from settings.
- `svg-diagrams` for architecture, flow, sequence, topology and mechanism diagrams.
- `advanced-visualization` for charts, 3D, maps, itineraries and animation.
- `interactive-tool` for calculators, simulators, planners, comparison tables and forms.

Routing uses the category first and English or Chinese keywords as a supplement, so `comparison` plus "compare plans with a chart" loads both the interactive and chart guidance. Sub-skill names never reach the model as tools.

## Slash commands

- `/open-ui [prompt]` asks the agent to route and answer with an `open-ui` block.
- `/open-ui-demo` inserts the built-in bill-splitter demo into the current chat.

Command Center also has entries for the settings screen and the demo block.

## Host bridge

Inside a block:

```js
await window.openUI.sendPrompt("Use the 4-person total");
await window.openUI.openLink("https://example.com");
const file = await window.openUI.loadWorkspaceFile("report.json");
```

Aliases exist as `window.sendPrompt`, `window.openLink`, `window.loadWorkspaceFile` and `Websandbox.connection.remote`. Only `http` and `https` links open. Files come from the agent workspace, thread storage, `/tmp` or an extra folder from settings.

## Settings

| Setting | Default | Effect |
| --- | --- | --- |
| Teach new agents Open UI | on | Injects the short routing prompt into new agents. |
| Allow CDN libraries | on | Allows the import map for three, gsap, d3 and chart.js and scripts from the allowed CDNs. |
| Allow map tiles and photos | on | Allows OpenStreetMap tiles and Wikimedia photos. |
| Extra folders | empty | Comma-separated folders `loadWorkspaceFile` may read. |

Each finished block has a Source toggle and an Export HTML button that downloads a standalone page with the theme baked in.

## Develop

```bash
npm install
npm run typecheck && npm test
```
