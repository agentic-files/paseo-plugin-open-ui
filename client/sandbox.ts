import type { PluginTheme } from "@getpaseo/plugin";
import {
  FORM_STYLES_WITH_STAGGER_CSS,
  IMPORTMAP_SCRIPT_TAG,
  SVG_CLASSES_CSS,
  THEME_CSS,
} from "../shared/design-system";
import { IDIOMORPH_JS } from "../shared/idiomorph-inline";
import { TRIP_ANIMATOR_SCRIPT } from "../shared/trip-animator";

export const OPEN_UI_MESSAGE_SOURCE = "paseo-open-ui";

export const MIN_HEIGHT = 60;
export const MAX_HEIGHT = 4000;

const CDN_ORIGINS = [
  "https://esm.sh",
  "https://cdnjs.cloudflare.com",
  "https://cdn.jsdelivr.net",
  "https://unpkg.com",
] as const;

const MAP_ORIGINS = [
  "https://tile.openstreetmap.org",
  "https://*.tile.openstreetmap.org",
  "https://basemap.nationalmap.gov",
  "https://upload.wikimedia.org",
  "https://thumb.wikimedia.org",
  "https://commons.wikimedia.org",
] as const;

const PREVIEW_CSP_META =
  `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'">`;

/** Clamps a reported iframe height, rejecting values that are not finite numbers. */
export function clampHeight(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, Math.round(value)));
}

export function buildCspMeta(options: {
  allowCdnLibraries: boolean;
  allowMapTilesAndPhotos: boolean;
}): string {
  const script = ["'unsafe-inline'"];
  const style = ["'unsafe-inline'"];
  const img = ["data:", "blob:"];
  const font = ["data:"];
  const connect: string[] = [];

  if (options.allowCdnLibraries) {
    script.push(...CDN_ORIGINS);
    style.push(...CDN_ORIGINS);
    font.push(...CDN_ORIGINS);
    connect.push(...CDN_ORIGINS);
  }
  if (options.allowMapTilesAndPhotos) {
    img.push("https:");
    connect.push(...MAP_ORIGINS);
  }

  const directives = [
    "default-src 'none'",
    `script-src ${script.join(" ")}`,
    `style-src ${style.join(" ")}`,
    `img-src ${img.join(" ")}`,
    `font-src ${font.join(" ")}`,
    "media-src data: blob:",
    connect.length > 0 ? `connect-src ${connect.join(" ")}` : "connect-src 'none'",
  ];
  return `<meta http-equiv="Content-Security-Policy" content="${directives.join("; ")}">`;
}

function colorChannel(value: number): number {
  const scaled = value / 255;
  return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
}

function colorLuminance(color: string): number | null {
  const value = color.trim();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value);
  if (hex !== null) {
    const digits = hex[1] ?? "";
    const full =
      digits.length === 3
        ? digits
            .split("")
            .map((digit) => digit + digit)
            .join("")
        : digits;
    const r = Number.parseInt(full.slice(0, 2), 16);
    const g = Number.parseInt(full.slice(2, 4), 16);
    const b = Number.parseInt(full.slice(4, 6), 16);
    return 0.2126 * colorChannel(r) + 0.7152 * colorChannel(g) + 0.0722 * colorChannel(b);
  }
  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(value);
  if (rgb !== null) {
    return (
      0.2126 * colorChannel(Number(rgb[1])) +
      0.7152 * colorChannel(Number(rgb[2])) +
      0.0722 * colorChannel(Number(rgb[3]))
    );
  }
  return null;
}

/** Maps Paseo theme colors to the design system CSS variables, plus the matching color scheme.
 * The unprefixed variables are the legacy set emitted by paseo-plugin-genui for ```app blocks. */
