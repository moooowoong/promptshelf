import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const SRC_DIR = resolve(import.meta.dirname, "..", "src");
const MAX_SOURCE_LINES = 500;
const RELATIVE_IMPORT_PATTERN = /\b(?:from|import)\s+["'](\.{1,2}\/[^"']+)["']/g;

function listSourceFiles(directory: string): string[] {
  return readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((dirent) => dirent.isFile() && dirent.name.endsWith(".ts"))
    .map((dirent) => join(dirent.parentPath, dirent.name))
    .toSorted();
}

function buildImportGraph(files: readonly string[]): Map<string, string[]> {
  const graph = new Map<string, string[]>();
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    const targets = [...text.matchAll(RELATIVE_IMPORT_PATTERN)].map((match) =>
      resolve(dirname(file), match[1] ?? ""),
    );
    graph.set(file, targets);
  }
  return graph;
}

function findCycle(graph: ReadonlyMap<string, readonly string[]>): string[] | undefined {
  const state = new Map<string, "visiting" | "done">();
  const stack: string[] = [];

  const visit = (node: string): string[] | undefined => {
    state.set(node, "visiting");
    stack.push(node);
    for (const next of graph.get(node) ?? []) {
      if (state.get(next) === "visiting") {
        return [...stack.slice(stack.indexOf(next)), next];
      }
      if (state.get(next) === undefined) {
        const cycle = visit(next);
        if (cycle !== undefined) {
          return cycle;
        }
      }
    }
    stack.pop();
    state.set(node, "done");
    return undefined;
  };

  for (const node of graph.keys()) {
    if (state.get(node) === undefined) {
      const cycle = visit(node);
      if (cycle !== undefined) {
        return cycle;
      }
    }
  }
  return undefined;
}

describe("@promptshelf/core module structure", () => {
  it("has no circular relative imports under packages/core/src", () => {
    const files = listSourceFiles(SRC_DIR);
    expect(files.length).toBeGreaterThan(0);
    const cycle = findCycle(buildImportGraph(files));
    expect(cycle, `import cycle: ${(cycle ?? []).join(" -> ")}`).toBeUndefined();
  });

  it("keeps every source file at or under 500 lines", () => {
    const oversized = listSourceFiles(SRC_DIR)
      .map((file) => {
        const text = readFileSync(file, "utf8");
        return { file, lines: text.split("\n").length - (text.endsWith("\n") ? 1 : 0) };
      })
      .filter(({ lines }) => lines > MAX_SOURCE_LINES)
      .map(({ file, lines }) => `${file}: ${lines} lines`);
    expect(oversized).toEqual([]);
  });
});
