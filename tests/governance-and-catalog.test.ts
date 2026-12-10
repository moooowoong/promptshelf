import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { validateCatalogDirectory } from "../scripts/validate-catalog.ts";

const REPO_ROOT = resolve(import.meta.dirname, "..");

describe("seed catalog discovery and governance policies", () => {
  it("validates all seed JSON entries in catalog/entries without hardcoded filenames and verifies R5 unique baseSampleId + kimi runs on all 10 prompt seeds", () => {
    const entriesDir = join(REPO_ROOT, "catalog", "entries");
    const result = validateCatalogDirectory(entriesDir);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.checkedCount).toBe(11);
    }

    const promptSlugs = [
      "natural-skin-retouch",
      "editorial-cafe-lighting",
      "studio-profile-headshot",
      "night-grain-color-fix",
      "minimal-object-studio",
      "golden-hour-rooftop-relight",
      "glasses-glare-clarity",
      "rainy-cinema-window-grade",
      "monochrome-editorial-silver",
      "ceramic-espresso-editorial",
    ];
    const seenSampleIds = new Set<string>();
    for (const slug of promptSlugs) {
      const raw = JSON.parse(readFileSync(join(entriesDir, `${slug}.json`), "utf8")) as {
        referenceMedia?: { baseSampleId?: string };
        modelRuns?: readonly { modelFamily?: string; track?: string }[];
      };
      const sampleId = raw.referenceMedia?.baseSampleId;
      expect(sampleId, `${slug} missing baseSampleId`).toBeTruthy();
      if (sampleId !== undefined) {
        expect(seenSampleIds.has(sampleId), `duplicate baseSampleId ${sampleId}`).toBe(false);
        seenSampleIds.add(sampleId);
      }
      expect(
        raw.modelRuns?.some(
          (run) => run.modelFamily === "kimi" && run.track === "prompt-architect",
        ),
        `${slug} missing kimi prompt-architect run`,
      ).toBe(true);
    }
    expect(seenSampleIds.size).toBe(10);
  });

  it("isolates failure reasons for malformed JSON, filename-slug mismatch, symlinks, and forbidden image binaries", () => {
    const seedPath = join(REPO_ROOT, "catalog", "entries", "natural-skin-retouch.json");
    const seedRaw = readFileSync(seedPath, "utf8");

    // 1. Malformed JSON
    const malformedDir = mkdtempSync(join(tmpdir(), "promptshelf-malformed-"));
    try {
      writeFileSync(join(malformedDir, "broken-entry.json"), "{ invalid json", "utf8");
      const res = validateCatalogDirectory(malformedDir);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.errors[0]).toContain("broken-entry.json: invalid JSON");
      }
    } finally {
      rmSync(malformedDir, { recursive: true, force: true });
    }

    // 2. Filename-slug mismatch (also prevents two files sharing the same slug in one directory)
    const mismatchDir = mkdtempSync(join(tmpdir(), "promptshelf-mismatch-"));
    try {
      writeFileSync(join(mismatchDir, "natural-skin-retouch.json"), seedRaw, "utf8");
      writeFileSync(join(mismatchDir, "duplicate-copy.json"), seedRaw, "utf8");
      const res = validateCatalogDirectory(mismatchDir);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.errors[0]).toContain('filename stem "duplicate-copy" must match entry slug');
      }
    } finally {
      rmSync(mismatchDir, { recursive: true, force: true });
    }

    // 3. Forbidden image binary
    const imageDir = mkdtempSync(join(tmpdir(), "promptshelf-image-"));
    try {
      writeFileSync(join(imageDir, "natural-skin-retouch.json"), seedRaw, "utf8");
      writeFileSync(join(imageDir, "unconsented-selfie.jpg"), "binary-placeholder", "utf8");
      const res = validateCatalogDirectory(imageDir);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.errors[0]).toContain("unconsented-selfie.jpg: only .json catalog entries");
      }
    } finally {
      rmSync(imageDir, { recursive: true, force: true });
    }

    // 4. Forbidden symlink
    const symlinkDir = mkdtempSync(join(tmpdir(), "promptshelf-symlink-"));
    try {
      symlinkSync(seedPath, join(symlinkDir, "natural-skin-retouch.json"));
      const res = validateCatalogDirectory(symlinkDir);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.errors[0]).toContain("symbolic links are forbidden");
      }
    } finally {
      rmSync(symlinkDir, { recursive: true, force: true });
    }
  });

  it("verifies active (uncommented) governance, packageManager pinning, CODEOWNERS paths, and read-only CI permissions", () => {
    const requiredPaths = [
      "LICENSE",
      "CODE_OF_CONDUCT.md",
      "AGENTS.md",
      "ARCHITECTURE.md",
      "packages/core/AGENTS.md",
      "packages/cloud-contract/AGENTS.md",
      "catalog/AGENTS.md",
      "scripts/AGENTS.md",
      "tests/AGENTS.md",
      ".husky/pre-commit",
      ".husky/pre-push",
      "README.md",
      "docs/oss-and-cloud-boundary.md",
      "pnpm-workspace.yaml",
      ".gitleaks.toml",
      ".github/SECURITY.md",
      ".github/CONTRIBUTING.md",
      ".github/CODEOWNERS",
      ".github/dependabot.yml",
      ".github/pull_request_template.md",
      ".github/ISSUE_TEMPLATE/config.yml",
      ".github/ISSUE_TEMPLATE/bug_report.yml",
      ".github/ISSUE_TEMPLATE/prompt_submission.yml",
      ".github/workflows/ci.yml",
    ];
    for (const relPath of requiredPaths) {
      expect(existsSync(join(REPO_ROOT, relPath)), `Missing ${relPath}`).toBe(true);
    }

    const rootPkg = JSON.parse(readFileSync(join(REPO_ROOT, "package.json"), "utf8")) as {
      packageManager?: string;
    };
    expect(rootPkg.packageManager).toMatch(/^pnpm@11\./);

    const activeWorkspaceLines = readFileSync(join(REPO_ROOT, "pnpm-workspace.yaml"), "utf8")
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !line.startsWith("#"));
    expect(activeWorkspaceLines).toContain("minimumReleaseAge: 4320");
    expect(activeWorkspaceLines).toContain("allowBuilds:");

    const activeCiLines = readFileSync(join(REPO_ROOT, ".github/workflows/ci.yml"), "utf8")
      .split("\n")
      .filter((line) => !line.trim().startsWith("#"));
    const activeCiText = activeCiLines.join("\n");
    expect(activeCiText).toMatch(/^permissions:\n\s+contents:\s*read$/m);
    expect(activeCiText).not.toMatch(/:\s*write\b/);
    expect(activeCiText).toMatch(/^\s+uses:\s*gitleaks\/gitleaks-action@v\d+\s*$/m);
    expect(activeCiText).toContain("run: pnpm validate:catalog");
    const ciStepIndex = (command: string): number => activeCiText.indexOf(`run: ${command}`);
    expect(ciStepIndex("pnpm check:context"), "check:context CI step").toBeGreaterThan(-1);
    expect(ciStepIndex("pnpm check:context")).toBeLessThan(ciStepIndex("pnpm test"));
    expect(ciStepIndex("pnpm check:pack"), "check:pack CI step").toBeGreaterThan(-1);
    expect(ciStepIndex("pnpm check:pack")).toBeGreaterThan(ciStepIndex("pnpm build"));

    const activeCodeowners = readFileSync(join(REPO_ROOT, ".github/CODEOWNERS"), "utf8")
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !line.startsWith("#"));
    expect(activeCodeowners.some((line) => line.startsWith("/catalog/ "))).toBe(true);
    expect(activeCodeowners.some((line) => line.startsWith("/packages/cloud-contract/ "))).toBe(
      true,
    );
  });
});
