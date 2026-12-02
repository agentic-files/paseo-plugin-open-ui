import type { PluginClientContext } from "@getpaseo/plugin/client";
import {
  appendDemoRpc,
  OPEN_UI_BLOCK_KIND,
  OPEN_UI_TEXT_KIND,
  openUiBlockDataSchema,
  openUiTextDataSchema,
} from "./shared/rpc";
import { splitTimelineMessage } from "./shared/segment";
import { OpenUiBlockRenderer } from "./client/renderer";
import { OpenUiSettingsScreen } from "./client/settings";
import { OpenUiTextItem } from "./client/text-item";

const ROUTE_PROMPT = `For this request, call open_ui_route with a short task description and the closest category, follow the guidance it returns, then answer with one \`\`\`open-ui fenced block holding a self-contained HTML fragment. Do not repeat the UI content in prose.`;

export default function contribute(client: PluginClientContext) {
  client.addTimelineTransformer({
    id: "open-ui-assistant",
    query: { itemType: "assistant_message" },
    transform({ item, phase }) {
      return splitTimelineMessage(item.text, phase, item.messageId);
    },
  });

  client.addTimelineRenderer({
    kind: OPEN_UI_BLOCK_KIND,
    version: 1,
    schema: openUiBlockDataSchema,
    Component: OpenUiBlockRenderer,
  });

  client.addTimelineRenderer({
    kind: OPEN_UI_TEXT_KIND,
    version: 1,
    schema: openUiTextDataSchema,
    Component: OpenUiTextItem,
  });

  client.addSettingsScreen({
    id: "preferences",
    title: "Open UI",
    icon: "LayoutGrid",
    Component: OpenUiSettingsScreen,
  });

  client.addSlashCommand({
    name: "open-ui",
    description: "Answer with an interactive Open UI block",
    argumentHint: "[prompt]",
    context: "agent",
    async onSubmit({ args, paseo, agent }) {
      const typed = args.trim();
      await paseo.agents.ref(agent.id).send(typed === "" ? ROUTE_PROMPT : `${ROUTE_PROMPT}\n\n${typed}`);
    },
  });

  client.addSlashCommand({
    name: "open-ui-demo",
    description: "Insert the built-in interactive Open UI demo block into this chat",
    argumentHint: "",
    context: "agent",
    async onSubmit({ rpc, agent }) {
      await rpc(appendDemoRpc, { agentId: agent.id });
    },
  });

  client.addCommandCenterItem({
    id: "open-ui-settings",
    title: "Open UI: Open Settings",
    icon: "LayoutGrid",
    keywords: ["open-ui", "settings", "cdn", "map", "folders"],
    context: "global",
    onSelect({ openSettings }) {
      openSettings("preferences");
    },
  });

  client.addCommandCenterItem({
    id: "open-ui-insert-demo",
    title: "Open UI: Insert Interactive Demo Block",
    icon: "Sparkles",
    keywords: ["open-ui", "demo", "interactive"],
    context: "agent",
    async onSelect({ rpc, agent }) {
      await rpc(appendDemoRpc, { agentId: agent.id });
    },
  });

  return () => undefined;
}