export function buildThemeOverrideCss(theme: PluginTheme): string {
  const colors = theme.colors;
  const luminance = colorLuminance(colors.surface0);
  const scheme = luminance !== null && luminance < 0.5 ? "dark" : "light";
  const vars: Record<string, string> = {
    "--color-background-primary": colors.surface0,
    "--color-background-secondary": colors.surface1,
    "--color-background-tertiary": colors.surface2,
    "--color-text-primary": colors.foreground,
    "--color-text-secondary": colors.foregroundMuted,
    "--color-text-tertiary": colors.foregroundMuted,
    "--color-border-primary": colors.border,
    "--color-border-secondary": colors.border,
    "--color-border-tertiary": colors.border,
    "--background": colors.surface0,
    "--card": colors.surface1,
    "--muted": colors.surface2,
    "--border": colors.border,
    "--foreground": colors.foreground,
    "--muted-foreground": colors.foregroundMuted,
    "--subtle-foreground": colors.foregroundMuted,
    "--primary": colors.accent,
    "--primary-foreground": colors.accentForeground,
    "--accent": colors.accent,
    "--success": colors.statusSuccess,
    "--warning": colors.statusWarning,
    "--destructive": colors.statusDanger,
  };
  const declarations = Object.entries(vars)
    .map(([name, value]) => `  ${name}: ${value};`)
    .join("\n");
  return `:root {\n  color-scheme: ${scheme};\n${declarations}\n}`;
}

const REMOTE_SRC = /^(?:https?:|data:|blob:)/i;

function isNonLocalSrc(value: string): boolean {
  const trimmed = value.trim();
  return (
    trimmed === "" ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("#") ||
    REMOTE_SRC.test(trimmed)
  );
}

function fileUrlToPath(value: string): string {
  if (!/^file:\/\//i.test(value)) return value;
  const rest = value.slice("file://".length);
  try {
    return decodeURIComponent(rest);
  } catch {
    return rest;
  }
}

function escapeAttribute(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
}

const PROTECTED_BLOCK = /(<script\b[^>]*>[\s\S]*?(?:<\/script\s*>|$)|<style\b[^>]*>[\s\S]*?(?:<\/style\s*>|$))/gi;
const IMG_TAG = /<img\b[^>]*>/gi;
const SRC_ATTRIBUTE = /\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)')/i;

function rewriteImgTag(tag: string): string {
  if (/\bdata-open-ui-src\b/i.test(tag)) return tag;
  const match = SRC_ATTRIBUTE.exec(tag);
  if (match === null) return tag;
  const raw = match[1] ?? match[2] ?? "";
  if (isNonLocalSrc(raw)) return tag;
  const local = fileUrlToPath(raw.trim());
  return tag.replace(match[0], () => `data-open-ui-src="${escapeAttribute(local)}"`);
}

/** Moves local image paths into data-open-ui-src so the bridge loads them before the browser
 * fires a 404. Script and style contents are left alone, since a path there is a JS string. */
export function rewriteLocalImageSrcs(html: string): string {
  return html
    .split(PROTECTED_BLOCK)
    .map((part) =>
      /^<(?:script|style)\b/i.test(part) ? part : part.replace(IMG_TAG, rewriteImgTag),
    )
    .join("");
}

const MORPH_ENTER_CSS = `
.morph-enter {
  animation: open-ui-morph-enter 180ms ease-out;
}
@keyframes open-ui-morph-enter {
  from {
    opacity: 0;
    transform: translateY(2px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}
`;

const BASE_RESET_CSS = `
html, body {
  margin: 0;
  padding: 0;
  height: auto;
  overflow-x: hidden;
  box-sizing: border-box;
}
body {
  padding: 12px;
}
`;

function designStyles(themeCss: string): string {
  return [
    `<style>${BASE_RESET_CSS}</style>`,
    `<style>${THEME_CSS}</style>`,
    `<style>${SVG_CLASSES_CSS}</style>`,
    `<style>${FORM_STYLES_WITH_STAGGER_CSS}</style>`,
    `<style>${themeCss}</style>`,
  ].join("\n");
}

/** True when the fragment is already a full HTML document rather than a body fragment. */
function isFullDocument(code: string): boolean {
  return /<html[\s>]/i.test(code) || /<head[\s>]/i.test(code);
}

function withInjectedHead(code: string, head: string): string {
  const openingHead = /<head([^>]*)>/i.exec(code);
  if (openingHead !== null) {
    return code.replace(openingHead[0], `${openingHead[0]}\n${head}`);
  }
  const openingHtml = /<html([^>]*)>/i.exec(code);
  if (openingHtml !== null) {
    return code.replace(openingHtml[0], `${openingHtml[0]}\n<head>\n${head}\n</head>`);
  }
  return code;
}

function documentShell(head: string, body: string): string {
  return [
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    head,
    "</head>",
    "<body>",
    body,
    "</body>",
    "</html>",
  ].join("\n");
}

