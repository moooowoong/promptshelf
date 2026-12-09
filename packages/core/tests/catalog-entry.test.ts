import { describe, expect, it } from "vitest";
import { parseCatalogEntry } from "@promptshelf/core";

describe("@promptshelf/core", () => {
  it("enforces preservationLocks, spdxLicense, social sourceUrl host rules, and strict object keys", () => {
    const baseEntry = {
      kind: "portrait-retouch",
      slug: "soft-portrait",
      title: "Soft Portrait",
      summary: "Natural skin retouch",
      targetModels: ["gpt-image-2"],
      template: "Retouch portrait with {{lighting}}.",
      preservationLocks: ["Preserve facial bone structure and natural pores"],
      variables: [
        {
          key: "lighting",
          label: "Lighting",
          defaultValue: "window light",
          allowedValues: ["window light", "golden hour"],
        },
      ],
      tags: ["portrait"],
      attribution: {
        authorHandle: "@creator",
        sourcePlatform: "threads",
        sourceUrl: "https://www.threads.com/@creator/post/abc123",
        spdxLicense: "MIT",
        licenseNote: "Author shared under MIT",
      },
    } as const;

    expect(parseCatalogEntry(baseEntry).ok).toBe(true);

    // Empty preservationLocks
    expect(parseCatalogEntry({ ...baseEntry, preservationLocks: [] }).ok).toBe(false);

    // Invalid spdxLicense
    expect(
      parseCatalogEntry({
        ...baseEntry,
        attribution: { ...baseEntry.attribution, spdxLicense: "GPL-3.0" },
      }).ok,
    ).toBe(false);

    // Missing sourceUrl on social platform
    expect(
      parseCatalogEntry({
        ...baseEntry,
        attribution: {
          authorHandle: "@creator",
          sourcePlatform: "instagram",
          spdxLicense: "MIT",
          licenseNote: "MIT",
        },
      }).ok,
    ).toBe(false);

    // Control character / newline injection or backslash host trick inside URL
    expect(
      parseCatalogEntry({
        ...baseEntry,
        attribution: {
          ...baseEntry.attribution,
          sourceUrl: "https://www.threads.com/@creator/post/1\n## Injected",
        },
      }).ok,
    ).toBe(false);

    expect(
      parseCatalogEntry({
        ...baseEntry,
        attribution: {
          ...baseEntry.attribution,
          sourceUrl: "https://www.threads.com\\@evil.example/post/1",
        },
      }).ok,
    ).toBe(false);

    // Percent-encoded normalized href > 512 chars must fail upfront so parsed output stays idempotent
    expect(
      parseCatalogEntry({
        ...baseEntry,
        attribution: {
          ...baseEntry.attribution,
          sourceUrl: `https://www.threads.com/@creator/post/${"가".repeat(60)}`,
        },
      }).ok,
    ).toBe(false);

    // DEL control character in summary (invalid raw YAML character)
    expect(
      parseCatalogEntry({
        ...baseEntry,
        summary: "Bad\u007fsummary",
      }).ok,
    ).toBe(false);
  });
});
