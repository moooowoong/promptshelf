import { describe, expect, it } from "vitest";
import { parseEntrySlug } from "@promptshelf/core";

describe("@promptshelf/core", () => {
  it("accepts valid lowercase hyphenated slugs and rejects traversal, uppercase, or out-of-range slugs", () => {
    expect(parseEntrySlug("natural-skin-retouch").ok).toBe(true);
    expect(parseEntrySlug("true").ok).toBe(true);
    expect(parseEntrySlug("ab").ok).toBe(false);
    expect(parseEntrySlug("Bad_Slug").ok).toBe(false);
    expect(parseEntrySlug("../secret").ok).toBe(false);
  });
});
