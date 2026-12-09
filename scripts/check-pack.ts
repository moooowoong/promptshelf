import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { EXPECTED_CORE_EXPORT_NAMES } from "../packages/core/tests/export-surface.expected.ts";

export type PackJudgement =
  | { readonly ok: true }
  | { readonly ok: false; readonly reasons: readonly string[] };

const ALLOWED_TOP_LEVEL_FILE = /^(?:package\.json|README[^/]*|LICENSE[^/]*)$/;
const ALLOWED_DIRECTORY_PREFIX = "dist/";
const CORE_PACKAGE_NAME = "@promptshelf/core";

function collectStrings(value: unknown, path: string, found: { path: string; text: string }[]) {
  if (typeof value === "string") {
    found.push({ path, text: value });
  } else if (Array.isArray(value)) {
    value.forEach((item, index) => collectStrings(item, `${path}[${index}]`, found));
  } else if (typeof value === "object" && value !== null) {
    for (const [key, item] of Object.entries(value)) {
      collectStrings(item, path === "" ? key : `${path}.${key}`, found);
    }
  }
}

/**
 * Judges a packed package from its file list (without the `package/` prefix) and its packed
 * `package.json`. Pure: no file system or process access.
 */
export function judgePackContents(input: {
  readonly files: readonly string[];
  readonly packageJson: Readonly<Record<string, unknown>>;
}): PackJudgement {
  const reasons: string[] = [];

  const unexpected = input.files.filter(
    (file) => !ALLOWED_TOP_LEVEL_FILE.test(file) && !file.startsWith(ALLOWED_DIRECTORY_PREFIX),
  );
  if (unexpected.length > 0) {
    reasons.push(
      `unexpected files in pack (only package.json, dist/, README*, LICENSE* are allowed): ${unexpected.join(", ")}`,
    );
  }

  const exportTargets: { path: string; text: string }[] = [];
  collectStrings(input.packageJson["exports"], "exports", exportTargets);
  if (exportTargets.length === 0) {
    reasons.push("package.json has no exports targets");
  }
  const present = new Set(input.files);
  const missing = new Set<string>();
  for (const { text } of exportTargets) {
    const file = text.replace(/^\.\//, "");
    if (!present.has(file)) {
      missing.add(file);
    }
  }
  if (missing.size > 0) {
    reasons.push(`files referenced by exports are missing from pack: ${[...missing].join(", ")}`);
  }

  const strings: { path: string; text: string }[] = [];
  collectStrings(input.packageJson, "", strings);
  for (const { path, text } of strings) {
    if (text.includes("workspace:")) {
      reasons.push(`package.json ${path} still contains a workspace: specifier ("${text}")`);
    }
  }

  const [first, ...rest] = reasons;
  return first === undefined ? { ok: true } : { ok: false, reasons: [first, ...rest] };
}

/** Version the packed package.json lists for `@promptshelf/core`, if any. */
export function describeCoreDependency(
  packageJson: Readonly<Record<string, unknown>>,
): string | undefined {
  const dependencies = packageJson["dependencies"];
  if (typeof dependencies !== "object" || dependencies === null) {
    return undefined;
  }
  const version = (dependencies as Readonly<Record<string, unknown>>)[CORE_PACKAGE_NAME];
  return typeof version === "string" ? version : undefined;
}

function run(command: string, args: readonly string[], cwd: string): string {
  return execFileSync(command, args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
}

function packAndJudge(packageDir: string, destination: string) {
  run("pnpm", ["pack", "--pack-destination", destination], packageDir);
  const tarball = readdirSync(destination).find((name) => name.endsWith(".tgz"));
  if (tarball === undefined) {
    throw new Error(`pnpm pack produced no .tgz in ${destination}`);
  }
  const tarballPath = join(destination, tarball);
  const files = run("tar", ["-tzf", tarballPath], destination)
    .split("\n")
    .filter((line) => line.length > 0 && !line.endsWith("/"))
    .map((line) => line.replace(/^package\//, ""));
  const packageJson = JSON.parse(
    run("tar", ["-xzOf", tarballPath, "package/package.json"], destination),
  ) as Record<string, unknown>;
  return { files, packageJson, judgement: judgePackContents({ files, packageJson }) };
}

async function checkDistExportNames(repoRoot: string): Promise<string[]> {
  const distEntry = pathToFileURL(join(repoRoot, "packages", "core", "dist", "index.js")).href;
  const loaded: Record<string, unknown> = await import(distEntry);
  const actual = Object.keys(loaded).toSorted();
  const expected = [...EXPECTED_CORE_EXPORT_NAMES];
  return actual.length === expected.length &&
    actual.every((name, index) => name === expected[index])
    ? []
    : [
        `packages/core/dist/index.js exports [${actual.join(", ")}] but export-surface.expected.ts lists [${expected.join(", ")}]`,
      ];
}

async function main(): Promise<void> {
  const repoRoot = resolve(import.meta.dirname, "..");
  const packageNames = ["core", "cloud-contract"] as const;

  run(
    "pnpm",
    ["exec", "tsc", "-b", "--force", "packages/core", "packages/cloud-contract"],
    repoRoot,
  );

  const failures: string[] = [];
  const workDir = mkdtempSync(join(tmpdir(), "promptshelf-pack-"));
  try {
    for (const name of packageNames) {
      const destination = join(workDir, name);
      mkdirSync(destination);
      const { files, packageJson, judgement } = packAndJudge(
        join(repoRoot, "packages", name),
        destination,
      );
      if (judgement.ok) {
        console.log(`OK: @promptshelf/${name} pack contains ${files.length} allowed files.`);
      } else {
        for (const reason of judgement.reasons) {
          failures.push(`@promptshelf/${name}: ${reason}`);
        }
      }
      if (name === "cloud-contract") {
        const coreVersion = describeCoreDependency(packageJson);
        if (coreVersion === undefined) {
          failures.push("@promptshelf/cloud-contract: pack does not list @promptshelf/core");
        } else {
          console.log(
            `INFO: @promptshelf/cloud-contract pack lists ${CORE_PACKAGE_NAME} as "${coreVersion}"; point that name at your own core pack file when consuming.`,
          );
        }
      }
    }
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }

  failures.push(...(await checkDistExportNames(repoRoot)));

  if (failures.length > 0) {
    for (const failure of failures) {
      console.error(`FAIL: ${failure}`);
    }
    process.exitCode = 1;
  } else {
    console.log("OK: dist export names match export-surface.expected.ts.");
  }
}

const invokedPath = process.argv[1];
if (invokedPath !== undefined && import.meta.url === pathToFileURL(resolve(invokedPath)).href) {
  await main();
}