function previewScript(channelId: string): string {
  return `<script>
(function () {
  var SOURCE = ${JSON.stringify(OPEN_UI_MESSAGE_SOURCE)};
  var CHANNEL = ${JSON.stringify(channelId)};
  function post(message) {
    message.source = SOURCE;
    message.channelId = CHANNEL;
    window.parent.postMessage(message, "*");
  }
  var lastHeadHtml = null;
  var lastBodyHtml = null;
  function applyHead(html) {
    if (html === lastHeadHtml) return;
    lastHeadHtml = html;
    var previous = document.querySelectorAll("style[data-open-ui-stream]");
    for (var i = 0; i < previous.length; i += 1) previous[i].remove();
    var template = document.createElement("template");
    template.innerHTML = html || "";
    var styles = template.content.querySelectorAll("style");
    for (var j = 0; j < styles.length; j += 1) {
      var style = document.createElement("style");
      style.setAttribute("data-open-ui-stream", "1");
      style.textContent = styles[j].textContent;
      document.head.appendChild(style);
    }
  }
  function markNewNode(node) {
    if (node.nodeType !== 1) return node;
    node.classList.add("morph-enter");
    node.addEventListener("animationend", function () {
      node.classList.remove("morph-enter");
    });
    return node;
  }
  function applyBody(html) {
    if (html === lastBodyHtml) return;
    lastBodyHtml = html;
    if (typeof Idiomorph === "undefined") return;
    Idiomorph.morph(document.body, html, {
      morphStyle: "innerHTML",
      callbacks: { beforeNodeAdded: markNewNode }
    });
  }
  var lastHeight = -1;
  function measureHeight() {
    var body = document.body;
    if (!body) {
      return document.documentElement ? document.documentElement.scrollHeight : 0;
    }
    return Math.max(
      body.scrollHeight,
      body.offsetHeight,
      body.getBoundingClientRect().height
    );
  }
  function report() {
    var height = Math.ceil(measureHeight());
    if (!isFinite(height) || height <= 0 || height === lastHeight) return;
    lastHeight = height;
    post({ type: "resize", height: height });
  }
  var reportFrame = 0;
  function scheduleReport() {
    if (reportFrame) return;
    reportFrame = window.requestAnimationFrame(function () {
      reportFrame = 0;
      report();
    });
  }
  window.addEventListener("message", function (event) {
    var data = event.data;
    if (!data || data.source !== SOURCE || data.channelId !== CHANNEL) return;
    if (data.type !== "preview-update") return;
    applyHead(data.headHtml || "");
    applyBody(data.bodyHtml || "");
    report();
  });
  var observer = new ResizeObserver(report);
  function watch() {
    var body = document.body;
    if (!body) return;
    observer.observe(body);
    if (typeof MutationObserver !== "undefined") {
      var mutations = new MutationObserver(scheduleReport);
      mutations.observe(body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["style", "class"]
      });
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(report);
  }
  function onReady() {
    watch();
    report();
    post({ type: "preview-ready" });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", onReady);
  } else {
    onReady();
  }
  window.addEventListener("load", report);
})();
</script>`;
}

