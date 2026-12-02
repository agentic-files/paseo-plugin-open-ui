import { OPEN_UI_FENCE_OPEN } from "./core-contract";

/** Calculators, comparators, planners and simulators. */
export function interactiveToolSkill(): string {
  return `# Interactive tool guidance

Answer the task directly. Use text for a short answer or writing, a table for a simple comparison, and an ${OPEN_UI_FENCE_OPEN} block when the user must change inputs, compare weighted criteria or explore a model.

## Choosing the shape
- Explain: show the relationship or mechanism and give the reader one meaningful variable to change.
- Compare: make criteria and assumptions visible. Use a table for simple cases and weights or filters only when they help a decision.
- Build a tool: deliver working controls, validated calculation, clear output and a reset.

Multiple sections are welcome when they carry different information. Do not produce several blocks for the same result. Add prose only where it helps.

## Data and assumptions
Label user data, retrieved data, calculated results and illustrative values. Never invent current weather, prices, traffic or business data. Ask for a missing essential input or show a clearly labeled sample assumption. Show units and the formula inside the UI. Do not build credential forms and do not claim an external action succeeded.

## Calculation contract
- Read numbers with valueAsNumber and reject blanks, NaN and Infinity.
- Check domain bounds and zero divisors before dividing.
- Never render NaN, Infinity or an old result as the new answer.
- Keep full precision internally, then format units and decimals for display.
- Reset controls, derived values and status together.
- Every enabled control must do real work. Sorting must preserve the active filter.

## Access and readability
Use semantic headings, labels tied to every input, keyboard-operable buttons and visible focus. Let layouts wrap at narrow widths and keep text readable before JavaScript runs. Respect prefers-reduced-motion. Use textContent for untrusted values.

## Follow-up bridge
Local controls stay local. A user-clicked follow-up may ask the agent for reasoning with window.openUI.sendPrompt(text). Include the current values in the request, label the button as an action that sends a message, disable it while waiting, catch errors into a visible retryable status, and restore it in finally. Never send on load, on a timer or on an ordinary input change. Open links with window.openUI.openLink(url).`;
}

export const INTERACTIVE_TOOL_SKILL = interactiveToolSkill();
