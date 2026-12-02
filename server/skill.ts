import { exec, execFile } from "node:child_process";
import { lstat, mkdir, readFile, readlink, stat, symlink, unlink } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { promisify } from "node:util";

export const SKILL_NAME = "open-ui";

export type SkillState = "missing" | "current" | "outdated" | "foreign";

export interface SkillStatus {
  state: SkillState;
  targets: { path: string; state: SkillState }[];
}

// The folders Paseo installs skills into: the shared ~/.agents folder plus
// Claude Code's and Codex's own.
export function defaultSkillPaths(home = homedir()): string[] {
  return [".agents", ".claude", ".codex"].map((folder) => join(home, folder, "skills", SKILL_NAME));
}

export function skillSource(pluginDirectory: string): string {
  return resolve(join(pluginDirectory, "skills", SKILL_NAME));
}

// The skill is a link into the copy of the plugin Paseo runs, so updates reach
// agents without reinstalling. "outdated" is a link this plugin made to a copy
// Paseo no longer runs; "foreign" is anything else.
export async function skillState(path: string, pluginDirectory: string): Promise<SkillState> {
  const info = await lstat(path).catch(() => null);
  if (!info) return "missing";
  if (!info.isSymbolicLink()) return "foreign";
  const target = resolve(dirname(path), await readlink(path));
  if (target === skillSource(pluginDirectory)) return "current";
  return basename(target) === SKILL_NAME && basename(dirname(target)) === "skills" ? "outdated" : "foreign";
}

// Links the skill wherever it is missing or points at an old copy of the
// plugin, and leaves anything else alone. Returns whether it wrote.
export async function installSkill(paths: string[], pluginDirectory: string): Promise<boolean> {
  let wrote = false;
  for (const path of paths) {
    const state = await skillState(path, pluginDirectory);
    if (state === "current" || state === "foreign") continue;
    if (state === "outdated") await unlink(path);
    await mkdir(dirname(path), { recursive: true });
    await symlink(skillSource(pluginDirectory), path, process.platform === "win32" ? "junction" : "dir");
    wrote = true;
  }
  return wrote;
}

// "current" once every folder that can take the link has it. An outdated link
// is the most urgent state, then a missing one.
export async function skillStatus(paths: string[], pluginDirectory: string): Promise<SkillStatus> {
  const targets = await Promise.all(
    paths.map(async (path) => ({ path, state: await skillState(path, pluginDirectory) })),
  );
  const states = targets.map((target) => target.state);
  const state: SkillState = states.includes("outdated")
    ? "outdated"
    : states.includes("missing")
      ? "missing"
      : states.includes("current")
        ? "current"
        : "foreign";
  return { state, targets };
}

// The server bundle does not know its own folder, so ask Paseo where the
// running copy of the plugin lives.
export async function findPluginDirectory(): Promise<string> {
  for (const cli of paseoCommands()) {
    const directory = await askPaseo(cli);
    if (directory) return directory;
  }
  const fromConfig = await pluginDirectoryFromConfig();
  if (fromConfig) return fromConfig;
  throw new Error("Could not find the installed Open UI plugin. Install the plugin again from Paseo.");
}

function paseoCommands(env: NodeJS.ProcessEnv = process.env): string[] {
  const installed =
    process.platform === "win32"
      ? env.LOCALAPPDATA && join(env.LOCALAPPDATA, "Programs", "Paseo", "resources", "bin", "paseo.cmd")
      : "/Applications/Paseo.app/Contents/Resources/bin/paseo";
  return [env.PASEO_BIN, env.PASEO_CLI, "paseo", installed].filter(
    (cli): cli is string => typeof cli === "string" && cli !== "",
  );
}

// On Windows Paseo's command is paseo.cmd, which Node can start only through
// cmd.exe. A hung CLI must fail so the next candidate is tried.
async function askPaseo(cli: string): Promise<string | null> {
  const options = { cwd: dirname(process.execPath), timeout: 10_000, encoding: "utf8" as const };
  try {
    const { stdout } =
      process.platform === "win32"
        ? await promisify(exec)(`"${cli}" plugin ls ${SKILL_NAME} --json`, options)
        : await promisify(execFile)(cli, ["plugin", "ls", SKILL_NAME, "--json"], options);
    const plugins = JSON.parse(stdout) as { id?: string; path?: string }[];
    return plugins.find((entry) => entry.id === SKILL_NAME)?.path ?? null;
  } catch {
    return null;
  }
}

// Fallback for a machine without the paseo CLI on PATH: Paseo's own config
// names the folder it will run. Only trust it when the skill is really there.
export async function pluginDirectoryFromConfig(home = homedir()): Promise<string | null> {
  try {
    const text = await readFile(join(home, ".paseo", "config.json"), "utf8");
    const config = JSON.parse(text) as { plugins?: Record<string, { path?: string }> };
    const path = config.plugins?.[SKILL_NAME]?.path;
    if (path && (await hasSkill(path))) return path;
  } catch {
    // A missing or malformed config is not an error here.
  }
  return null;
}

async function hasSkill(pluginDirectory: string): Promise<boolean> {
  return Boolean(await stat(join(skillSource(pluginDirectory), "SKILL.md")).catch(() => null));
}

// Runs once per load, when the server starts, so installing, enabling or
// reloading the plugin links the skill without a manual step. A failure leaves
// the links as they were and status reports it.
let installation: Promise<void> | null = null;

export function ensureSkillInstalled(): Promise<void> {
  installation ??= findPluginDirectory()
    .then((directory) => installSkill(defaultSkillPaths(), directory))
    .then(() => undefined)
    .catch(() => undefined);
  return installation;
}

export async function handleSkillStatus(): Promise<SkillStatus> {
  await ensureSkillInstalled();
  const pluginDirectory = await findPluginDirectory();
  return skillStatus(defaultSkillPaths(), pluginDirectory);
}

export async function handleInstallSkill(): Promise<SkillStatus> {
  await ensureSkillInstalled();
  const pluginDirectory = await findPluginDirectory();
  await installSkill(defaultSkillPaths(), pluginDirectory);
  return skillStatus(defaultSkillPaths(), pluginDirectory);
}
