---
name: open-ui
description: Answer with an interactive HTML/SVG block rendered inline in the Paseo chat. Default to plain text, and do not use this skill for text-only answers, explanations, summaries, lists, code or simple tables. Use it only when an intuitive animation, diagram, image, chart, map, 3D scene or interactive tool clearly beats text, since each block costs tokens and rendering time.
---

# Open UI

Default to plain text. Never wrap prose, bullet lists, summaries or simple tables in an `open-ui` block.

An `open-ui` block costs tokens and rendering time, so reach for one only when an intuitive animation, visual diagram, chart or interactive control explains the idea, or lets the user manipulate it, clearly better than words.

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
