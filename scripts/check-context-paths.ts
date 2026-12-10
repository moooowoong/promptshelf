import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join, posix, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export interface ContextProblem {
  readonly doc: string;
  readonly problem: string;
}

const REQUIRED_MODULE_HEADINGS = [
  "## Purpose",
  "## Common changes",
  "## Gotchas",
  "## Depends on",
] as const;
const MIN_MODULE_LINES = 10;
const MAX_AGENTS_LINES = 80;
const ADR_LINK_TARGET = /^docs\/adr\/[^/]+\.md$/;
const IGNORE_DIRECTIVE = /<!--\s*context-path-ignore:([\s\S]*?)-->/g;
const FENCED_BLOCK = /^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm;
const MARKDOWN_LINK = /\[[^\]\n]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g;
const INLINE_CODE = /`([^`\n]+)`/g;
const EXTERNAL_LINK = /^(?:[a-z][a-z0-9+.-]*:|#)/i;
const SKIPPED_WALK_DIRECTORIES = new Set([".git", "node_modules"]);

function countLines(text: string): number {
  const lines = text.split("\n");
  return text.endsWith("\n") ? lines.length - 1 : lines.length;
}

function topLevelDirectories(repoRoot: string): Set<string> {
  return new Set(
    readdirSync(repoRoot, { withFileTypes: true })
      .filter((dirent) => dirent.isDirectory())
      .map((dirent) => dirent.name),
  );
}

function globToRegExp(pattern: string): RegExp {
  let source = "";
  for (let index = 0; index < pattern.length; index += 1) {
    const char = pattern.charAt(index);
    if (char === "*" && pattern.charAt(index + 1) === "*") {
      source += ".*";
      index += 1;
    } else if (char === "*") {
      source += "[^/]*";
    } else {
      source += char.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
    }
  }
  return new RegExp(`^${source}$`);
}

function globHasMatch(repoRoot: string, pattern: string): boolean {
  const segments = pattern.split("/");
  const firstGlob = segments.findIndex((segment) => segment.includes("*"));
  const baseSegments = segments.slice(0, firstGlob);
  const baseDir = join(repoRoot, ...baseSegments);
  if (!existsSync(baseDir)) {
    return false;
  }
  const matcher = globToRegExp(pattern);
  const entries = readdirSync(baseDir, { recursive: true, withFileTypes: true });
  return entries.some((dirent) => {
    const absolute = join(dirent.parentPath, dirent.name);
    const relative = absolute
      .slice(repoRoot.length + 1)
      .split("\\")
      .join("/");
    const inSkipped = relative.split("/").some((part) => SKIPPED_WALK_DIRECTORIES.has(part));
    return !inSkipped && matcher.test(relative);
  });
}

function parseIgnores(text: string, problems: string[]): Set<string> {
  const ignored = new Set<string>();
  for (const match of text.matchAll(IGNORE_DIRECTIVE)) {
    const body = match[1] ?? "";
    const separator = body.indexOf("·");
    const path = (separator === -1 ? body : body.slice(0, separator)).trim();
    const reason = separator === -1 ? "" : body.slice(separator + 1).trim();
    if (path.length === 0 || reason.length === 0) {
      problems.push(
        `context-path-ignore needs a path and a reason ("<!-- context-path-ignore: <path> · <reason> -->"): ${body.trim()}`,
      );
      continue;
    }
    ignored.add(path);
  }
  return ignored;
}

function checkStructure(doc: string, text: string, problems: string[]): void {
  const isRoot = doc === "AGENTS.md";
  const isModuleAgents = basename(doc) === "AGENTS.md" && !isRoot;
  if (!isRoot && !isModuleAgents) {
    return;
  }

  const lineCount = countLines(text);
  if (lineCount > MAX_AGENTS_LINES) {
    problems.push(`has ${lineCount} lines; AGENTS.md must be at most ${MAX_AGENTS_LINES} lines`);
  }
  if (isModuleAgents) {
    if (lineCount < MIN_MODULE_LINES) {
      problems.push(
        `has ${lineCount} lines; a module AGENTS.md must be at least ${MIN_MODULE_LINES} lines`,
      );
    }
    const headings = new Set(text.split("\n").map((line) => line.trimEnd()));
    for (const heading of REQUIRED_MODULE_HEADINGS) {
      if (!headings.has(heading)) {
        problems.push(`missing required heading "${heading}"`);
      }
    }
  }

  const hasDecisionLink = [...text.matchAll(MARKDOWN_LINK)].some((match) => {
    const target = (match[1] ?? "").split("#")[0] ?? "";
    return (
      target.length > 0 &&
      !EXTERNAL_LINK.test(target) &&
      ADR_LINK_TARGET.test(posix.join(dirname(doc), target))
    );
  });
  if (!hasDecisionLink) {
    problems.push("has no link to a decision record (docs/adr/*.md)");
  }
}

/**
 * Exceptions are written inside the doc as an HTML comment of the form
 * `context-path-ignore: <path> · <reason>` (the separator is U+00B7; the reason must not be
 * empty; <path> is the exact link target or backtick token to skip).
 *
 * Checks every listed doc (repo-relative paths) for broken links, wrong backtick paths,
 * malformed ignore directives, and AGENTS.md size/heading/decision-link rules.
 */
export function checkContextDocs(repoRoot: string, docs: readonly string[]): ContextProblem[] {
  const result: ContextProblem[] = [];
  const topLevel = topLevelDirectories(repoRoot);

  for (const doc of docs) {
    const problems: string[] = [];
    let text: string;
    try {
      text = readFileSync(join(repoRoot, doc), "utf8");
    } catch {
      result.push({ doc, problem: "cannot be read" });
      continue;
    }

    const ignored = parseIgnores(text, problems);
    checkStructure(doc, text, problems);

    const scanned = text.replace(IGNORE_DIRECTIVE, "").replace(FENCED_BLOCK, "");
    const docDir = dirname(doc);

    for (const match of scanned.matchAll(MARKDOWN_LINK)) {
      const rawTarget = match[1] ?? "";
      if (EXTERNAL_LINK.test(rawTarget) || ignored.has(rawTarget)) {
        continue;
      }
      const target = rawTarget.split("#")[0] ?? "";
      if (target.length === 0) {
        continue;
      }
      const resolved = target.startsWith("/")
        ? posix.normalize(target.slice(1))
        : posix.join(docDir, target);
      if (!existsSync(join(repoRoot, resolved))) {
        problems.push(`broken link "${rawTarget}" (resolved to ${resolved})`);
      }
    }

    for (const match of scanned.matchAll(INLINE_CODE)) {
      const token = match[1] ?? "";
      const firstSegment = token.split("/")[0] ?? "";
      if (
        !token.includes("/") ||
        /\s/.test(token) ||
        !topLevel.has(firstSegment) ||
        ignored.has(token)
      ) {
        continue;
      }
      const found = token.includes("*")
        ? globHasMatch(repoRoot, token)
        : existsSync(join(repoRoot, token));
      if (!found) {
        problems.push(`path in backticks does not exist: \`${token}\``);
      }
    }

    for (const problem of problems) {
      result.push({ doc, problem });
    }
  }
  return result;
}

function discoverContextDocs(repoRoot: string): string[] {
  const listed = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], {
    cwd: repoRoot,
    encoding: "utf8",
  })
    .split("\n")
    .filter((file) => file.length > 0);
  return [...new Set(listed)]
    .filter((file) => {
      const name = basename(file);
      return (
        name === "AGENTS.md" || name === "ARCHITECTURE.md" || /^docs\/adr\/[^/]+\.md$/.test(file)
      );
    })
    .filter((file) => existsSync(join(repoRoot, file)))
    .toSorted();
}

const invokedPath = process.argv[1];
if (invokedPath !== undefined && import.meta.url === pathToFileURL(resolve(invokedPath)).href) {
  const repoRoot = resolve(import.meta.dirname, "..");
  const docs = discoverContextDocs(repoRoot);
  const problems = checkContextDocs(repoRoot, docs);
  if (problems.length > 0) {
    for (const { doc, problem } of problems) {
      console.error(`FAIL: ${doc}: ${problem}`);
    }
    process.exitCode = 1;
  } else {
    console.log(`OK: checked ${docs.length} context docs.`);
  }
}
