import type { PluginTheme } from "@getpaseo/plugin";
import {
  openExternalUrl,
  usePaseo,
  useRpc,
  useSettings,
  type PluginTimelineItemProps,
} from "@getpaseo/plugin/client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { extractCompleteStyles, processPartialHtml } from "../shared/partial-html";
import { loadWorkspaceFileRpc, type OpenUiBlockData } from "../shared/rpc";
import { OPEN_UI_DEFAULT_SETTINGS, openUiSettings } from "../shared/settings";
import {
  buildFinalSrcdoc,
  buildPreviewSrcdoc,
  buildStandaloneExportHtml,
  clampHeight,
  OPEN_UI_MESSAGE_SOURCE,
} from "./sandbox";

const INITIAL_HEIGHT = 160;
const PREVIEW_THROTTLE_MS = 250;

interface IframeContainer {
  innerHTML: string;
  appendChild(child: HTMLIFrameElement): void;
}

function createChannelId(): string {
  return `open-ui-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function errorMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function downloadHtml(html: string): void {
  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "open-ui.html";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function ActionBar({
  theme,
  showSource,
  onToggleSource,
  onExport,
}: {
  theme: PluginTheme;
  showSource: boolean;
  onToggleSource(): void;
  onExport(): void;
}) {
  const label = { color: theme.colors.foregroundMuted, fontSize: 11 };
  return (
    <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 14 }}>
      <Pressable onPress={onToggleSource} accessibilityRole="button">
        <Text style={label}>{showSource ? "Hide source" : "Source"}</Text>
      </Pressable>
      <Pressable onPress={onExport} accessibilityRole="button">
        <Text style={label}>Export HTML</Text>
      </Pressable>
    </View>
  );
}

export function OpenUiBlockRenderer({
  agentId,
  item,
  theme,
  layout,
}: PluginTimelineItemProps<OpenUiBlockData>) {
  const supported = layout.platform === "web";
  const paseo = usePaseo();
  const loadFile = useRpc(loadWorkspaceFileRpc);
  const settings = useSettings(openUiSettings);
  const values = settings.status === "ready" ? settings.values : OPEN_UI_DEFAULT_SETTINGS;

  const { code, complete } = item.data;
  const [channelId] = useState(createChannelId);
  const [height, setHeight] = useState(INITIAL_HEIGHT);
  const [frameReady, setFrameReady] = useState(false);
  const [hasPreview, setHasPreview] = useState(false);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [showSource, setShowSource] = useState(false);

  const containerRef = useRef<View | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const lastPreviewAt = useRef(0);
  const pushPreviewRef = useRef<() => void>(() => {});
  const previewTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const finalCode = complete ? code : "";

  useEffect(() => {
    if (!supported) return;
    setRuntimeError(null);
    const container = containerRef.current as unknown as IframeContainer | null;
    if (container === null) return;

    const iframe = document.createElement("iframe");
    iframe.title = "Open UI";
    iframe.setAttribute("sandbox", complete ? "allow-scripts allow-downloads" : "allow-scripts");
    iframe.setAttribute("referrerpolicy", "no-referrer");
    iframe.style.width = "100%";
    iframe.style.height = `${height}px`;
    iframe.style.border = "0";
    iframe.style.display = "block";
    iframe.style.background = "transparent";
    iframe.srcdoc = complete
      ? buildFinalSrcdoc(finalCode, {
          theme,
          channelId,
          allowCdnLibraries: values.allowCdnLibraries,
          allowMapTilesAndPhotos: values.allowMapTilesAndPhotos,
        })
      : buildPreviewSrcdoc(theme, channelId);

    container.innerHTML = "";
    container.appendChild(iframe);
    iframeRef.current = iframe;
    setFrameReady(true);

    return () => {
      iframeRef.current = null;
      setFrameReady(false);
      iframe.remove();
    };
    // Streaming code changes are pushed into the preview, never recreated here.
  }, [
    supported,
    complete,
    finalCode,
    theme,
    channelId,
    values.allowCdnLibraries,
    values.allowMapTilesAndPhotos,
  ]);

  useEffect(() => {
    if (!supported || !frameReady || complete) return;
    const send = () => {
      const iframe = iframeRef.current;
      if (iframe?.contentWindow == null) return;
      const headHtml = extractCompleteStyles(code);
      const bodyHtml = processPartialHtml(code);
      iframe.contentWindow.postMessage(
        {
          source: OPEN_UI_MESSAGE_SOURCE,
          channelId,
          type: "preview-update",
          headHtml,
          bodyHtml,
        },
        "*",
      );
      lastPreviewAt.current = Date.now();
      if (bodyHtml.trim() !== "") setHasPreview(true);
    };
    pushPreviewRef.current = send;

    const elapsed = Date.now() - lastPreviewAt.current;
    if (elapsed >= PREVIEW_THROTTLE_MS) {
      send();
      return;
    }
    if (previewTimer.current !== null) return;
    previewTimer.current = setTimeout(() => {
      previewTimer.current = null;
      pushPreviewRef.current();
    }, PREVIEW_THROTTLE_MS - elapsed);
  }, [code, complete, frameReady, channelId, supported]);

  useEffect(
    () => () => {
      if (previewTimer.current !== null) clearTimeout(previewTimer.current);
      previewTimer.current = null;
    },
    [],
  );

  useEffect(() => {
    if (!supported) return;
    const onMessage = (event: MessageEvent) => {
      const iframe = iframeRef.current;
      if (iframe === null || event.source !== iframe.contentWindow) return;
      const data = event.data as Record<string, unknown> | null;
      if (data === null || typeof data !== "object") return;
      if (data.source !== OPEN_UI_MESSAGE_SOURCE || data.channelId !== channelId) return;

      const reply = (ok: boolean, payload: Record<string, unknown> = {}) => {
        if (typeof data.requestId !== "string") return;
        iframe.contentWindow?.postMessage(
          {
            source: OPEN_UI_MESSAGE_SOURCE,
            channelId,
            type: "response",
            requestId: data.requestId,
            ok,
            ...payload,
          },
          "*",
        );
      };

      switch (data.type) {
        case "resize": {
          const next = clampHeight(data.height);
          if (next === null) return;
          setHeight(next);
          iframe.style.height = `${next}px`;
          return;
        }
        case "send-prompt": {
          if (typeof data.text !== "string" || data.text.trim() === "") {
            reply(false, { error: "A prompt is required." });
            return;
          }
          void paseo.agents.ref(agentId).send(data.text).then(
            () => reply(true),
            (cause: unknown) => reply(false, { error: errorMessage(cause) }),
          );
          return;
        }
        case "open-link": {
          if (typeof data.url !== "string" || !isHttpUrl(data.url)) {
            reply(false, { error: "Only http and https links can be opened." });
            return;
          }
          void openExternalUrl(data.url).then(
            () => reply(true),
            (cause: unknown) => reply(false, { error: errorMessage(cause) }),
          );
          return;
        }
        case "load-file": {
          if (typeof data.path !== "string" || data.path.trim() === "") {
            reply(false, { error: "A file path is required." });
            return;
          }
          void loadFile({ agentId, path: data.path }).then(
            (file) => reply(true, { data: file }),
            (cause: unknown) => reply(false, { error: errorMessage(cause) }),
          );
          return;
        }
        case "runtime-error": {
          if (typeof data.message === "string") setRuntimeError(data.message.slice(0, 500));
          return;
        }
        case "preview-ready": {
          pushPreviewRef.current();
          return;
        }
        default:
          return;
      }
    };

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [agentId, channelId, loadFile, paseo, supported]);

  const askToFix = useCallback(async () => {
    if (runtimeError === null) return;
    const text = `The Open UI block failed at runtime with this error:\n\n${runtimeError}\n\nPlease fix it and send a corrected open-ui block.`;
    await paseo.agents.ref(agentId).send(text);
    setRuntimeError(null);
  }, [agentId, paseo, runtimeError]);

  const exportHtml = useCallback(() => {
    downloadHtml(
      buildStandaloneExportHtml(code, {
        theme,
        allowCdnLibraries: values.allowCdnLibraries,
        allowMapTilesAndPhotos: values.allowMapTilesAndPhotos,
      }),
    );
  }, [code, theme, values.allowCdnLibraries, values.allowMapTilesAndPhotos]);

  const border = useMemo(
    () => ({ borderColor: theme.colors.border, borderWidth: StyleSheet.hairlineWidth }),
    [theme.colors.border],
  );

  if (!supported) {
    return (
      <View style={{ padding: 12, borderRadius: 10, backgroundColor: theme.colors.surface1 }}>
        <Text style={{ color: theme.colors.foregroundMuted, fontSize: 12.5 }}>
          Interactive Open UI runs in the web and desktop apps.
        </Text>
      </View>
    );
  }

  return (
    <View style={{ gap: 6, marginVertical: 4 }}>
      {complete ? (
        <ActionBar
          theme={theme}
          showSource={showSource}
          onToggleSource={() => setShowSource((open) => !open)}
          onExport={exportHtml}
        />
      ) : null}
      <View
        style={{
          borderRadius: 10,
          overflow: "hidden",
          backgroundColor: theme.colors.surface0,
          ...border,
        }}
      >
        <View ref={containerRef} style={{ width: "100%", minHeight: INITIAL_HEIGHT }} />
        {!complete && !hasPreview ? (
          <Text
            style={{
              position: "absolute",
              top: 12,
              left: 12,
              color: theme.colors.foregroundMuted,
              fontSize: 12.5,
            }}
          >
            Building UI…
          </Text>
        ) : null}
      </View>
      {showSource ? (
        <View
          style={{
            padding: 10,
            borderRadius: 8,
            backgroundColor: theme.colors.surface1,
            ...border,
          }}
        >
          <Text
            selectable
            style={{ color: theme.colors.foreground, fontFamily: "monospace", fontSize: 11.5 }}
          >
            {code}
          </Text>
        </View>
      ) : null}
      {runtimeError !== null ? (
        <View
          style={{
            padding: 8,
            borderRadius: 8,
            backgroundColor: theme.colors.surface1,
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            ...border,
          }}
        >
          <Text
            numberOfLines={2}
            style={{ flex: 1, color: theme.colors.statusDanger, fontSize: 11.5 }}
          >
            {runtimeError}
          </Text>
          <Pressable onPress={() => void askToFix()} accessibilityRole="button">
            <Text style={{ color: theme.colors.accent, fontSize: 11.5 }}>Ask agent to fix</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
