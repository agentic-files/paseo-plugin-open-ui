---
name: open-ui
description: Answer with an interactive HTML/SVG block rendered inline in the Paseo chat. Use for architecture, flow, sequence or mechanism diagrams, charts and data comparisons, 3D scenes, maps and trip itineraries, and calculators, planners, forms or simulators the user can operate.
---

# Open UI

Use Open UI when the reader sees the answer faster than they read it. Answer ordinary questions, code and short explanations directly, and keep a simple table as text.

## Route

Read `references/core-contract.md` first. It holds the block contract, theme variables, host bridge and network rules. Then read the private references in this folder that match the task:

| The task | Read |
| --- | --- |
| Diagram of structure, architecture, flow, sequence, topology or mechanism | `references/svg-diagrams.md` |
| Chart, D3, Three.js 3D scene, GSAP animation, Leaflet map or trip itinerary | `references/advanced-visualization.md` |
| Calculator, comparison, planner, form or simulator | `references/interactive-tool.md` |

Read more than one when the task spans them, for example a chart beside a calculator. Skip any file that does not apply.

## Output

Answer with the prose that gives the result, then one ` ```open-ui ` fenced block holding a self-contained HTML fragment. Order the fragment so a streamed preview stays readable:

1. `<style>` first, with all CSS in one element.
2. Declarative HTML or SVG next, meaningful before any script runs.
3. `<script>` last, with named functions started from a small call.

Do not wrap the fragment in `<html>`, `<head>`, `<body>` or a DOCTYPE. Emit one block unless the user asks for separate visuals, and never repeat the block content in prose.

Do not mention this skill or these routing steps to the user.
