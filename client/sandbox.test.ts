import type { PluginTheme } from "@getpaseo/plugin";
import { describe, expect, it } from "vitest";
import {
  buildCspMeta,
  buildFinalSrcdoc,
  buildPreviewSrcdoc,
  buildStandaloneExportHtml,
  buildThemeOverrideCss,
  clampHeight,
  MAX_HEIGHT,
  MIN_HEIGHT,
} from "./sandbox";

const lightTheme: PluginTheme = {
  colors: {
    surface0: "#ffffff",
    surface1: "#f7f6f3",
    surface2: "#efeee9",
    border: "#e1e0da",
    foreground: "#1a1a1a",
    foregroundMuted: "#73726c",
    accent: "#185fa5",
    accentForeground: "#ffffff",
    statusSuccess: "#3b6d11",
    statusWarning: "#854f0b",
    statusDanger: "#a32d2d",
  },
};

const darkTheme: PluginTheme = {
  ...lightTheme,
  colors: { ...lightTheme.colors, surface0: "#111111", foreground: "#f5f5f5" },
};

const bothAllowed = { allowCdnLibraries: true, allowMapTilesAndPhotos: true };
const bothDenied = { allowCdnLibraries: false, allowMapTilesAndPhotos: false };

describe("clampHeight", () => {
  it("keeps a valid height", () => {
    expect(clampHeight(320)).toBe(320);
    expect(clampHeight(320.4)).toBe(320);
  });

  it("clamps to the allowed range", () => {
    expect(clampHeight(0)).toBe(MIN_HEIGHT);
    expect(clampHeight(-50)).toBe(MIN_HEIGHT);
    expect(clampHeight(99999)).toBe(MAX_HEIGHT);
  });

  it("rejects values that are not finite numbers", () => {
    expect(clampHeight(Number.NaN)).toBeNull();
    expect(clampHeight(Number.POSITIVE_INFINITY)).toBeNull();
    expect(clampHeight("320")).toBeNull();
    expect(clampHeight(null)).toBeNull();
    expect(clampHeight(undefined)).toBeNull();
  });
});

describe("buildCspMeta", () => {
  it("allows only inline scripts and local data by default", () => {
    const meta = buildCspMeta(bothDenied);
    expect(meta).toContain("default-src 'none'");
    expect(meta).toContain("script-src 'unsafe-inline'");
    expect(meta).not.toContain("esm.sh");
    expect(meta).not.toContain("tile.openstreetmap.org");
    expect(meta).toContain("connect-src 'none'");
  });

  it("adds CDN and map origins when enabled", () => {
    const meta = buildCspMeta(bothAllowed);
    expect(meta).toContain("https://esm.sh");
    expect(meta).toContain("https://cdn.jsdelivr.net");
    expect(meta).toContain("https://tile.openstreetmap.org");
    expect(meta).toContain("https://basemap.nationalmap.gov");
    expect(meta).toContain("https://thumb.wikimedia.org");
    expect(meta).toContain("img-src data: blob: https:");
  });
});

describe("buildThemeOverrideCss", () => {
  it("maps theme colors to design system variables", () => {
    const css = buildThemeOverrideCss(lightTheme);
    expect(css).toContain("--color-background-primary: #ffffff;");
    expect(css).toContain("--color-background-secondary: #f7f6f3;");
    expect(css).toContain("--color-background-tertiary: #efeee9;");
    expect(css).toContain("--color-text-primary: #1a1a1a;");
    expect(css).toContain("--color-text-secondary: #73726c;");
    expect(css).toContain("--color-border-primary: #e1e0da;");
    expect(css).toContain("color-scheme: light;");
  });

  it("detects a dark surface", () => {
    expect(buildThemeOverrideCss(darkTheme)).toContain("color-scheme: dark;");
  });

  it("maps theme colors to the legacy genui variables for app fences", () => {
    const css = buildThemeOverrideCss(lightTheme);
    expect(css).toContain("--background: #ffffff;");
    expect(css).toContain("--card: #f7f6f3;");
    expect(css).toContain("--muted: #efeee9;");
    expect(css).toContain("--border: #e1e0da;");
    expect(css).toContain("--foreground: #1a1a1a;");
    expect(css).toContain("--muted-foreground: #73726c;");
    expect(css).toContain("--subtle-foreground: #73726c;");
    expect(css).toContain("--primary: #185fa5;");
    expect(css).toContain("--primary-foreground: #ffffff;");
    expect(css).toContain("--accent: #185fa5;");
    expect(css).toContain("--success: #3b6d11;");
    expect(css).toContain("--warning: #854f0b;");
    expect(css).toContain("--destructive: #a32d2d;");
  });
});

