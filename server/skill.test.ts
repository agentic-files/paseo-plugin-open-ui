import { lstat, mkdir, mkdtemp, readFile, readlink, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, URL } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  defaultSkillPaths,
  installSkill,
  pluginDirectoryFromConfig,
  SKILL_NAME,
  skillSource,
  skillState,
  skillStatus,
} from "./skill";

let root: string;
let plugin: string;
let paths: string[];

async function makePlugin(directory: string) {
  await mkdir(join(directory, "skills", SKILL_NAME), { recursive: true });
  await writeFile(join(directory, "skills", SKILL_NAME, "SKILL.md"), "---\nname: open-ui\n---\n");
  return directory;
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "open-ui-skill-"));
  plugin = await makePlugin(join(root, "plugin"));
  paths = [".agents", ".claude", ".codex"].map((folder) => join(root, "home", folder, "skills", SKILL_NAME));
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe("defaultSkillPaths", () => {
  it("names the same three folders Paseo installs skills into", () => {
    expect(defaultSkillPaths("/home/me")).toEqual([
      "/home/me/.agents/skills/open-ui",
      "/home/me/.claude/skills/open-ui",
      "/home/me/.codex/skills/open-ui",
    ]);
  });
});

describe("installSkill", () => {
  it("links a missing skill into every folder and creates parents", async () => {
    expect(await skillState(paths[0], plugin)).toBe("missing");

    expect(await installSkill(paths, plugin)).toBe(true);

    for (const path of paths) {
      expect((await lstat(path)).isSymbolicLink()).toBe(true);
      expect(await skillState(path, plugin)).toBe("current");
      expect(await readlink(path)).toBe(skillSource(plugin));
    }
  });

  it("writes nothing the second time", async () => {
    await installSkill(paths, plugin);

    expect(await installSkill(paths, plugin)).toBe(false);
    for (const path of paths) expect(await skillState(path, plugin)).toBe("current");
  });

  it("repoints a link to an older copy of the plugin", async () => {
    const older = await makePlugin(join(root, "older-plugin"));
    for (const path of paths) {
      await mkdir(dirname(path), { recursive: true });
      await symlink(skillSource(older), path, "dir");
    }
    expect(await skillState(paths[0], plugin)).toBe("outdated");

    expect(await installSkill(paths, plugin)).toBe(true);

    for (const path of paths) expect(await skillState(path, plugin)).toBe("current");
  });

  it("leaves a real folder alone", async () => {
    await mkdir(paths[0], { recursive: true });
    await writeFile(join(paths[0], "SKILL.md"), "someone else's skill");

    expect(await installSkill(paths, plugin)).toBe(true);

    expect(await skillState(paths[0], plugin)).toBe("foreign");
    expect(await readlink(paths[0]).catch(() => null)).toBeNull();
    expect(await lstat(join(paths[0], "SKILL.md"))).toBeTruthy();
    expect(await skillState(paths[1], plugin)).toBe("current");
  });

  it("leaves an unrelated symlink alone", async () => {
    const elsewhere = join(root, "elsewhere");
    await mkdir(elsewhere, { recursive: true });
    await mkdir(dirname(paths[0]), { recursive: true });
    await symlink(elsewhere, paths[0], "dir");

    await installSkill(paths, plugin);

    expect(await skillState(paths[0], plugin)).toBe("foreign");
    expect(await readlink(paths[0])).toBe(elsewhere);
  });
});

describe("skillStatus", () => {
  it("reports every folder and an overall state", async () => {
    await installSkill(paths, plugin);
    const current = await skillStatus(paths, plugin);
    expect(current.state).toBe("current");
    expect(current.targets.map((target) => target.path)).toEqual(paths);

    await rm(paths[1]);
    expect((await skillStatus(paths, plugin)).state).toBe("missing");

    const older = await makePlugin(join(root, "older-plugin"));
    await symlink(skillSource(older), paths[1], "dir");
    const outdated = await skillStatus(paths, plugin);
    expect(outdated.state).toBe("outdated");
    expect(outdated.targets[1].state).toBe("outdated");
  });
});

describe("pluginDirectoryFromConfig", () => {
  it("reads the plugin folder Paseo will run", async () => {
    const home = join(root, "config-home");
    await mkdir(join(home, ".paseo"), { recursive: true });
    await writeFile(
      join(home, ".paseo", "config.json"),
      JSON.stringify({ plugins: { "open-ui": { path: plugin } } }),
    );

    expect(await pluginDirectoryFromConfig(home)).toBe(plugin);
  });

  it("ignores a folder without the skill", async () => {
    const home = join(root, "config-home");
    await mkdir(join(home, ".paseo"), { recursive: true });
    await writeFile(
      join(home, ".paseo", "config.json"),
      JSON.stringify({ plugins: { "open-ui": { path: join(root, "nowhere") } } }),
    );

    expect(await pluginDirectoryFromConfig(home)).toBeNull();
  });

  it("returns null for a missing or malformed config", async () => {
    const home = join(root, "config-home");
    expect(await pluginDirectoryFromConfig(home)).toBeNull();

    await mkdir(join(home, ".paseo"), { recursive: true });
    await writeFile(join(home, ".paseo", "config.json"), "{not json");
    expect(await pluginDirectoryFromConfig(home)).toBeNull();
  });
});

describe("shipped skill", () => {
  it("has one router that names every reference it ships", async () => {
    const directory = fileURLToPath(new URL("../skills/open-ui/", import.meta.url));
    const text = await readFile(join(directory, "SKILL.md"), "utf8");

    expect(text.startsWith("---\nname: open-ui\n")).toBe(true);
    for (const reference of ["core-contract", "svg-diagrams", "advanced-visualization", "interactive-tool"]) {
      expect(text).toContain(`references/${reference}.md`);
      expect((await stat(join(directory, "references", `${reference}.md`))).isFile()).toBe(true);
    }
  });
});
