import { describe, expect, it } from "vitest";
import { extractCompleteStyles, processPartialHtml } from "./partial-html";

describe("extractCompleteStyles", () => {
  it("returns every complete style block", () => {
    const html = "<style>a{color:red}</style><p>x</p><style>b{color:blue}</style><style>c{";
    expect(extractCompleteStyles(html)).toBe("<style>a{color:red}</style><style>b{color:blue}</style>");
  });

  it("returns an empty string when there is no complete style block", () => {
    expect(extractCompleteStyles("<style>a{")).toBe("");
  });
});

describe("processPartialHtml", () => {
  it("removes style, script and head blocks and keeps body content", () => {
    const html = [
      "<html><head><title>x</title><style>p{}</style></head>",
      "<body><p>Hello</p><script>alert(1)</script></body></html>",
    ].join("");
    expect(processPartialHtml(html)).toBe("<p>Hello</p>");
  });

  it("drops an incomplete script block at the end", () => {
    const html = "<p>Hello</p><script>const a = ";
    expect(processPartialHtml(html)).toBe("<p>Hello</p>");
  });

  it("drops an incomplete style block at the end", () => {
    const html = "<p>Hello</p><style>.a{color:";
    expect(processPartialHtml(html)).toBe("<p>Hello</p>");
  });

  it("truncates an incomplete tag", () => {
    expect(processPartialHtml("<div><p>hi</p><sp")).toBe("<div><p>hi</p>");
  });

  it("truncates an incomplete entity", () => {
    expect(processPartialHtml("<p>a &am")).toBe("<p>a ");
  });

  it("keeps a fragment without a body wrapper", () => {
    expect(processPartialHtml("<section>ok</section>")).toBe("<section>ok</section>");
  });

  it("ignores content after the closing body tag", () => {
    expect(processPartialHtml("<body><p>a</p></body><p>b</p>")).toBe("<p>a</p>");
  });
});
