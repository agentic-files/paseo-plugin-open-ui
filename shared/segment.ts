import type { PluginTimelineItem } from "@getpaseo/plugin";
import { OPEN_UI_BLOCK_KIND, OPEN_UI_TEXT_KIND } from "./rpc";

export type MessageSegment =
  | { readonly kind: "text"; readonly text: string }
  | {
      readonly kind: "fence";
      readonly code: string;
      readonly complete: boolean;
      readonly fenceIndex: number;
    };

const FENCE_OPEN = /^ {0,3}(`{3,})(.*)$/;
const OPEN_UI_INFO = /^(?:open-ui|app)\s*$/i;

function closingFor(markerLength: number): RegExp {
  return new RegExp(`^ {0,3}\`{${markerLength},}\\s*$`);
}

/**
 * Splits a message into markdown text and open-ui code blocks, tolerating an
 * unclosed fence while streaming. CRLF is normalized, and an ```open-ui example
 * nested inside another fenced block stays prose. Legacy ```app blocks from the
 * earlier genui plugin are treated as open-ui, since historical chats still
 * contain them.
 */
export function segmentMessage(text: string): MessageSegment[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const segments: MessageSegment[] = [];
  const prose: string[] = [];
  let fenceIndex = 0;
  let index = 0;
  let sawFence = false;

  const flushProse = () => {
    const joined = prose.join("\n").trim();
    if (joined !== "") segments.push({ kind: "text", text: joined });
    prose.length = 0;
  };

  while (index < lines.length) {
    const line = lines[index] ?? "";
    const open = FENCE_OPEN.exec(line);
    if (open === null) {
      prose.push(line);
      index += 1;
      continue;
    }

    const marker = open[1] ?? "```";
    const info = (open[2] ?? "").trim();
    const closing = closingFor(marker.length);
    let close = index + 1;
    while (close < lines.length && !closing.test(lines[close] ?? "")) close += 1;

    if (!OPEN_UI_INFO.test(info)) {
      for (let cursor = index; cursor <= Math.min(close, lines.length - 1); cursor += 1) {
        prose.push(lines[cursor] ?? "");
      }
      index = close + 1;
      continue;
    }

    flushProse();
    sawFence = true;
    segments.push({
      kind: "fence",
      code: lines.slice(index + 1, close).join("\n"),
      complete: close < lines.length,
      fenceIndex: fenceIndex++,
    });
    index = close + 1;
  }

  flushProse();
  if (!sawFence) return [{ kind: "text", text: lines.join("\n") }];
  return segments;
}

/** Maps segments to Paseo timeline items, or undefined when the message has no open-ui block. */
export function splitTimelineMessage(
  text: string,
  phase: "streaming" | "complete",
  messageId = "",
): { items: PluginTimelineItem[] } | undefined {
  const segments = segmentMessage(text);
  if (!segments.some((segment) => segment.kind === "fence")) return undefined;

  const items: PluginTimelineItem[] = [];
  for (const segment of segments) {
    if (segment.kind === "fence") {
      items.push({
        type: "plugin",
        kind: OPEN_UI_BLOCK_KIND,
        version: 1,
        data: {
          code: segment.code,
          complete: segment.complete,
          fenceIndex: segment.fenceIndex,
          messageId,
        },
      });
    } else {
      items.push({
        type: "plugin",
        kind: OPEN_UI_TEXT_KIND,
        version: 1,
        data: { text: segment.text, phase },
      });
    }
  }
  return { items };
}
