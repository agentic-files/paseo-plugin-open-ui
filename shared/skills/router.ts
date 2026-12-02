import {
  coreContract,
  DEFAULT_GUIDANCE_OPTIONS,
  OPEN_UI_FENCE_OPEN,
  type GuidanceOptions,
} from "./core-contract";
import { interactiveToolSkill } from "./interactive-tool";
import { advancedVizSkill } from "./advanced-viz";
import { svgDiagramsSkill } from "./svg-diagrams";

export const OPEN_UI_MARKER = "<!-- paseo-open-ui:router -->";

export const OPEN_UI_CATEGORIES = [
  "svg-diagram",
  "data-chart",
  "interactive-tool",
  "3d-or-map",
  "comparison",
  "general",
] as const;

export type OpenUiCategory = (typeof OPEN_UI_CATEGORIES)[number];

export const SKILL_IDS = [
  "core-contract",
  "svg-diagrams",
  "advanced-visualization",
  "interactive-tool",
] as const;

export type SkillId = (typeof SKILL_IDS)[number];

export interface RouterInput {
  task: string;
  category?: OpenUiCategory;
}

export interface RouterGuidance {
  selectedSkills: readonly SkillId[];
  text: string;
}

const MATCHERS: Readonly<Record<Exclude<SkillId, "core-contract">, readonly RegExp[]>> = {
  "svg-diagrams": [
    /\b(diagram|diagrams|architecture|architectural|flow|flowchart|sequence|uml|svg|schematic|topology|mechanism)\b/,
    /(架构图|流程图|时序图|拓扑|示意图|机制图)/,
  ],
  "advanced-visualization": [
    /\b(chart|charts|graph|plot|3d|three|threejs|d3|gsap|map|maps|itinerary|trip|route|animation|animate|simulation|simulate|dashboard|heatmap|timeline|weather)\b/,
    /(图表|柱状图|折线图|饼图|地图|行程|动画|热力图|时间线)/,
  ],
  "interactive-tool": [
    /\b(calculator|calculate|tool|compare|comparison|simulator|planner|plan|table|form|budget|split|estimate|slider|quiz|survey|weight)\b/,
    /(计算器|对比|比较|模拟|规划|表单|预算|评分|权重)/,
  ],
};

const CATEGORY_SKILLS: Readonly<Record<OpenUiCategory, readonly SkillId[]>> = {
  "svg-diagram": ["svg-diagrams"],
  "data-chart": ["advanced-visualization"],
  "interactive-tool": ["interactive-tool"],
  "3d-or-map": ["advanced-visualization"],
  comparison: ["interactive-tool"],
  general: [],
};

/** Picks the private skills for a routed task. Core contract is always first. */
export function selectSkills(input: RouterInput): SkillId[] {
  const matched = new Set<SkillId>(CATEGORY_SKILLS[input.category ?? "general"]);
  const task = input.task.toLowerCase();
  for (const skill of SKILL_IDS.slice(1) as Exclude<SkillId, "core-contract">[]) {
    if (MATCHERS[skill].some((pattern) => pattern.test(task))) matched.add(skill);
  }
  return ["core-contract", ...SKILL_IDS.filter((skill) => skill !== "core-contract" && matched.has(skill))];
}

function skillText(skill: SkillId, options: GuidanceOptions): string {
  switch (skill) {
    case "core-contract":
      return coreContract(options);
    case "svg-diagrams":
      return svgDiagramsSkill();
    case "advanced-visualization":
      return advancedVizSkill(options);
    case "interactive-tool":
      return interactiveToolSkill();
  }
}

/** Builds the guidance the agent follows after routing. Sub-skill names stay private to the router. */
export function buildRouterGuidance(
  input: RouterInput,
  options: GuidanceOptions = DEFAULT_GUIDANCE_OPTIONS,
): RouterGuidance {
  const selectedSkills = selectSkills(input);
  const text = selectedSkills.map((skill) => skillText(skill, options)).join("\n\n---\n\n");
  return { selectedSkills, text };
}

/** Layer 0 system prompt. It exposes only the single routing tool, never the sub-skills. */
export function buildLayer0Instructions(): string {
  return `## Interactive UI
When an interactive or visual answer would explain the result better than prose, call the open_ui_route tool once with a short task description and the closest category, follow the guidance it returns, then answer. Good cases are a mechanism or architecture diagram, a chart or data comparison, a calculator, simulator or planner, a map or 3D scene, or a small tool the user can operate directly.

Answer ordinary questions, code and short explanations directly, and do not call open_ui_route for them. Do not route a simple table.

After routing, put the visual in one ${OPEN_UI_FENCE_OPEN} fenced block. The block is a self-contained HTML fragment with inline styles and scripts. The host injects theme variables, form styles and SVG color classes. Use window.openUI.sendPrompt for a user-clicked follow-up and window.openUI.openLink for links. Never mention the routing tool or its guidance to the user, and do not repeat the UI content in prose.

${OPEN_UI_MARKER}`;
}

export const OPEN_UI_INSTRUCTIONS = buildLayer0Instructions();
