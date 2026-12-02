import { describe, expect, it } from "vitest";
import { DEFAULT_GUIDANCE_OPTIONS } from "./core-contract";
import {
  buildLayer0Instructions,
  buildRouterGuidance,
  OPEN_UI_MARKER,
  selectSkills,
} from "./router";

const BANNED = [
  "CopilotKit",
  "Jev",
  "generateSandboxedUi",
  "A2UI",
  "query_data",
  "get_trip_stop_images",
];

describe("selectSkills", () => {
  it("maps an explicit svg category to the diagram skill", () => {
    expect(selectSkills({ task: "draw the request path", category: "svg-diagram" })).toEqual([
      "core-contract",
      "svg-diagrams",
    ]);
  });

  it("maps data-chart and 3d-or-map to the advanced skill", () => {
    expect(selectSkills({ task: "sales by month", category: "data-chart" })).toEqual([
      "core-contract",
      "advanced-visualization",
    ]);
    expect(selectSkills({ task: "city model", category: "3d-or-map" })).toEqual([
      "core-contract",
      "advanced-visualization",
    ]);
  });

  it("maps interactive-tool and comparison to the interactive skill", () => {
    expect(selectSkills({ task: "mortgage", category: "interactive-tool" })).toEqual([
      "core-contract",
      "interactive-tool",
    ]);
    expect(selectSkills({ task: "pick a laptop", category: "comparison" })).toEqual([
      "core-contract",
      "interactive-tool",
    ]);
  });

  it("falls back to keywords for a general task", () => {
    expect(selectSkills({ task: "explain the architecture of the scheduler" })).toEqual([
      "core-contract",
      "svg-diagrams",
    ]);
    expect(selectSkills({ task: "plot revenue per quarter" })).toEqual([
      "core-contract",
      "advanced-visualization",
    ]);
    expect(selectSkills({ task: "build a budget calculator" })).toEqual([
      "core-contract",
      "interactive-tool",
    ]);
  });

  it("keeps only the core contract when nothing matches", () => {
    expect(selectSkills({ task: "say hello" })).toEqual(["core-contract"]);
    expect(selectSkills({ task: "say hello", category: "general" })).toEqual(["core-contract"]);
  });

  it("orders several keyword matches deterministically", () => {
    expect(selectSkills({ task: "a diagram and a chart, then a calculator" })).toEqual([
      "core-contract",
      "svg-diagrams",
      "advanced-visualization",
      "interactive-tool",
    ]);
  });

  it("routes Chinese task descriptions", () => {
    expect(selectSkills({ task: "画出服务调用的架构图" })).toEqual([
      "core-contract",
      "svg-diagrams",
    ]);
    expect(selectSkills({ task: "用柱状图展示每季度营收" })).toEqual([
      "core-contract",
      "advanced-visualization",
    ]);
    expect(selectSkills({ task: "做一个房贷计算器" })).toEqual([
      "core-contract",
      "interactive-tool",
    ]);
  });

  it("lets keywords supplement an explicit category", () => {
    expect(selectSkills({ task: "compare plans with a chart", category: "comparison" })).toEqual([
      "core-contract",
      "advanced-visualization",
      "interactive-tool",
    ]);
  });
});

describe("buildRouterGuidance", () => {
  it("always starts with the core contract", () => {
    const guidance = buildRouterGuidance({ task: "say hello" });
    expect(guidance.selectedSkills).toEqual(["core-contract"]);
    expect(guidance.text).toContain("# Open UI core contract");
  });

  it("includes the selected sub-skill once", () => {
    const guidance = buildRouterGuidance({ task: "draw a flow", category: "svg-diagram" });
    expect(guidance.text).toContain("# SVG diagram guidance");
    expect(guidance.text.match(/# SVG diagram guidance/g)).toHaveLength(1);
  });

  it("reflects disabled CDN libraries and map access", () => {
    const guidance = buildRouterGuidance(
      { task: "map the route", category: "3d-or-map" },
      { allowCdnLibraries: false, allowMapTilesAndPhotos: false },
    );
    expect(guidance.text).toContain("CDN libraries are turned off");
    expect(guidance.text).toContain("Map tiles and remote photos are turned off");
    expect(guidance.text).not.toContain("Bare imports are available");
  });

  it("reflects enabled CDN libraries and map access", () => {
    const guidance = buildRouterGuidance(
      { task: "map the route", category: "3d-or-map" },
      DEFAULT_GUIDANCE_OPTIONS,
    );
    expect(guidance.text).toContain("Bare imports are available");
    expect(guidance.text).toContain("Leaflet");
  });

  it("has no CopilotKit or host-specific leftovers", () => {
    const all = (["svg-diagram", "data-chart", "interactive-tool", "3d-or-map", "comparison", "general"] as const)
      .map((category) => buildRouterGuidance({ task: "diagram chart calculator simulator", category }).text)
      .join("\n");
    for (const word of BANNED) expect(all).not.toContain(word);
  });
});

describe("buildLayer0Instructions", () => {
  it("is compact", () => {
    const instructions = buildLayer0Instructions();
    expect(instructions.length).toBeGreaterThan(800);
    expect(instructions.length).toBeLessThan(2000);
  });

  it("names only the routing tool and the output fence", () => {
    const instructions = buildLayer0Instructions();
    expect(instructions).toContain("open_ui_route");
    expect(instructions).toContain("```open-ui");
    for (const skill of ["core-contract", "svg-diagrams", "advanced-visualization", "interactive-tool"]) {
      expect(instructions).not.toContain(skill);
    }
  });

  it("carries the marker for idempotent injection", () => {
    expect(buildLayer0Instructions()).toContain(OPEN_UI_MARKER);
  });
});
