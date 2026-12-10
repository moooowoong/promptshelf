import { describe, expect, it } from "vitest";
import { describeCoreDependency, judgePackContents } from "../scripts/check-pack.ts";

const GOOD_FILES = [
  "package.json",
  "LICENSE",
  "README.md",
  "dist/index.js",
  "dist/index.d.ts",
  "dist/index.js.map",
  "dist/internal/guards.js",
] as const;

const GOOD_PACKAGE_JSON = {
  name: "@promptshelf/core",
  version: "0.1.0",
  exports: {
    ".": {
      types: "./dist/index.d.ts",
      default: "./dist/index.js",
    },
  },
} as const;

describe("judgePackContents", () => {
  it("accepts package.json, dist files, README, and LICENSE only", () => {
    expect(judgePackContents({ files: GOOD_FILES, packageJson: GOOD_PACKAGE_JSON })).toEqual({
      ok: true,
    });
  });

  it("rejects src, tests, tsconfig, and tsbuildinfo files and lists them", () => {
    const result = judgePackContents({
      files: [
        ...GOOD_FILES,
        "src/index.ts",
        "tests/core.test.ts",
        "tsconfig.json",
        "tsconfig.tsbuildinfo",
      ],
      packageJson: GOOD_PACKAGE_JSON,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const text = result.reasons.join("\n");
      for (const unexpected of [
        "src/index.ts",
        "tests/core.test.ts",
        "tsconfig.json",
        "tsconfig.tsbuildinfo",
      ]) {
        expect(text).toContain(unexpected);
      }
      expect(text).not.toContain("dist/index.js");
    }
  });

  it("rejects a pack that lacks a file referenced by exports", () => {
    const result = judgePackContents({
      files: ["package.json", "dist/index.js"],
      packageJson: GOOD_PACKAGE_JSON,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reasons.join("\n")).toContain("dist/index.d.ts");
      expect(result.reasons.join("\n")).not.toContain("dist/index.js");
    }
  });

  it("rejects a pack whose package.json has no exports targets", () => {
    const result = judgePackContents({
      files: ["package.json", "dist/index.js"],
      packageJson: { name: "@promptshelf/core", version: "0.1.0" },
    });
    expect(result.ok).toBe(false);
  });

  it("rejects leftover workspace: specifiers in package.json", () => {
    const result = judgePackContents({
      files: GOOD_FILES,
      packageJson: {
        ...GOOD_PACKAGE_JSON,
        dependencies: { "@promptshelf/core": "workspace:*" },
      },
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const text = result.reasons.join("\n");
      expect(text).toContain("workspace:");
      expect(text).toContain("@promptshelf/core");
    }
  });
});

describe("describeCoreDependency", () => {
  it("returns the version string the pack lists for @promptshelf/core", () => {
    expect(describeCoreDependency({ dependencies: { "@promptshelf/core": "0.1.0" } })).toBe(
      "0.1.0",
    );
  });

  it("returns undefined when the pack does not depend on @promptshelf/core", () => {
    expect(describeCoreDependency({ name: "@promptshelf/core" })).toBeUndefined();
  });
});
