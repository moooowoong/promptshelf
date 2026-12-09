import type {
  BenchmarkFairnessLock,
  BenchmarkModelFamily,
  BenchmarkSurface,
  EntrySlug,
  ExternalReferenceMedia,
  ModelBenchmarkRun,
  ParseResult,
} from "./types.ts";
import { ensureAllowedKeys, getOwn, isPlainRecord } from "./internal/guards.ts";
import { parseNonEmptyStringTuple, parseSingleLineString } from "./internal/text-fields.ts";
import { validateSafeHttpsUrl } from "./url-validation.ts";
import { parseEntrySlug, parseYearMonthStamp } from "./identifiers.ts";

const BENCHMARK_MODELS = new Set<BenchmarkModelFamily>(["chatgpt", "gemini", "grok", "kimi"]);
const BENCHMARK_SURFACES = new Set<BenchmarkSurface>(["web-session", "app-session"]);

const REFERENCE_MEDIA_KEYS = new Set(["baseSampleId", "beforeAssetUrl"]);
const FAIRNESS_LOCK_KEYS = new Set([
  "baseSampleId",
  "firstPassConfirmed",
  "noPostEditConfirmed",
  "executionSurface",
  "testedYearMonth",
]);
const VISUAL_RUN_KEYS = new Set([
  "track",
  "modelFamily",
  "modelLabel",
  "outputAssetUrl",
  "fairness",
]);
const ARCHITECT_RUN_KEYS = new Set([
  "track",
  "modelFamily",
  "modelLabel",
  "structuredNotes",
  "fairness",
]);

export function parseReferenceMedia(input: unknown): ParseResult<ExternalReferenceMedia> {
  if (!isPlainRecord(input)) {
    return { ok: false, error: "referenceMedia must be an object" };
  }
  const keyCheck = ensureAllowedKeys(input, REFERENCE_MEDIA_KEYS, "referenceMedia");
  if (!keyCheck.ok) {
    return keyCheck;
  }
  const baseSampleId = parseEntrySlug(getOwn(input, "baseSampleId"));
  if (!baseSampleId.ok) {
    return { ok: false, error: `referenceMedia.baseSampleId: ${baseSampleId.error}` };
  }
  const rawBeforeUrl = getOwn(input, "beforeAssetUrl");
  if (rawBeforeUrl !== undefined) {
    const checkedUrl = validateSafeHttpsUrl({
      rawUrl: rawBeforeUrl,
      fieldName: "referenceMedia.beforeAssetUrl",
      requirePath: true,
    });
    if (!checkedUrl.ok) {
      return checkedUrl;
    }
    return {
      ok: true,
      value: {
        baseSampleId: baseSampleId.value,
        beforeAssetUrl: checkedUrl.value,
      },
    };
  }
  return {
    ok: true,
    value: {
      baseSampleId: baseSampleId.value,
    },
  };
}

function parseFairnessLock(input: unknown): ParseResult<BenchmarkFairnessLock> {
  if (!isPlainRecord(input)) {
    return { ok: false, error: "fairness must be an object" };
  }
  const keyCheck = ensureAllowedKeys(input, FAIRNESS_LOCK_KEYS, "fairness");
  if (!keyCheck.ok) {
    return keyCheck;
  }
  const baseSampleId = parseEntrySlug(getOwn(input, "baseSampleId"));
  if (!baseSampleId.ok) {
    return { ok: false, error: `fairness.baseSampleId: ${baseSampleId.error}` };
  }
  if (getOwn(input, "firstPassConfirmed") !== true) {
    return { ok: false, error: "fairness.firstPassConfirmed must be true" };
  }
  if (getOwn(input, "noPostEditConfirmed") !== true) {
    return { ok: false, error: "fairness.noPostEditConfirmed must be true" };
  }
  const rawSurface = getOwn(input, "executionSurface");
  if (typeof rawSurface !== "string" || !BENCHMARK_SURFACES.has(rawSurface as BenchmarkSurface)) {
    return { ok: false, error: 'fairness.executionSurface must be "web-session" or "app-session"' };
  }
  const testedYearMonth = parseYearMonthStamp(getOwn(input, "testedYearMonth"));
  if (!testedYearMonth.ok) {
    return testedYearMonth;
  }
  return {
    ok: true,
    value: {
      baseSampleId: baseSampleId.value,
      firstPassConfirmed: true,
      noPostEditConfirmed: true,
      executionSurface: rawSurface as BenchmarkSurface,
      testedYearMonth: testedYearMonth.value,
    },
  };
}

