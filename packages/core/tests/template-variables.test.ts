import { describe, expect, it } from "vitest";
import { parseCatalogEntry } from "@promptshelf/core";

describe("@promptshelf/core", () => {
  it("enforces two-way variable matching, blocks duplicate or invalid keys, and validates defaultValue against allowedValues", () => {
    const validBase = {
      kind: "general-prompt",
      slug: "editorial-copy",
      title: "Editorial Copy",
      summary: "Drafts caption",
      targetModels: ["claude-opus-4-6"],
      template: "Write in {{tone}}.",
      variables: [
        {
          key: "tone",
          label: "Tone",
          defaultValue: "calm",
          allowedValues: ["calm", "warm"],
        },
      ],
      tags: [],
      attribution: {
        authorHandle: "@writer",
        sourcePlatform: "community",
        spdxLicense: "CC0-1.0",
        licenseNote: "Public domain dedication",
      },
    } as const;

    // Undeclared placeholder in template
    expect(
      parseCatalogEntry({
        ...validBase,
        template: "Write in {{tone}} with {{missing_var}}.",
      }).ok,
    ).toBe(false);

    // Unused declared variable
    expect(
      parseCatalogEntry({
        ...validBase,
        variables: [
          ...validBase.variables,
          { key: "unused_var", label: "Unused", defaultValue: "x" },
        ],
      }).ok,
    ).toBe(false);

    // Duplicate variable key
    expect(
      parseCatalogEntry({
        ...validBase,
        variables: [
          { key: "tone", label: "Tone 1" },
          { key: "tone", label: "Tone 2" },
        ],
      }).ok,
    ).toBe(false);

    // Invalid variable key syntax
    expect(
      parseCatalogEntry({
        ...validBase,
        template: "Write in {{1bad}}.",
        variables: [{ key: "1bad", label: "Invalid Key" }],
      }).ok,
    ).toBe(false);

    // defaultValue outside allowedValues
    expect(
      parseCatalogEntry({
        ...validBase,
        variables: [
          {
            key: "tone",
            label: "Tone",
            defaultValue: "aggressive",
            allowedValues: ["calm", "warm"],
          },
        ],
      }).ok,
    ).toBe(false);
  });
});
