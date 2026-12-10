import { describe, expect, it } from "vitest";
import { parseCatalogEntry, renderPrompt } from "@promptshelf/core";

describe("@promptshelf/core", () => {
  it("renders single-pass variables regardless of declaration order, handles 'constructor' safely, and appends preservation locks", () => {
    // Declare `mood` BEFORE `lighting` so naive sequential replaceAll would overwrite {{lighting}} injected via mood!
    const parsed = parseCatalogEntry({
      kind: "portrait-retouch",
      slug: "glow-retouch",
      title: "Glow Retouch",
      summary: "Retouch with controlled lighting",
      targetModels: ["gemini-3-pro-image"],
      template: "Mood: {{mood}} | Light: {{lighting}} | ConstructorKey: {{constructor}}.",
      preservationLocks: [
        "Keep exact eye, nose, and jawline proportions",
        "Keep natural skin pores without plastic smoothing",
      ],
      variables: [
        {
          key: "mood",
          label: "Mood",
          defaultValue: "editorial clean",
        },
        {
          key: "lighting",
          label: "Lighting",
          allowedValues: ["soft daylight", "studio key light"],
        },
        {
          key: "constructor",
          label: "Constructor Edge Case",
          defaultValue: "safe-default",
        },
      ],
      tags: ["portrait"],
      attribution: {
        authorHandle: "@studio",
        sourcePlatform: "community",
        spdxLicense: "MIT",
        licenseNote: "MIT",
      },
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok || parsed.value.kind !== "portrait-retouch") {
      throw new Error("Expected valid portrait-retouch entry");
    }

    expect(renderPrompt({ entry: parsed.value, values: {} }).ok).toBe(false);
    expect(
      renderPrompt({
        entry: parsed.value,
        values: { lighting: "neon cyberpunk" },
      }).ok,
    ).toBe(false);
    expect(
      renderPrompt({
        entry: parsed.value,
        values: { lighting: "soft daylight", extra: "bad" },
      }).ok,
    ).toBe(false);

    // Inject {{lighting}} inside `mood` (declared first): single-pass MUST keep {{lighting}} literal in mood!
    const rendered = renderPrompt({
      entry: parsed.value,
      values: {
        mood: "keep {{lighting}} literal",
        lighting: "soft daylight",
      },
    });
    expect(rendered.ok).toBe(true);
    if (!rendered.ok) {
      throw new Error("Expected render success");
    }
    expect(rendered.value).toContain(
      "Mood: keep {{lighting}} literal | Light: soft daylight | ConstructorKey: safe-default.",
    );
    expect(rendered.value).toContain("[Preservation Locks]");
    expect(rendered.value).toContain("- Keep exact eye, nose, and jawline proportions");
    expect(rendered.value).toContain("- Keep natural skin pores without plastic smoothing");
  });
});