function bridgeScript(channelId: string): string {
  return `<script>
(function () {
  var SOURCE = ${JSON.stringify(OPEN_UI_MESSAGE_SOURCE)};
  var CHANNEL = ${JSON.stringify(channelId)};
  var pending = new Map();
  var sequence = 0;
  function post(message) {
    message.source = SOURCE;
    message.channelId = CHANNEL;
    window.parent.postMessage(message, "*");
  }
  function request(type, payload) {
    return new Promise(function (resolve, reject) {
      var requestId = "req-" + (++sequence) + "-" + Math.random().toString(36).slice(2);
      pending.set(requestId, { resolve: resolve, reject: reject });
      var message = { type: type, requestId: requestId };
      for (var key in payload) message[key] = payload[key];
      post(message);
    });
  }
  window.addEventListener("message", function (event) {
    var data = event.data;
    if (!data || data.source !== SOURCE || data.channelId !== CHANNEL) return;
    if (data.type !== "response") return;
    var entry = pending.get(data.requestId);
    if (!entry) return;
    pending.delete(data.requestId);
    if (data.ok) entry.resolve(data.data);
    else entry.reject(new Error(data.error || "Request failed"));
  });
  function sendPrompt(text) {
    return request("send-prompt", { text: String(text) });
  }
  function openLink(url) {
    return request("open-link", { url: String(url) });
  }
  function loadWorkspaceFile(path) {
    return request("load-file", { path: String(path) });
  }
  window.openUI = { sendPrompt: sendPrompt, openLink: openLink, loadWorkspaceFile: loadWorkspaceFile };
  window.sendPrompt = sendPrompt;
  window.openLink = openLink;
  window.loadWorkspaceFile = loadWorkspaceFile;
  window.Websandbox = {
    connection: {
      remote: {
        sendPrompt: function (input) {
          return sendPrompt(input && input.text != null ? input.text : input);
        },
        openLink: function (input) {
          return openLink(input && input.url != null ? input.url : input);
        }
      }
    }
  };
  document.addEventListener(
    "click",
    function (event) {
      var target = event.target;
      var anchor = target && target.closest ? target.closest("a[href]") : null;
      if (!anchor) return;
      var href = anchor.getAttribute("href") || "";
      if (!/^https?:/i.test(href)) return;
      event.preventDefault();
      openLink(href).catch(function () {});
    },
    true
  );
  var lastHeight = -1;
  function measureHeight() {
    var body = document.body;
    if (!body) {
      return document.documentElement ? document.documentElement.scrollHeight : 0;
    }
    return Math.max(
      body.scrollHeight,
      body.offsetHeight,
      body.getBoundingClientRect().height
    );
  }
  function report() {
    var height = Math.ceil(measureHeight());
    if (!isFinite(height) || height <= 0 || height === lastHeight) return;
    lastHeight = height;
    post({ type: "resize", height: height });
  }
  var reportFrame = 0;
  function scheduleReport() {
    if (reportFrame) return;
    reportFrame = window.requestAnimationFrame(function () {
      reportFrame = 0;
      report();
    });
  }
  var REMOTE = /^(https?:|data:|blob:)/i;
  function isLocalSrc(value) {
    var trimmed = String(value || "").trim();
    if (trimmed === "" || trimmed.indexOf("//") === 0 || trimmed.charAt(0) === "#") return false;
    return !REMOTE.test(trimmed);
  }
  function localPath(value) {
    var path = String(value || "").trim();
    if (/^file:\\/\\//i.test(path)) {
      path = path.slice(7);
      try {
        path = decodeURIComponent(path);
      } catch (error) {
        // A malformed escape is passed through as-is so the host can report it.
      }
    }
    return path;
  }
  function hydrateImage(img) {
    if (!img || img.nodeType !== 1 || img.tagName !== "IMG") return;
    if (img.hasAttribute("data-open-ui-loaded") || img.hasAttribute("data-open-ui-loading")) return;
    var source = img.getAttribute("data-open-ui-src");
    var src = img.getAttribute("src");
    if (src !== null && isLocalSrc(src)) {
      source = src.trim();
      img.removeAttribute("src");
      img.setAttribute("data-open-ui-src", source);
    }
    if (source === null || !isLocalSrc(source)) return;
    img.setAttribute("data-open-ui-loading", "1");
    loadWorkspaceFile(localPath(source)).then(
      function (res) {
        if (res && res.ok && res.type === "image" && res.dataUrl) {
          img.addEventListener("load", function () { scheduleReport(); }, { once: true });
          img.src = res.dataUrl;
          img.setAttribute("data-open-ui-loaded", "1");
          img.removeAttribute("data-open-ui-loading");
          scheduleReport();
          return;
        }
        img.removeAttribute("data-open-ui-loading");
        img.setAttribute("data-open-ui-error", (res && res.error) || "Failed to load image");
        scheduleReport();
      },
      function (error) {
        img.removeAttribute("data-open-ui-loading");
        img.setAttribute(
          "data-open-ui-error",
          String((error && error.message) || error || "Failed to load image")
        );
        scheduleReport();
      }
    );
  }
  function hydrateImages(root) {
    if (!root) return;
    if (root.nodeType === 1 && root.tagName === "IMG") hydrateImage(root);
    if (!root.querySelectorAll) return;
    var images = root.querySelectorAll("img");
    for (var i = 0; i < images.length; i += 1) hydrateImage(images[i]);
  }
  var observer = new ResizeObserver(report);
  function watch() {
    var body = document.body;
    if (!body) return;
    observer.observe(body);
    if (typeof MutationObserver !== "undefined") {
      var mutations = new MutationObserver(function (records) {
        for (var i = 0; i < records.length; i += 1) {
          var record = records[i];
          if (record.type === "attributes") {
            hydrateImage(record.target);
            continue;
          }
          var added = record.addedNodes || [];
          for (var j = 0; j < added.length; j += 1) hydrateImages(added[j]);
        }
        scheduleReport();
      });
      mutations.observe(body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["style", "class", "src", "data-open-ui-src"]
      });
    }
    hydrateImages(body);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(report);
  }
  function onReady() {
    watch();
    report();
    post({ type: "final-ready" });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", onReady);
  } else {
    onReady();
  }
  window.addEventListener("load", function () {
    report();
    post({ type: "final-ready" });
  });
  window.addEventListener("error", function (event) {
    post({ type: "runtime-error", message: String((event && event.message) || "Script error") });
  });
  window.addEventListener("unhandledrejection", function (event) {
    var reason = event && event.reason;
    post({
      type: "runtime-error",
      message: String(reason && reason.message ? reason.message : reason)
    });
  });
})();
</script>`;
}

