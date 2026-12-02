import type { PluginServerContext } from "@getpaseo/plugin/server";
import {
  appendDemoRpc,
  loadWorkspaceFileRpc,
  OPEN_UI_BLOCK_KIND,
} from "./shared/rpc";
import { openUiSettings, parseFolders } from "./shared/settings";
import { DEFAULT_GUIDANCE_OPTIONS, type GuidanceOptions } from "./shared/skills/core-contract";
import { buildLayer0Instructions, OPEN_UI_MARKER } from "./shared/skills/router";
import { DEMO_HTML } from "./server/demo";
import {
  loadAllowedFile,
  prepareStorageDir,
  resolveAgentCwd,
} from "./server/file-loader";
import { createOpenUiRouteTool } from "./server/route-tool";

let demoSeq = 0;

export default function contribute(server: PluginServerContext) {
  const settings = server.registerSettings(openUiSettings);

  const readGuidanceOptions = async (): Promise<GuidanceOptions> => {
    const state = await settings.read();
    if (state.status !== "ready") return DEFAULT_GUIDANCE_OPTIONS;
    return {
      allowCdnLibraries: state.values.allowCdnLibraries,
      allowMapTilesAndPhotos: state.values.allowMapTilesAndPhotos,
    };
  };

  const routeTool = createOpenUiRouteTool(readGuidanceOptions);

  server.before("agent.create", async ({ request }) => {
    const state = await settings.read();
    if (state.status === "ready" && !state.values.autoInstructions) return;
    const existing = request.config.systemPrompt ?? "";
    if (existing.includes(OPEN_UI_MARKER)) return;
    return {
      ...request,
      config: {
        ...request.config,
        systemPrompt: [existing, buildLayer0Instructions()].filter(Boolean).join("\n\n"),
      },
    };
  });

  server.before("agent.session_open", async ({ request }) => {
    const storageDir = await prepareStorageDir(request.agentId);
    const tools = request.tools.some((tool) => tool.name === routeTool.name)
      ? request.tools
      : [...request.tools, routeTool];
    return {
      ...request,
      tools,
      env: {
        ...request.env,
        BB_THREAD_STORAGE: storageDir,
        PASEO_THREAD_STORAGE: storageDir,
      },
    };
  });

  server.on("agent.permission_requested", async ({ agent, request }, { paseo }) => {
    if (!/^(mcp__paseo__|paseo\.)open_ui_route$/.test(request.name)) return;
    await paseo.agents
      .ref(agent.id)
      .respondToPermission({ requestId: request.id, response: { behavior: "allow" } });
  });

  server.handle(loadWorkspaceFileRpc, async ({ agentId, path: requested }, { paseo }) => {
    const [cwd, storageDir, state] = await Promise.all([
      resolveAgentCwd(paseo, agentId),
      prepareStorageDir(agentId),
      settings.read(),
    ]);
    return loadAllowedFile(requested, {
      cwd,
      storageDir,
      extraFolders: state.status === "ready" ? parseFolders(state.values.extraFolders) : [],
    });
  });

  server.handle(appendDemoRpc, async ({ agentId }, { paseo }) => {
    const id = `open-ui-demo-${Date.now()}-${++demoSeq}`;
    await paseo.agents.ref(agentId).timeline.append({
      type: "plugin",
      id,
      kind: OPEN_UI_BLOCK_KIND,
      version: 1,
      data: { code: DEMO_HTML, complete: true, fenceIndex: 0, messageId: id },
    });
    return { appended: true };
  });

  return () => undefined;
}
