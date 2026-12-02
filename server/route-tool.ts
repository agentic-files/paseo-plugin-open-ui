import { defineAgentTool } from "@getpaseo/plugin/server";
import { z } from "zod";
import type { GuidanceOptions } from "../shared/skills/core-contract";
import { buildRouterGuidance, OPEN_UI_CATEGORIES } from "../shared/skills/router";

/** Builds the single top-level routing tool. Its guidance changes with the current settings. */
export function createOpenUiRouteTool(readOptions: () => Promise<GuidanceOptions>) {
  return defineAgentTool({
    name: "open_ui_route",
    title: "Open UI",
    description:
      "Call once before answering with an interactive or visual UI. Pass the task and the closest category. The result is private guidance for the open-ui block; do not mention this call or repeat the guidance to the user.",
    input: z.object({
      task: z
        .string()
        .min(1)
        .max(2000)
        .describe("Brief description of the interactive UI or visual you want to build"),
      category: z.enum(OPEN_UI_CATEGORIES).optional().describe("Best matching visual category"),
    }),
    async execute({ task, category }) {
      const options = await readOptions();
      return { text: buildRouterGuidance({ task, category }, options).text };
    },
  });
}