const STANDALONE_BRIDGE = `<script>
(function () {
  window.openUI = {
    sendPrompt: function () {
      return Promise.reject(new Error("This exported page has no agent to send a prompt to."));
    },
    openLink: function (url) {
      window.open(String(url), "_blank", "noopener");
      return Promise.resolve(true);
    },
    loadWorkspaceFile: function () {
      return Promise.resolve({ ok: false, error: "This exported page cannot read workspace files." });
    }
  };
  window.sendPrompt = window.openUI.sendPrompt;
  window.openLink = window.openUI.openLink;
  window.loadWorkspaceFile = window.openUI.loadWorkspaceFile;
  window.Websandbox = {
    connection: {
      remote: {
        sendPrompt: function (input) {
          return window.openUI.sendPrompt(input && input.text != null ? input.text : input);
        },
        openLink: function (input) {
          return window.openUI.openLink(input && input.url != null ? input.url : input);
        }
      }
    }
  };
})();
</script>`;

/** Streaming preview document. The host sends preview-update messages into it. */
export function buildPreviewSrcdoc(theme: PluginTheme | string, channelId: string): string {
  const themeCss = typeof theme === "string" ? theme : buildThemeOverrideCss(theme);
  return documentShell(
    [
      PREVIEW_CSP_META,
      designStyles(themeCss),
      `<style>${MORPH_ENTER_CSS}</style>`,
      `<script>${IDIOMORPH_JS}</script>`,
      previewScript(channelId),
    ].join("\n"),
    "",
  );
}

export interface SandboxOptions {
  theme: PluginTheme;
  channelId: string;
  allowCdnLibraries: boolean;
  allowMapTilesAndPhotos: boolean;
}

export interface SandboxCssOptions {
  themeCss: string;
  channelId: string;
  allowCdnLibraries: boolean;
  allowMapTilesAndPhotos: boolean;
}

type ThemeSource = { theme: PluginTheme } | { themeCss: string };

function resolveThemeCss(options: ThemeSource): string {
  return "themeCss" in options ? options.themeCss : buildThemeOverrideCss(options.theme);
}

/** Final sandboxed document with the CSP, optional libraries, the host bridge and the user fragment. */
export function buildFinalSrcdoc(
  code: string,
  options: SandboxOptions | SandboxCssOptions,
): string {
  const head = [
    buildCspMeta(options),
    options.allowCdnLibraries ? IMPORTMAP_SCRIPT_TAG : "",
    options.allowCdnLibraries ? TRIP_ANIMATOR_SCRIPT : "",
    designStyles(resolveThemeCss(options)),
    bridgeScript(options.channelId),
  ]
    .filter((part) => part !== "")
    .join("\n");
  const fragment = rewriteLocalImageSrcs(code);
  return isFullDocument(fragment) ? withInjectedHead(fragment, head) : documentShell(head, fragment);
}

/** Self-contained downloadable document with a local bridge stub that never talks to a host. */
export function buildStandaloneExportHtml(
  code: string,
  options: Omit<SandboxOptions, "channelId"> | Omit<SandboxCssOptions, "channelId">,
): string {
  const head = [
    buildCspMeta(options),
    options.allowCdnLibraries ? IMPORTMAP_SCRIPT_TAG : "",
    options.allowCdnLibraries ? TRIP_ANIMATOR_SCRIPT : "",
    designStyles(resolveThemeCss(options)),
    STANDALONE_BRIDGE,
  ]
    .filter((part) => part !== "")
    .join("\n");
  return isFullDocument(code) ? withInjectedHead(code, head) : documentShell(head, code);
}
