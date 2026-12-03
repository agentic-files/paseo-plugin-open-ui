import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadAllowedFile, MAX_FILE_BYTES, MAX_IMAGE_BYTES, type LoadFileOptions } from "./file-loader";

let root: string;
let outsideDir: string;
let extraDir: string;
let options: LoadFileOptions;

beforeAll(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), "open-ui-root-"));
  outsideDir = await mkdtemp(path.join(os.homedir(), ".open-ui-outside-"));
  extraDir = await mkdtemp(path.join(os.homedir(), ".open-ui-extra-"));
  const storage = path.join(root, "storage");
  await mkdir(storage, { recursive: true });

  await writeFile(path.join(root, "notes.txt"), "hello\n");
  await writeFile(path.join(root, "data.json"), '{"ok":true}');
  await writeFile(path.join(root, "broken.json"), "{not json");
  await writeFile(path.join(root, "pixel.png"), Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  await writeFile(path.join(root, "big.txt"), Buffer.alloc(MAX_FILE_BYTES + 1, 97));
  await writeFile(path.join(root, "big.png"), Buffer.alloc(MAX_FILE_BYTES + 1024, 97));
  await writeFile(path.join(root, "huge.png"), Buffer.alloc(MAX_IMAGE_BYTES + 1, 97));
  await writeFile(path.join(storage, "thread.txt"), "thread\n");
  await writeFile(path.join(outsideDir, "secret.txt"), "secret\n");
  await writeFile(path.join(extraDir, "extra.txt"), "extra\n");
  await symlink(path.join(outsideDir, "secret.txt"), path.join(root, "link.txt"));

  options = { cwd: root, storageDir: storage, extraFolders: [extraDir] };
});

afterAll(async () => {
  await Promise.all([root, outsideDir, extraDir].map((dir) => rm(dir, { recursive: true, force: true })));
});

describe("loadAllowedFile", () => {
  it("reads a relative file from the workspace", async () => {
    await expect(loadAllowedFile("notes.txt", options)).resolves.toEqual({
      ok: true,
      type: "text",
      text: "hello\n",
    });
  });

  it("reads an absolute file inside the workspace", async () => {
    const result = await loadAllowedFile(path.join(root, "notes.txt"), options);
    expect(result.ok && result.type === "text" && result.text).toBe("hello\n");
  });

  it("reads from the thread storage prefix", async () => {
    await expect(loadAllowedFile("$PASEO_THREAD_STORAGE/thread.txt", options)).resolves.toEqual({
      ok: true,
      type: "text",
      text: "thread\n",
    });
    await expect(loadAllowedFile("$BB_THREAD_STORAGE/thread.txt", options)).resolves.toEqual({
      ok: true,
      type: "text",
      text: "thread\n",
    });
  });

  it("parses a .json file", async () => {
    await expect(loadAllowedFile("data.json", options)).resolves.toEqual({
      ok: true,
      type: "json",
      json: { ok: true },
    });
  });

  it("falls back to text for malformed json", async () => {
    await expect(loadAllowedFile("broken.json", options)).resolves.toEqual({
      ok: true,
      type: "text",
      text: "{not json",
    });
  });

  it("returns a data URL for an image", async () => {
    const result = await loadAllowedFile("pixel.png", options);
    expect(result).toMatchObject({ ok: true, type: "image", mimeType: "image/png" });
    if (result.ok && result.type === "image") {
      expect(result.dataUrl.startsWith("data:image/png;base64,")).toBe(true);
    }
  });

  it("rejects path traversal", async () => {
    for (const requested of ["../secret.txt", "sub/../../secret.txt", "..\\secret.txt"]) {
      const result = await loadAllowedFile(requested, options);
      expect(result.ok).toBe(false);
    }
  });

  it("rejects an absolute path outside every allowed root", async () => {
    const result = await loadAllowedFile(path.join(outsideDir, "secret.txt"), options);
    expect(result.ok).toBe(false);
  });

  it("rejects a symlink that escapes its root", async () => {
    const result = await loadAllowedFile("link.txt", options);
    expect(result.ok).toBe(false);
  });

  it("rejects a file over the size limit", async () => {
    const result = await loadAllowedFile("big.txt", options);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("limit");
  });

  it("allows a larger image than text under the image limit", async () => {
    const image = await loadAllowedFile("big.png", options);
    expect(image).toMatchObject({ ok: true, type: "image", mimeType: "image/png" });

    const text = await loadAllowedFile("big.txt", options);
    expect(text.ok).toBe(false);
  });

  it("rejects an image over the image limit", async () => {
    const result = await loadAllowedFile("huge.png", options);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain(`${MAX_IMAGE_BYTES}`);
  });

  it("honors an explicit maxBytes for images", async () => {
    const result = await loadAllowedFile("big.png", { ...options, maxBytes: MAX_FILE_BYTES });
    expect(result.ok).toBe(false);
  });

  it("normalizes a file:// url before the root checks", async () => {
    const url = `file://${path.join(root, "notes.txt")}`;
    await expect(loadAllowedFile(url, options)).resolves.toEqual({
      ok: true,
      type: "text",
      text: "hello\n",
    });
    await expect(loadAllowedFile("file://$PASEO_THREAD_STORAGE/thread.txt", options)).resolves.toEqual(
      { ok: true, type: "text", text: "thread\n" },
    );
  });

  it("rejects a file:// url outside every allowed root", async () => {
    const outside = await loadAllowedFile("file:///etc/passwd", options);
    expect(outside.ok).toBe(false);

    const secret = await loadAllowedFile(`file://${path.join(outsideDir, "secret.txt")}`, options);
    expect(secret.ok).toBe(false);
  });

  it("rejects traversal hidden in a file:// url", async () => {
    const result = await loadAllowedFile("file://$PASEO_THREAD_STORAGE/../../secret.txt", options);
    expect(result.ok).toBe(false);
  });

  it("reports a missing file", async () => {
    const result = await loadAllowedFile("missing.txt", options);
    expect(result).toEqual({ ok: false, error: "file not found" });
  });

  it("reads from an extra folder", async () => {
    const result = await loadAllowedFile(path.join(extraDir, "extra.txt"), options);
    expect(result.ok && result.type === "text" && result.text).toBe("extra\n");
  });

  it("rejects an empty path", async () => {
    const result = await loadAllowedFile("", options);
    expect(result.ok).toBe(false);
  });
});