export function parseModelBenchmarkRun(input: unknown): ParseResult<ModelBenchmarkRun> {
  if (!isPlainRecord(input)) {
    return { ok: false, error: "modelRun must be an object" };
  }
  const rawModelFamily = getOwn(input, "modelFamily");
  if (
    typeof rawModelFamily !== "string" ||
    !BENCHMARK_MODELS.has(rawModelFamily as BenchmarkModelFamily)
  ) {
    return {
      ok: false,
      error: 'modelRun.modelFamily must be "chatgpt", "gemini", "grok", or "kimi"',
    };
  }
  const modelFamily = rawModelFamily as BenchmarkModelFamily;

  const modelLabel = parseSingleLineString(getOwn(input, "modelLabel"), "modelRun.modelLabel", 120);
  if (!modelLabel.ok) {
    return modelLabel;
  }
  const fairness = parseFairnessLock(getOwn(input, "fairness"));
  if (!fairness.ok) {
    return fairness;
  }

  const track = getOwn(input, "track");
  if (track === "image-edit" || track === "image-generation") {
    const keyCheck = ensureAllowedKeys(input, VISUAL_RUN_KEYS, `modelRun(${track})`);
    if (!keyCheck.ok) {
      return keyCheck;
    }
    const outputAssetUrl = validateSafeHttpsUrl({
      rawUrl: getOwn(input, "outputAssetUrl"),
      fieldName: "modelRun.outputAssetUrl",
      requirePath: true,
    });
    if (!outputAssetUrl.ok) {
      return outputAssetUrl;
    }
    return {
      ok: true,
      value: {
        track,
        modelFamily,
        modelLabel: modelLabel.value,
        outputAssetUrl: outputAssetUrl.value,
        fairness: fairness.value,
      },
    };
  }

  if (track === "prompt-architect") {
    const keyCheck = ensureAllowedKeys(input, ARCHITECT_RUN_KEYS, "modelRun(prompt-architect)");
    if (!keyCheck.ok) {
      return keyCheck;
    }
    const notes = parseNonEmptyStringTuple(
      getOwn(input, "structuredNotes"),
      "modelRun.structuredNotes",
    );
    if (!notes.ok) {
      return notes;
    }
    if (notes.value.length > 12) {
      return { ok: false, error: "modelRun.structuredNotes must contain 1..12 items" };
    }
    return {
      ok: true,
      value: {
        track: "prompt-architect",
        modelFamily,
        modelLabel: modelLabel.value,
        structuredNotes: notes.value,
        fairness: fairness.value,
      },
    };
  }

  return {
    ok: false,
    error: 'modelRun.track must be "image-edit", "image-generation", or "prompt-architect"',
  };
}

export function parseEntryModelRuns(options: {
  readonly rawRuns: unknown;
  readonly entryKind: "portrait-retouch" | "general-prompt";
  readonly referenceMedia?: ExternalReferenceMedia | undefined;
}): ParseResult<readonly [ModelBenchmarkRun, ...ModelBenchmarkRun[]]> {
  if (
    !Array.isArray(options.rawRuns) ||
    options.rawRuns.length === 0 ||
    options.rawRuns.length > 4
  ) {
    return { ok: false, error: "modelRuns must be a non-empty array of 1..4 items" };
  }
  const seenModels = new Set<BenchmarkModelFamily>();
  const runs: ModelBenchmarkRun[] = [];
  let sharedBaseSampleId: EntrySlug | undefined = options.referenceMedia?.baseSampleId;

  for (const rawItem of options.rawRuns) {
    const parsedRun = parseModelBenchmarkRun(rawItem);
    if (!parsedRun.ok) {
      return parsedRun;
    }
    if (options.entryKind === "portrait-retouch" && parsedRun.value.track === "image-generation") {
      return {
        ok: false,
        error: 'portrait-retouch modelRuns cannot use track "image-generation"',
      };
    }
    if (seenModels.has(parsedRun.value.modelFamily)) {
      return {
        ok: false,
        error: `duplicate modelFamily "${parsedRun.value.modelFamily}" in modelRuns`,
      };
    }
    seenModels.add(parsedRun.value.modelFamily);

    if (sharedBaseSampleId === undefined) {
      sharedBaseSampleId = parsedRun.value.fairness.baseSampleId;
    } else if (parsedRun.value.fairness.baseSampleId !== sharedBaseSampleId) {
      return {
        ok: false,
        error: `modelRuns baseSampleId mismatch: expected "${sharedBaseSampleId}" but got "${parsedRun.value.fairness.baseSampleId}"`,
      };
    }

    runs.push(parsedRun.value);
  }

  const [first, ...rest] = runs;
  if (first === undefined) {
    return { ok: false, error: "modelRuns must contain at least one item" };
  }
  return { ok: true, value: [first, ...rest] };
}