describe("buildPreviewSrcdoc", () => {
  it("mounts the design system, Idiomorph and the channel listener", () => {
    const html = buildPreviewSrcdoc(darkTheme, "channel-1");
    expect(html).toContain("--color-background-primary");
    expect(html).toContain("Idiomorph");
    expect(html).toContain('"channel-1"');
    expect(html).toContain("preview-update");
    expect(html).toContain("morphStyle");
  });

  it("locks the streaming preview to an offline CSP", () => {
    const html = buildPreviewSrcdoc(lightTheme, "channel-1");
    expect(html).toContain('<meta http-equiv="Content-Security-Policy"');
    expect(html).toContain("default-src 'none'");
    expect(html).toContain("connect-src 'none'");
    expect(html).toContain("img-src data: blob:");
    expect(html).not.toContain("https://esm.sh");
    expect(html).not.toContain("https://tile.openstreetmap.org");
  });

  it("caches the streamed head and body before touching the DOM", () => {
    const html = buildPreviewSrcdoc(lightTheme, "channel-1");
    expect(html).toContain("lastHeadHtml");
    expect(html).toContain("lastBodyHtml");
    expect(html).toContain("morph-enter");
  });

  it("accepts precomputed theme CSS", () => {
    const html = buildPreviewSrcdoc(buildThemeOverrideCss(lightTheme), "channel-1");
    expect(html).toContain("--color-background-primary: #ffffff;");
  });

  it("measures content height rather than the iframe viewport", () => {
    const html = buildPreviewSrcdoc(lightTheme, "channel-1");
    expect(html).toContain("body.scrollHeight");
    expect(html).toContain("body.offsetHeight");
    expect(html).toContain("document.documentElement.scrollHeight");
    expect(html).not.toContain("documentElement.getBoundingClientRect().height");
    expect(html).toContain("new MutationObserver");
    expect(html).toContain("requestAnimationFrame");
    expect(html).toContain("document.fonts.ready");
  });

  it("resets the base document box so tall content can grow the frame", () => {
    const html = buildPreviewSrcdoc(lightTheme, "channel-1");
    expect(html).toContain("html, body {");
    expect(html).toContain("height: auto;");
    expect(html).toContain("overflow-x: hidden;");
    expect(html).toContain("padding: 12px;");
  });
});

