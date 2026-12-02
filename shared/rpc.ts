import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

export const OPEN_UI_BLOCK_KIND = "open-ui-block";
export const OPEN_UI_TEXT_KIND = "open-ui-text";

export const openUiBlockDataSchema = z.object({
  code: z.string(),
  complete: z.boolean(),
  fenceIndex: z.number().int().nonnegative(),
  messageId: z.string(),
});

export type OpenUiBlockData = z.infer<typeof openUiBlockDataSchema>;

export const openUiTextDataSchema = z.object({
  text: z.string(),
  phase: z.enum(["streaming", "complete"]),
});

export type OpenUiTextData = z.infer<typeof openUiTextDataSchema>;

const agentIdSchema = z.string().min(1).max(128);
const filePathSchema = z.string().min(1).max(1024);

const loadedFileContentSchema = z.discriminatedUnion("type", [
  z.object({ ok: z.literal(true), type: z.literal("text"), text: z.string() }),
  z.object({ ok: z.literal(true), type: z.literal("json"), json: z.unknown() }),
  z.object({
    ok: z.literal(true),
    type: z.literal("image"),
    dataUrl: z.string(),
    mimeType: z.string(),
  }),
]);

export const loadedFileSchema = z.union([
  loadedFileContentSchema,
  z.object({ ok: z.literal(false), error: z.string() }),
]);

export type LoadedFile = z.infer<typeof loadedFileSchema>;

export const loadWorkspaceFileRpc = defineRpc({
  name: "open-ui.load_workspace_file",
  input: z.object({ agentId: agentIdSchema, path: filePathSchema }),
  output: loadedFileSchema,
});

export const appendDemoRpc = defineRpc({
  name: "open-ui.append_demo",
  input: z.object({ agentId: agentIdSchema }),
  output: z.object({ appended: z.boolean() }),
});

const skillStateSchema = z.enum(["missing", "current", "outdated", "foreign"]);

export const skillStatusSchema = z.object({
  state: skillStateSchema,
  targets: z.array(z.object({ path: z.string(), state: skillStateSchema })),
});

export type SkillState = z.infer<typeof skillStateSchema>;
export type SkillStatus = z.infer<typeof skillStatusSchema>;

export const skillStatusRpc = defineRpc({
  name: "open-ui.skill.status",
  input: z.object({}),
  output: skillStatusSchema,
});

export const installSkillRpc = defineRpc({
  name: "open-ui.skill.install",
  input: z.object({}),
  output: skillStatusSchema,
});
