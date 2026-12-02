import { describe, expect, it } from "vitest";
import { OPEN_UI_BLOCK_KIND, OPEN_UI_TEXT_KIND } from "./rpc";

const contributionId = /^[a-z][a-z0-9-]*$/;

describe("timeline renderer kinds", () => {
  it("match the contribution id Paseo accepts", () => {
    expect(OPEN_UI_BLOCK_KIND).toMatch(contributionId);
    expect(OPEN_UI_TEXT_KIND).toMatch(contributionId);
  });
});
