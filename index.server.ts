import type { PluginServerContext } from "@getpaseo/plugin/server";
import {
  appendDemoRpc,
  installSkillRpc,
  loadWorkspaceFileRpc,
  OPEN_UI_BLOCK_KIND,
  skillStatusRpc,
} from "./shared/rpc";
import { openUiSettings, parseFolders } from "./shared/settings";
import { DEMO_HTML } from "./server/demo";
import {
  loadAllowedFile,
  prepareStorageDir,
  resolveAgentCwd,
} from "./server/file-loader";
import { ensureSkillInstalled, handleInstallSkill, handleSkillStatus } from "./server/skill";

let demoSeq = 0;

export default function contribute(server: PluginServerContext) {
  const settings = server.registerSettings(openUiSettings);

  // Links the skill the agent reads. The system prompt is never touched.
  void ensureSkillInstalled();

  server.before("agent.session_open", async ({ request }) => {
    const storageDir = await prepareStorageDir(request.agentId);
    return {
      ...request,
      env: {
        ...request.env,
        BB_THREAD_STORAGE: storageDir,
        PASEO_THREAD_STORAGE: storageDir,
      },
    };
  });

  server.handle(skillStatusRpc, () => handleSkillStatus());
  server.handle(installSkillRpc, () => handleInstallSkill());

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
