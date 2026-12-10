import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { checkContextDocs } from "../scripts/check-context-paths.ts";

const createdRoots: string[] = [];

afterEach(() => {
  for (const root of createdRoots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

function makeRepo(files: Readonly<Record<string, string>>): string {
  const root = mkdtempSync(join(tmpdir(), "promptshelf-context-"));
  createdRoots.push(root);
  for (const [relPath, text] of Object.entries(files)) {
    const fullPath = join(root, relPath);
    mkdirSync(dirname(fullPath), { recursive: true });
    writeFileSync(fullPath, text, "utf8");
  }
  return root;
}

const ADR = "docs/adr/0001-decision.md";
const BASE_FILES: Readonly<Record<string, string>> = {
  [ADR]: "# ADR\n",
  "src/main.ts": "export {};\n",
  "src/util/helper.ts": "export {};\n",
};

function moduleDoc(options: {
  readonly headings?: readonly string[];
  readonly adrLink?: string | undefined;
  readonly extraLines?: readonly string[];
  readonly padTo?: number;
}): string {
  const headings = options.headings ?? [
    "## Purpose",
    "## Common changes",
    "## Gotchas",
    "## Depends on",
  ];
  const lines = ["# Module", ""];
  for (const heading of headings) {
    lines.push(heading, "Some text.", "");
  }
  if (options.adrLink !== undefined) {
    lines.push(`See [decision](${options.adrLink}).`);
  }
  lines.push(...(options.extraLines ?? []));
  while (lines.length < (options.padTo ?? 0)) {
    lines.push("filler");
  }
  return `${lines.join("\n")}\n`;
}

function rootDoc(options: { readonly adrLink?: string; readonly lineCount?: number }): string {
  const lines = ["# Root", ""];
  if (options.adrLink !== undefined) {
    lines.push(`See [decision](${options.adrLink}).`);
  }
  while (lines.length < (options.lineCount ?? 5)) {
    lines.push("filler");
  }
  return `${lines.join("\n")}\n`;
}

describe("checkContextDocs", () => {
  it("passes valid root and module docs with links, backtick paths, globs, and anchors", () => {
    const root = makeRepo({
      ...BASE_FILES,
      "AGENTS.md": rootDoc({ adrLink: ADR }),
      "src/AGENTS.md": moduleDoc({
        adrLink: `../${ADR}#why`,
        extraLines: [
          "See [site](https://example.com/missing) and [top](#purpose) and [main](./main.ts).",
          "Code lives in `src/util/helper.ts`, `src/*.ts`, and `src/util/` (not `unknown/dir/file.ts` or `pnpm test`).",
        ],
      }),
    });
    expect(checkContextDocs(root, ["AGENTS.md", "src/AGENTS.md"])).toEqual([]);
  });

  it("ignores links and backtick paths inside fenced code blocks", () => {
    const root = makeRepo({
      ...BASE_FILES,
      "AGENTS.md": rootDoc({ adrLink: ADR, lineCount: 3 }).concat(
        "```mermaid\nA[`src/missing.ts`] --> B[see](nowhere.md)\n```\n",
      ),
    });
    expect(checkContextDocs(root, ["AGENTS.md"])).toEqual([]);
  });

  it("fails a markdown link whose target does not exist, resolved from the document folder", () => {
    const root = makeRepo({
      ...BASE_FILES,
      "AGENTS.md": rootDoc({ adrLink: ADR }),
      "src/AGENTS.md": moduleDoc({
        adrLink: `../${ADR}`,
        extraLines: ["Read [guide](util/missing.md) and [root](docs/adr/0001-decision.md)."],
      }),
    });
    const problems = checkContextDocs(root, ["AGENTS.md", "src/AGENTS.md"]);
    expect(problems.map((p) => p.doc)).toEqual(["src/AGENTS.md", "src/AGENTS.md"]);
    expect(problems.map((p) => p.problem).join("\n")).toContain("util/missing.md");
    expect(problems.map((p) => p.problem).join("\n")).toContain("docs/adr/0001-decision.md");
  });

  it("fails a backtick path that starts with a top-level folder but does not exist, and a glob with no match", () => {
    const root = makeRepo({
      ...BASE_FILES,
      "AGENTS.md": rootDoc({ adrLink: ADR, lineCount: 3 }).concat(
        "Missing `src/gone.ts` and `src/nothing/*.json`.\n",
      ),
    });
    const problems = checkContextDocs(root, ["AGENTS.md"]);
    expect(problems).toHaveLength(2);
    expect(problems[0]?.problem).toContain("src/gone.ts");
    expect(problems[1]?.problem).toContain("src/nothing/*.json");
  });

  it("fails a context-path-ignore comment without a reason and honors one with a reason", () => {
    const withoutReason = makeRepo({
      ...BASE_FILES,
      "AGENTS.md": rootDoc({ adrLink: ADR, lineCount: 3 }).concat(
        "Planned: `src/future.ts`.\n<!-- context-path-ignore: src/future.ts · -->\n",
      ),
    });
    expect(
      checkContextDocs(withoutReason, ["AGENTS.md"])
        .map((p) => p.problem)
        .join("\n"),
    ).toContain("reason");

    const withReason = makeRepo({
      ...BASE_FILES,
      "AGENTS.md": rootDoc({ adrLink: ADR, lineCount: 3 }).concat(
        "Planned: `src/future.ts`.\n<!-- context-path-ignore: src/future.ts · created by the next change -->\n",
      ),
    });
    expect(checkContextDocs(withReason, ["AGENTS.md"])).toEqual([]);
  });

  it("fails a root or module AGENTS.md longer than 80 lines", () => {
    const root = makeRepo({
      ...BASE_FILES,
      "AGENTS.md": rootDoc({ adrLink: ADR, lineCount: 81 }),
      "src/AGENTS.md": moduleDoc({ adrLink: `../${ADR}`, padTo: 82 }),
    });
    const problems = checkContextDocs(root, ["AGENTS.md", "src/AGENTS.md"]);
    expect(problems.map((p) => p.doc)).toEqual(["AGENTS.md", "src/AGENTS.md"]);
    for (const problem of problems) {
      expect(problem.problem).toContain("80");
    }
  });

  it("fails a module AGENTS.md shorter than 10 lines", () => {
    const root = makeRepo({
      ...BASE_FILES,
      "src/AGENTS.md": `# Module\n\n## Purpose\n## Common changes\n## Gotchas\n## Depends on\n[adr](../${ADR})\n`,
    });
    const problems = checkContextDocs(root, ["src/AGENTS.md"]);
    expect(problems).toHaveLength(1);
    expect(problems[0]?.problem).toContain("10");
  });

  it("fails a module AGENTS.md that lacks one of the four required headings", () => {
    const root = makeRepo({
      ...BASE_FILES,
      "src/AGENTS.md": moduleDoc({
        headings: ["## Purpose", "## Common changes", "## Depends on"],
        adrLink: `../${ADR}`,
        padTo: 12,
      }),
    });
    const problems = checkContextDocs(root, ["src/AGENTS.md"]);
    expect(problems).toHaveLength(1);
    expect(problems[0]?.problem).toContain("## Gotchas");
  });

  it("fails a module AGENTS.md without a decision record link", () => {
    const root = makeRepo({
      ...BASE_FILES,
      "src/AGENTS.md": moduleDoc({ extraLines: ["See [main](./main.ts)."], padTo: 12 }),
    });
    const problems = checkContextDocs(root, ["src/AGENTS.md"]);
    expect(problems).toHaveLength(1);
    expect(problems[0]?.problem).toContain("decision record");
  });

  it("fails the root AGENTS.md without a decision record link but does not require the four headings", () => {
    const root = makeRepo({
      ...BASE_FILES,
      "AGENTS.md": rootDoc({}),
    });
    const problems = checkContextDocs(root, ["AGENTS.md"]);
    expect(problems).toHaveLength(1);
    expect(problems[0]?.problem).toContain("decision record");
  });
});
