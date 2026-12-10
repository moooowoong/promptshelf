import type {
  CatalogEntry,
  ExternalReferenceMedia,
  ModelBenchmarkRun,
  ParseResult,
} from "./types.ts";
import { parseModelBenchmarkRun } from "./benchmark.ts";
import { parseCatalogEntry } from "./catalog-entry.ts";

export function applyModelRunToEntry(options: {
  readonly entry: CatalogEntry;
  readonly run: ModelBenchmarkRun;
  readonly onExistingModel?: "replace" | "reject";
}): ParseResult<CatalogEntry> {
  const { entry, run, onExistingModel = "replace" } = options;
  if (entry.kind === "agent-skill") {
    return { ok: false, error: "agent-skill entries do not support modelRuns" };
  }

  const parsedRun = parseModelBenchmarkRun(run);
  if (!parsedRun.ok) {
    return parsedRun;
  }

  const existingRuns: readonly ModelBenchmarkRun[] = entry.modelRuns ?? [];
  const existingIdx = existingRuns.findIndex(
    (item) => item.modelFamily === parsedRun.value.modelFamily,
  );
  if (existingIdx !== -1 && onExistingModel === "reject") {
    return {
      ok: false,
      error: `modelFamily "${parsedRun.value.modelFamily}" already exists on entry "${entry.slug}"`,
    };
  }

  const nextRuns: ModelBenchmarkRun[] =
    existingIdx === -1
      ? [...existingRuns, parsedRun.value]
      : existingRuns.map((item, idx) => (idx === existingIdx ? parsedRun.value : item));

  const nextReferenceMedia: ExternalReferenceMedia = entry.referenceMedia ?? {
    baseSampleId: parsedRun.value.fairness.baseSampleId,
  };

  return parseCatalogEntry({
    ...entry,
    referenceMedia: nextReferenceMedia,
    modelRuns: nextRuns,
  });
}
