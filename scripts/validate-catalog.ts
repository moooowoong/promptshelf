import { readdirSync, readFileSync } from "node:fs";
import { basename, extname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseCatalogEntry } from "../packages/core/src/index.ts";

export type CatalogValidationResult =
  | { readonly ok: true; readonly checkedCount: number }
  | { readonly ok: false; readonly errors: readonly [string, ...string[]] };

export function validateCatalogDirectory(directoryPath: string): CatalogValidationResult {
  const dirEntries = readdirSync(directoryPath, { withFileTypes: true }).toSorted((a, b) =>
    a.name.localeCompare(b.name),
  );

  const errors: string[] = [];
  let checkedCount = 0;

  for (const dirent of dirEntries) {
    if (dirent.isSymbolicLink()) {
      errors.push(`${dirent.name}: symbolic links are forbidden in catalog directory`);
      continue;
    }
    if (!dirent.isFile()) {
      errors.push(
        `${dirent.name}: subdirectories or special files are forbidden in catalog/entries`,
      );
      continue;
    }
    if (extname(dirent.name).toLowerCase() !== ".json") {
      errors.push(
        `${dirent.name}: only .json catalog entries are permitted (image binaries and non-JSON files are forbidden)`,
      );
      continue;
    }

    const fullPath = join(directoryPath, dirent.name);
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(readFileSync(fullPath, "utf8"));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      errors.push(`${dirent.name}: invalid JSON (${message})`);
      continue;
    }

    const validated = parseCatalogEntry(parsedJson);
    if (!validated.ok) {
      errors.push(`${dirent.name}: ${validated.error}`);
      continue;
    }

    // Because filenames in one directory are unique by filesystem invariant, enforcing
    // `filename stem === entry.slug` structurally guarantees slug uniqueness across the directory.
    const expectedStem = basename(dirent.name, ".json");
    if (validated.value.slug !== expectedStem) {
      errors.push(
        `${dirent.name}: filename stem "${expectedStem}" must match entry slug "${validated.value.slug}"`,
      );
      continue;
    }

    checkedCount += 1;
  }

  if (checkedCount === 0 && errors.length === 0) {
    errors.push("catalog directory contains zero .json entries");
  }

  const [firstError, ...restErrors] = errors;
  if (firstError !== undefined) {
    return { ok: false, errors: [firstError, ...restErrors] };
  }

  return { ok: true, checkedCount };
}

const invokedPath = process.argv[1];
if (invokedPath !== undefined && import.meta.url === pathToFileURL(resolve(invokedPath)).href) {
  const defaultCatalogDir = resolve(import.meta.dirname, "..", "catalog", "entries");
  const result = validateCatalogDirectory(defaultCatalogDir);
  if (!result.ok) {
    for (const error of result.errors) {
      console.error(`FAIL: ${error}`);
    }
    process.exitCode = 1;
  } else {
    console.log(`OK: validated ${result.checkedCount} catalog entries.`);
  }
}
