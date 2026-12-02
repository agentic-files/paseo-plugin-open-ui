# SVG diagram guidance

Use inline SVG for diagrams that explain structure, flow and mechanism.

## Delivery

Put the SVG markup in the ` ```open-ui ` block. Style diagrams with SVG presentation attributes so they render while streaming. If a diagram needs animation, put the CSS in a `<style>` element in the same block. Static diagrams need no script. On dark backgrounds, hardcoded light colors disappear, so prefer the injected color classes.

## Setup

Start from this template and compute the height H from the bottom-most element plus 40px:

```svg
<svg width="100%" viewBox="0 0 680 H" role="img" aria-labelledby="title desc" xmlns="http://www.w3.org/2000/svg">
  <title id="title">Short title</title>
  <desc id="desc">One sentence description</desc>
  <defs>
    <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5"
            markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M2 1L8 5L2 9" fill="none" stroke="context-stroke"
            stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
    </marker>
  </defs>
</svg>
```

Use a 680px coordinate width, `width="100%"` and a safe area from x=40 to x=640 and y=40 to H-40. The host supplies the background.

## Typography

Use 14px for titles and labels, 12px for descriptions, weight 400 or 500 only, and sentence case. Center text inside boxes with `text-anchor="middle"` and `dominant-baseline="central"`. At 14px a character is about 8px wide, at 12px about 7px. Size boxes as `max(title chars x 8, subtitle chars x 7) + 48px`.

## Color

Prefer the injected classes `.c-purple .c-teal .c-coral .c-pink .c-gray .c-blue .c-green .c-amber .c-red`, which switch for dark mode. For hardcoded light values use these and their dark counterparts:

| Color | Fill | Stroke | Text | Dark fill | Dark stroke | Dark text |
| --- | --- | --- | --- | --- | --- | --- |
| Teal | #E1F5EE | #0F6E56 | #085041 | #085041 | #5DCAA5 | #9FE1CB |
| Purple | #EEEDFE | #534AB7 | #3C3489 | #3C3489 | #AFA9EC | #CECBF6 |
| Coral | #FAECE7 | #993C1D | #712B13 | #712B13 | #F0997B | #F5C4B3 |
| Amber | #FAEEDA | #854F0B | #633806 | #633806 | #EF9F27 | #FAC775 |
| Blue | #E6F1FB | #185FA5 | #0C447C | #0C447C | #85B7EB | #B5D4F4 |
| Gray | #F1EFE8 | #5F5E5A | #444441 | #444441 | #B4B2A9 | #D3D1C7 |
| Red | #FCEBEB | #A32D2D | #791F1F | #791F1F | #F09595 | #F7C1C1 |
| Green | #EAF3DE | #3B6D11 | #27500A | #27500A | #97C459 | #C0DD97 |
| Pink | #FBEAF0 | #993556 | #72243E | #72243E | #ED93B1 | #F4C0D1 |

Use two or three colors per diagram and map them to categories or intensity, not to sequence. Never rely on inherited text color in SVG.

## Shapes

Borders are 0.5px, arrows and connectors 1.5px. Use `rx="4"` for subtle rounding, `rx="8"` for emphasis and `rx="20"` for large containers. Keep 60px between boxes and 24px padding inside them. A one-line box is 44px tall, a two-line box 56px. Put at most four or five nodes in a row at 680px. Every connector path needs `fill="none"`.

Single-line node:

```svg
<g class="c-purple">
  <rect x="100" y="20" width="180" height="44" rx="8" stroke-width="0.5"/>
  <text class="th" x="190" y="42" text-anchor="middle" dominant-baseline="central">Node title</text>
</g>
```

Two-line node:

```svg
<g class="c-blue">
  <rect x="100" y="20" width="200" height="56" rx="8" stroke-width="0.5"/>
  <text class="th" x="200" y="38" text-anchor="middle" dominant-baseline="central">Title</text>
  <text class="ts" x="200" y="56" text-anchor="middle" dominant-baseline="central">Short subtitle</text>
</g>
```

Arrow and dashed flow:

```svg
<line x1="200" y1="76" x2="200" y2="120" class="arr" marker-end="url(#arrow)"/>
<line x1="200" y1="76" x2="200" y2="120" class="arr" stroke-dasharray="4 3"/>
```

Annotation with a leader line:

```svg
<line x1="440" y1="100" x2="500" y2="130" class="leader"/>
<circle cx="440" cy="100" r="2" fill="currentColor" opacity="0.5"/>
<text class="ts" x="506" y="134" fill="currentColor" opacity="0.7">Annotation</text>
```

## Diagram types

- Flowchart for sequential processes and decisions. Use one direction only, never route an arrow through an unrelated box, keep same-type boxes the same height, and split more than five steps into several diagrams.
- Structural diagram for containment such as architecture or org charts. Nest at most three levels with 20px padding, and use different color ramps for parent and child.
- Illustrative diagram for intuition. Follow the subject's geometry with paths, ellipses and overlap, encode intensity with color, keep labels in the margins with leader lines and never let strokes cross text.

## Final checks

1. Height is the lowest y plus height plus 40.
2. Nothing passes x=640 or y=H-40.
3. Text fits: chars x 8 + 48 is less than the box width.
4. No arrow crosses a box.
5. Every connector path has `fill="none"`.
6. Every text element has an explicit fill or a color class.
7. Colors work in dark mode.
8. The diagram has a title and description, or adjacent text that explains it.

For complex topics use several small SVGs, each with three to five nodes, and explain each one in the prose above it.
