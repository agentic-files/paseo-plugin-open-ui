import { constants } from "node:fs";
import { mkdir, open, realpath } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { PluginHandlerContext } from "@getpaseo/plugin/server";
import type { LoadedFile } from "../shared/rpc";

type PaseoApi = PluginHandlerContext["paseo"];

export const MAX_FILE_BYTES = 2 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

const STORAGE_PREFIXES = ["$BB_THREAD_STORAGE/", "$PASEO_THREAD_STORAGE/"] as const;

const IMAGE_TYPES: Readonly<Record<string, string>> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  svg: "image/svg+xml",
  avif: "image/avif",
};

const REFUSAL =
  "only files in this agent's workspace, its thread storage, /tmp or a folder added in Open UI settings can be loaded";

export interface LoadFileOptions {
  cwd: string | null;
  storageDir: string;
  extraFolders?: readonly string[];
  maxBytes?: number;
}

function expandHome(requested: string): string {
  return requested === "~" || requested.startsWith("~/")
    ? path.join(os.homedir(), requested.slice(1))
    : requested;
}

function isInside(root: string, target: string): boolean {
  const relative = path.relative(path.resolve(root), path.resolve(target));
  return (
    relative !== "" &&
    relative !== ".." &&
    !relative.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relative)
  );
}

function hasTraversal(requested: string): boolean {
  return requested.split(/[\\/]/).some((segment) => segment === "..");
}

function normalizeRequested(requested: string): string {
  if (!/^file:\/\//i.test(requested)) return requested;
  const rest = requested.slice("file://".length);
  try {
    return decodeURIComponent(rest);
  } catch {
    return rest;
  }
}

function extensionOf(requested: string): string {
  return /\.([^./\\]+)$/.exec(requested)?.[1]?.toLowerCase() ?? "";
}

function byteLimitFor(requested: string): number {
  return IMAGE_TYPES[extensionOf(requested)] === undefined ? MAX_FILE_BYTES : MAX_IMAGE_BYTES;
}

function rootsOf(options: LoadFileOptions): string[] {
  const roots = [options.storageDir, "/tmp", "/private/tmp"];
  if (options.cwd !== null) roots.push(options.cwd);
  for (const folder of options.extraFolders ?? []) {
    const expanded = path.resolve(expandHome(folder));
    if (path.isAbsolute(expanded)) roots.push(expanded);
  }
  return roots;
}

function candidateTargets(requested: string, options: LoadFileOptions): string[] {
  for (const prefix of STORAGE_PREFIXES) {
    if (requested.startsWith(prefix)) {
      return [path.resolve(options.storageDir, requested.slice(prefix.length))];
    }
  }
  const expanded = expandHome(requested);
  if (path.isAbsolute(expanded)) return [path.resolve(expanded)];
  const targets = [path.resolve(options.storageDir, expanded)];
  if (options.cwd !== null) targets.unshift(path.resolve(options.cwd, expanded));
  return targets;
}

async function readConfined(
  root: string,
  target: string,
  requested: string,
  maxBytes: number,
): Promise<LoadedFile> {
  let realRoot: string;
  let realTarget: string;
  try {
    realRoot = await realpath(root);
    realTarget = await realpath(target);
  } catch (cause) {
    const code = typeof cause === "object" && cause !== null && "code" in cause ? cause.code : null;
    return { ok: false, error: code === "ENOENT" ? "file not found" : String(cause) };
  }

  // Symlinks must resolve inside the same allowed root, not merely start there lexically.
  if (!isInside(realRoot, realTarget)) return { ok: false, error: REFUSAL };

  const flags = constants.O_RDONLY | (typeof constants.O_NOFOLLOW === "number" ? constants.O_NOFOLLOW : 0);
  const handle = await open(realTarget, flags).catch(() => null);
  if (handle === null) return { ok: false, error: "file could not be opened" };
  try {
    const info = await handle.stat();
    if (!info.isFile()) return { ok: false, error: "not a regular file" };
    if (info.size > maxBytes) {
      return { ok: false, error: `${info.size} bytes is over the ${maxBytes}-byte limit` };
    }
    const bytes = await handle.readFile();
    const extension = extensionOf(requested);
    const mimeType = IMAGE_TYPES[extension];
    if (mimeType !== undefined) {
      return { ok: true, type: "image", dataUrl: `data:${mimeType};base64,${bytes.toString("base64")}`, mimeType };
    }
    const content = bytes.toString("utf8").replace(/^\uFEFF/, "");
    if (extension === "json") {
      try {
        return { ok: true, type: "json", json: JSON.parse(content) };
      } catch {
        // A malformed or partial .json still reads better as text than as an error.
        return { ok: true, type: "text", text: content };
      }
    }
    return { ok: true, type: "text", text: content };
  } finally {
    await handle.close().catch(() => undefined);
  }
}

/** Reads a file only from the allowed roots, without following links that escape them. */
export async function loadAllowedFile(
  requested: string,
  options: LoadFileOptions,
): Promise<LoadedFile> {
  const normalized = normalizeRequested(requested);
  if (normalized.trim() === "") return { ok: false, error: "a file path is required" };
  if (hasTraversal(normalized)) return { ok: false, error: REFUSAL };

  const roots = rootsOf(options);
  const maxBytes = options.maxBytes ?? byteLimitFor(normalized);
  let missing: LoadedFile | undefined;

  for (const target of candidateTargets(normalized, options)) {
    const root = roots.find((candidate) => isInside(candidate, target));
    if (root === undefined) continue;
    const result = await readConfined(root, target, normalized, maxBytes);
    if (result.ok) return result;
    // A bare relative name may live in the workspace or the thread storage, so
    // only a real read failure stops the search.
    if (result.error !== "file not found") return result;
    missing ??= result;
  }
  return missing ?? { ok: false, error: REFUSAL };
}

export function agentStorageDir(agentId: string): string {
  const safeId = agentId.replace(/[^A-Za-z0-9._-]/g, "_");
  return path.join(os.tmpdir(), "paseo-open-ui-storage", safeId);
}

const cwdCache = new Map<string, { at: number; cwd: string | null }>();
const CWD_CACHE_MS = 60_000;

export async function resolveAgentCwd(paseo: PaseoApi, agentId: string): Promise<string | null> {
  const cached = cwdCache.get(agentId);
  if (cached !== undefined && Date.now() - cached.at < CWD_CACHE_MS) return cached.cwd;
  try {
    const handle = paseo.agents.ref(agentId);
    const current = handle.current();
    if (current?.cwd) {
      cwdCache.set(agentId, { at: Date.now(), cwd: current.cwd });
      return current.cwd;
    }
    const refreshed = await handle.refresh();
    const cwd = refreshed?.agent.cwd ?? null;
    cwdCache.set(agentId, { at: Date.now(), cwd });
    return cwd;
  } catch {
    return null;
  }
}

export async function prepareStorageDir(agentId: string): Promise<string> {
  const dir = agentStorageDir(agentId);
  await mkdir(dir, { recursive: true }).catch(() => undefined);
  return dir;
}
