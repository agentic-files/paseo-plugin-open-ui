import { describe, expect, it } from "vitest";
import { segmentMessage, splitTimelineMessage } from "./segment";

const fence = "```";

describe("segmentMessage", () => {
  it("returns plain text unchanged", () => {
    const text = "A normal answer with `inline code`.";
    expect(segmentMessage(text)).toEqual([{ kind: "text", text }]);
  });

  it("splits text around a complete three-backtick block", () => {
    const text = ["Before.", `${fence}open-ui`, "<p>Hello</p>", fence, "After."].join("\n");
    expect(segmentMessage(text)).toEqual([
      { kind: "text", text: "Before." },
      { kind: "fence", code: "<p>Hello</p>", complete: true, fenceIndex: 0 },
      { kind: "text", text: "After." },
    ]);
  });

  it("keeps a three-backtick line inside a four-backtick block", () => {
    const text = ["````open-ui", `${fence}js`, "const a = 1;", fence, "````"].join("\n");
    expect(segmentMessage(text)).toEqual([
      { kind: "fence", code: `${fence}js\nconst a = 1;\n${fence}`, complete: true, fenceIndex: 0 },
    ]);
  });

  it("reports an unclosed fence while streaming", () => {
    const text = ["Here it is.", `${fence}open-ui`, "<div>partial"].join("\n");
    expect(segmentMessage(text)).toEqual([
      { kind: "text", text: "Here it is." },
      { kind: "fence", code: "<div>partial", complete: false, fenceIndex: 0 },
    ]);
  });

  it("handles several fences with text between them", () => {
    const text = [
      "Intro",
      `${fence}open-ui`,
      "<p>One</p>",
      fence,
      "Middle",
      `${fence}open-ui`,
      "<p>Two</p>",
      fence,
      "End",
    ].join("\n");
    expect(segmentMessage(text)).toEqual([
      { kind: "text", text: "Intro" },
      { kind: "fence", code: "<p>One</p>", complete: true, fenceIndex: 0 },
      { kind: "text", text: "Middle" },
      { kind: "fence", code: "<p>Two</p>", complete: true, fenceIndex: 1 },
      { kind: "text", text: "End" },
    ]);
  });

  it("ignores fences in other languages", () => {
    const text = ["Look:", `${fence}html`, "<p>x</p>", fence].join("\n");
    expect(segmentMessage(text)).toEqual([{ kind: "text", text }]);
  });

  it("accepts an indented opening fence and a longer closing fence", () => {
    const text = ["  ```open-ui", "<p>x</p>", "````", "tail"].join("\n");
    expect(segmentMessage(text)).toEqual([
      { kind: "fence", code: "<p>x</p>", complete: true, fenceIndex: 0 },
      { kind: "text", text: "tail" },
    ]);
  });

  it("does not open a fence indented by four spaces", () => {
    const text = ["    ```open-ui", "code", "    ```"].join("\n");
    expect(segmentMessage(text)).toEqual([{ kind: "text", text }]);
  });

  it("keeps an empty complete block", () => {
    const text = [`${fence}open-ui`, fence].join("\n");
    expect(segmentMessage(text)).toEqual([
      { kind: "fence", code: "", complete: true, fenceIndex: 0 },
    ]);
  });

  it("accepts legacy app fences from the genui plugin", () => {
    const text = ["Before.", `${fence}app`, "<p>Legacy</p>", fence, "After."].join("\n");
    expect(segmentMessage(text)).toEqual([
      { kind: "text", text: "Before." },
      { kind: "fence", code: "<p>Legacy</p>", complete: true, fenceIndex: 0 },
      { kind: "text", text: "After." },
    ]);
  });

  it("accepts legacy app fences case-insensitively and while streaming", () => {
    const text = [`${fence}APP`, "<div>partial"].join("\n");
    expect(segmentMessage(text)).toEqual([
      { kind: "fence", code: "<div>partial", complete: false, fenceIndex: 0 },
    ]);
  });

  it("maps a legacy app fence to an open-ui block in the timeline", () => {
    const text = [`${fence}app`, "<p>Legacy</p>", fence].join("\n");
    expect(splitTimelineMessage(text, "complete", "m1")?.items).toEqual([
      {
        type: "plugin",
        kind: "open-ui-block",
        version: 1,
        data: { code: "<p>Legacy</p>", complete: true, fenceIndex: 0, messageId: "m1" },
      },
    ]);
  });

  it("tolerates trailing spaces on the closing fence", () => {
    const text = [`${fence}open-ui`, "x", `${fence}   `].join("\n");
    expect(segmentMessage(text)).toEqual([
      { kind: "fence", code: "x", complete: true, fenceIndex: 0 },
    ]);
  });

  it("normalizes CRLF before splitting", () => {
    const text = ["Before.", `${fence}open-ui`, "<p>Hello</p>", fence, "After."].join("\r\n");
    expect(segmentMessage(text)).toEqual([
      { kind: "text", text: "Before." },
      { kind: "fence", code: "<p>Hello</p>", complete: true, fenceIndex: 0 },
      { kind: "text", text: "After." },
    ]);
  });

  it("keeps an open-ui example inside a markdown block as prose", () => {
    const text = [
      "Example:",
      `${fence}markdown`,
      "Here is how to answer:",
      `${fence}open-ui`,
      "<p>example</p>",
      fence,
      "Done.",
    ].join("\n");
    expect(segmentMessage(text)).toEqual([{ kind: "text", text }]);
  });

  it("keeps an outer text block and finds a real fence after it", () => {
    const text = [
      `${fence}text`,
      `${fence}open-ui`,
      `${fence}`,
      "Real:",
      `${fence}open-ui`,
      "<p>real</p>",
      fence,
    ].join("\n");
    expect(segmentMessage(text)).toEqual([
      { kind: "text", text: `${fence}text\n${fence}open-ui\n${fence}\nReal:` },
      { kind: "fence", code: "<p>real</p>", complete: true, fenceIndex: 0 },
    ]);
  });

  it("treats an unclosed outer fence as prose", () => {
    const text = [`${fence}html`, `${fence}open-ui`, "<p>not a widget</p>"].join("\n");
    expect(segmentMessage(text)).toEqual([{ kind: "text", text }]);
  });
});

describe("splitTimelineMessage", () => {
  it("returns undefined when the message has no open-ui fence", () => {
    expect(splitTimelineMessage("Just prose.", "complete", "m1")).toBeUndefined();
  });

  it("maps text and fences to timeline items", () => {
    const text = ["Intro", `${fence}open-ui`, "<p>One</p>", fence, "End"].join("\n");
    expect(splitTimelineMessage(text, "streaming", "m1")).toEqual({
      items: [
        {
          type: "plugin",
          kind: "open-ui-text",
          version: 1,
          data: { text: "Intro", phase: "streaming" },
        },
        {
          type: "plugin",
          kind: "open-ui-block",
          version: 1,
          data: { code: "<p>One</p>", complete: true, fenceIndex: 0, messageId: "m1" },
        },
        {
          type: "plugin",
          kind: "open-ui-text",
          version: 1,
          data: { text: "End", phase: "streaming" },
        },
      ],
    });
  });
});