describe("buildFinalSrcdoc", () => {
  it("injects the CSP, bridge and user fragment", () => {
    const html = buildFinalSrcdoc("<p>Hello</p>", {
      theme: lightTheme,
      channelId: "channel-2",
      ...bothAllowed,
    });
    expect(html).toContain('<meta http-equiv="Content-Security-Policy"');
    expect(html).toContain("<p>Hello</p>");
    expect(html).toContain("window.openUI");
    expect(html).toContain("window.Websandbox");
    expect(html).toContain("unhandledrejection");
    expect(html).toContain('"channel-2"');
  });

  it("omits the import map and trip animator when CDN libraries are off", () => {
    const html = buildFinalSrcdoc("<p>x</p>", {
      theme: lightTheme,
      channelId: "c",
      ...bothDenied,
    });
    expect(html).not.toContain('type="importmap"');
    expect(html).not.toContain("createTripAnimator");
  });

  it("signals final-ready so the host can cross-swap iframes without a flash", () => {
    const html = buildFinalSrcdoc("<p>x</p>", {
      theme: lightTheme,
      channelId: "channel-2",
      ...bothAllowed,
    });
    expect(html).toContain('"final-ready"');
  });

  it("accepts precomputed theme CSS", () => {
    const html = buildFinalSrcdoc("<p>x</p>", {
      themeCss: buildThemeOverrideCss(darkTheme),
      channelId: "channel-2",
      ...bothAllowed,
    });
    expect(html).toContain("color-scheme: dark;");
  });

  it("injects into a full document head instead of nesting html in body", () => {
    const code =
      "<!doctype html><html><head><title>Doc</title></head><body><p>Hi</p></body></html>";
    const html = buildFinalSrcdoc(code, {
      theme: lightTheme,
      channelId: "channel-3",
      ...bothAllowed,
    });
    expect(html.match(/<html[\s>]/gi) ?? []).toHaveLength(1);
    expect(html.match(/<head[\s>]/gi) ?? []).toHaveLength(1);
    expect(html).not.toContain("<body>\n<!doctype");
    expect(html.indexOf('<meta http-equiv="Content-Security-Policy"')).toBeLessThan(
      html.indexOf("</head>"),
    );
    expect(html).toContain("<title>Doc</title>");
  });

  it("adds a head to a document that only opens with html", () => {
    const html = buildFinalSrcdoc("<html><body><p>Hi</p></body></html>", {
      theme: lightTheme,
      channelId: "channel-4",
      ...bothAllowed,
    });
    expect(html).toMatch(/<html>\s*<head>/);
    expect(html.match(/<html[\s>]/gi) ?? []).toHaveLength(1);
    expect(html).toContain("window.Websandbox");
  });

  it("measures content height rather than the iframe viewport", () => {
    const html = buildFinalSrcdoc("<p>x</p>", {
      theme: lightTheme,
      channelId: "channel-2",
      ...bothDenied,
    });
    expect(html).toContain("body.scrollHeight");
    expect(html).toContain("body.offsetHeight");
    expect(html).toContain("document.documentElement.scrollHeight");
    expect(html).not.toContain("documentElement.getBoundingClientRect().height");
    expect(html).toContain("new MutationObserver");
    expect(html).toContain("requestAnimationFrame");
    expect(html).toContain("document.fonts.ready");
  });

  it("resets the base document box so tall content can grow the frame", () => {
    const html = buildFinalSrcdoc("<p>x</p>", {
      theme: lightTheme,
      channelId: "channel-2",
      ...bothDenied,
    });
    expect(html).toContain("html, body {");
    expect(html).toContain("height: auto;");
    expect(html).toContain("overflow-x: hidden;");
    expect(html).toContain("padding: 12px;");
  });
});

describe("buildStandaloneExportHtml", () => {
  it("contains the user fragment and no host bridge", () => {
    const html = buildStandaloneExportHtml("<button>Hi</button>", {
      theme: lightTheme,
      ...bothAllowed,
    });
    expect(html).toContain("<button>Hi</button>");
    expect(html).toContain("This exported page has no agent");
    expect(html).toContain("window.Websandbox");
    expect(html).toContain("connection:");
    expect(html).not.toContain("window.parent.postMessage");
  });

  it("injects into a full document head instead of nesting html in body", () => {
    const code = "<html><head><title>Doc</title></head><body><p>Hi</p></body></html>";
    const html = buildStandaloneExportHtml(code, { theme: lightTheme, ...bothAllowed });
    expect(html.match(/<html[\s>]/gi) ?? []).toHaveLength(1);
    expect(html.match(/<head[\s>]/gi) ?? []).toHaveLength(1);
    expect(html).not.toContain("<body>\n<html");
  });
});
