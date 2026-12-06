import {
  parseCatalogEntry,
  parseEntrySlug,
  parseModelBenchmarkRun,
  validatePlatformPostUrl,
  validateSafeHttpsUrl,
  type CatalogEntry,
  type EntrySlug,
  type ModelBenchmarkRun,
  type ParseResult,
  type SocialPlatform,
} from "@promptshelf/core";

export const CONTRACT_VERSION = "2026-11-30" as const;

export interface SocialIngestRequest {
  readonly contractVersion: typeof CONTRACT_VERSION;
  readonly platform: SocialPlatform;
  readonly postUrl: string;
  readonly rightsConfirmed: true;
}

export interface ModelRunSubmissionRequest {
  readonly contractVersion: typeof CONTRACT_VERSION;
  readonly entrySlug: EntrySlug;
  readonly run: ModelBenchmarkRun;
  readonly rightsConfirmed: true;
}

export type PreviewJobState =
  | {
      readonly contractVersion: typeof CONTRACT_VERSION;
      readonly status: "queued";
      readonly jobId: string;
      readonly entrySlug: EntrySlug;
      readonly queuedAtIso: string;
    }
  | {
      readonly contractVersion: typeof CONTRACT_VERSION;
      readonly status: "running";
      readonly jobId: string;
      readonly entrySlug: EntrySlug;
      readonly startedAtIso: string;
    }
  | {
      readonly contractVersion: typeof CONTRACT_VERSION;
      readonly status: "succeeded";
      readonly jobId: string;
      readonly entrySlug: EntrySlug;
      readonly beforeAssetUrl: string;
      readonly afterAssetUrl: string;
      readonly completedAtIso: string;
    }
  | {
      readonly contractVersion: typeof CONTRACT_VERSION;
      readonly status: "failed";
      readonly jobId: string;
      readonly entrySlug: EntrySlug;
      readonly failureCode: "model_rejected" | "policy_blocked" | "upstream_timeout";
      readonly completedAtIso: string;
    };

export interface CatalogSyncBatch {
  readonly contractVersion: typeof CONTRACT_VERSION;
  readonly revision: string;
  readonly upserts: readonly CatalogEntry[];
  readonly removedSlugs: readonly EntrySlug[];
}

const COMMIT_SHA_PATTERN = /^[0-9a-f]{40}$/;
const JOB_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const UTC_ISO_CAPTURE_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?Z$/;
const MAX_BATCH_OPERATIONS = 500;

function isPlainRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function getOwn(record: Readonly<Record<string, unknown>>, key: string): unknown {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

function hasOnlyAllowedKeys(
  record: Readonly<Record<string, unknown>>,
  allowed: ReadonlySet<string>,
): ParseResult<true> {
  for (const key of Object.keys(record)) {
    if (!allowed.has(key)) {
      return { ok: false, error: `unexpected field "${key}"` };
    }
  }
  return { ok: true, value: true };
}

function parseUtcIsoTimestamp(value: unknown, fieldName: string): ParseResult<string> {
  if (typeof value !== "string") {
    return { ok: false, error: `${fieldName} must be an ISO-8601 UTC timestamp` };
  }
  const match = UTC_ISO_CAPTURE_PATTERN.exec(value);
  if (match === null) {
    return { ok: false, error: `${fieldName} must match YYYY-MM-DDTHH:mm:ss(.sss)Z` };
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  const msText = match[7] !== undefined ? match[7].padEnd(3, "0") : "000";
  const millisecond = Number(msText);

  const check = new Date(0);
  check.setUTCFullYear(year, month - 1, day);
  check.setUTCHours(hour, minute, second, millisecond);
  if (
    Number.isNaN(check.getTime()) ||
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day ||
    check.getUTCHours() !== hour ||
    check.getUTCMinutes() !== minute ||
    check.getUTCSeconds() !== second ||
    check.getUTCMilliseconds() !== millisecond
  ) {
    return { ok: false, error: `${fieldName} is not a valid calendar UTC timestamp` };
  }
  return { ok: true, value };
}

const INGEST_KEYS = new Set(["contractVersion", "platform", "postUrl", "rightsConfirmed"]);

export function parseSocialIngestRequest(input: unknown): ParseResult<SocialIngestRequest> {
  if (!isPlainRecord(input)) {
    return { ok: false, error: "request must be an object" };
  }
  const allowedCheck = hasOnlyAllowedKeys(input, INGEST_KEYS);
  if (!allowedCheck.ok) {
    return allowedCheck;
  }
  if (getOwn(input, "contractVersion") !== CONTRACT_VERSION) {
    return { ok: false, error: `contractVersion must be "${CONTRACT_VERSION}"` };
  }
  const platform = getOwn(input, "platform");
  if (platform !== "threads" && platform !== "instagram") {
    return { ok: false, error: 'platform must be "threads" or "instagram"' };
  }
  if (getOwn(input, "rightsConfirmed") !== true) {
    return { ok: false, error: "rightsConfirmed must be true" };
  }
  const postUrl = validatePlatformPostUrl({
    platform,
    rawUrl: getOwn(input, "postUrl"),
    fieldName: "postUrl",
  });
  if (!postUrl.ok) {
    return postUrl;
  }
  return {
    ok: true,
    value: {
      contractVersion: CONTRACT_VERSION,
      platform,
      postUrl: postUrl.value,
      rightsConfirmed: true,
    },
  };
}

const MODEL_SUBMISSION_KEYS = new Set(["contractVersion", "entrySlug", "run", "rightsConfirmed"]);

export function parseModelRunSubmissionRequest(
  input: unknown,
): ParseResult<ModelRunSubmissionRequest> {
  if (!isPlainRecord(input)) {
    return { ok: false, error: "model run submission must be an object" };
  }
  const allowedCheck = hasOnlyAllowedKeys(input, MODEL_SUBMISSION_KEYS);
  if (!allowedCheck.ok) {
    return allowedCheck;
  }
  if (getOwn(input, "contractVersion") !== CONTRACT_VERSION) {
    return { ok: false, error: `contractVersion must be "${CONTRACT_VERSION}"` };
  }
  if (getOwn(input, "rightsConfirmed") !== true) {
    return { ok: false, error: "rightsConfirmed must be true" };
  }
  const entrySlug = parseEntrySlug(getOwn(input, "entrySlug"));
  if (!entrySlug.ok) {
    return entrySlug;
  }
  const run = parseModelBenchmarkRun(getOwn(input, "run"));
  if (!run.ok) {
    return run;
  }
  return {
    ok: true,
    value: {
      contractVersion: CONTRACT_VERSION,
      entrySlug: entrySlug.value,
      run: run.value,
      rightsConfirmed: true,
    },
  };
}

const QUEUED_KEYS = new Set(["contractVersion", "status", "jobId", "entrySlug", "queuedAtIso"]);
const RUNNING_KEYS = new Set(["contractVersion", "status", "jobId", "entrySlug", "startedAtIso"]);
const SUCCEEDED_KEYS = new Set([
  "contractVersion",
  "status",
  "jobId",
  "entrySlug",
  "beforeAssetUrl",
  "afterAssetUrl",
  "completedAtIso",
]);
const FAILED_KEYS = new Set([
  "contractVersion",
  "status",
  "jobId",
  "entrySlug",
  "failureCode",
  "completedAtIso",
]);

export function parsePreviewJobState(input: unknown): ParseResult<PreviewJobState> {
  if (!isPlainRecord(input)) {
    return { ok: false, error: "job state must be an object" };
  }
  if (getOwn(input, "contractVersion") !== CONTRACT_VERSION) {
    return { ok: false, error: `contractVersion must be "${CONTRACT_VERSION}"` };
  }
  const jobId = getOwn(input, "jobId");
  if (typeof jobId !== "string" || !JOB_ID_PATTERN.test(jobId)) {
    return { ok: false, error: "jobId must match /^[A-Za-z0-9_-]{1,128}$/" };
  }
  const entrySlug = parseEntrySlug(getOwn(input, "entrySlug"));
  if (!entrySlug.ok) {
    return entrySlug;
  }

  const status = getOwn(input, "status");
  if (status === "queued") {
    const keyCheck = hasOnlyAllowedKeys(input, QUEUED_KEYS);
    if (!keyCheck.ok) {
      return keyCheck;
    }
    const queuedAtIso = parseUtcIsoTimestamp(getOwn(input, "queuedAtIso"), "queuedAtIso");
    if (!queuedAtIso.ok) {
      return queuedAtIso;
    }
    return {
      ok: true,
      value: {
        contractVersion: CONTRACT_VERSION,
        status: "queued",
        jobId,
        entrySlug: entrySlug.value,
        queuedAtIso: queuedAtIso.value,
      },
    };
  }

  if (status === "running") {
    const keyCheck = hasOnlyAllowedKeys(input, RUNNING_KEYS);
    if (!keyCheck.ok) {
      return keyCheck;
    }
    const startedAtIso = parseUtcIsoTimestamp(getOwn(input, "startedAtIso"), "startedAtIso");
    if (!startedAtIso.ok) {
      return startedAtIso;
    }
    return {
      ok: true,
      value: {
        contractVersion: CONTRACT_VERSION,
        status: "running",
        jobId,
        entrySlug: entrySlug.value,
        startedAtIso: startedAtIso.value,
      },
    };
  }

  if (status === "succeeded") {
    const keyCheck = hasOnlyAllowedKeys(input, SUCCEEDED_KEYS);
    if (!keyCheck.ok) {
      return keyCheck;
    }
    const beforeAssetUrl = validateSafeHttpsUrl({
      rawUrl: getOwn(input, "beforeAssetUrl"),
      fieldName: "beforeAssetUrl",
      requirePath: true,
    });
    if (!beforeAssetUrl.ok) {
      return beforeAssetUrl;
    }
    const afterAssetUrl = validateSafeHttpsUrl({
      rawUrl: getOwn(input, "afterAssetUrl"),
      fieldName: "afterAssetUrl",
      requirePath: true,
    });
    if (!afterAssetUrl.ok) {
      return afterAssetUrl;
    }
    const completedAtIso = parseUtcIsoTimestamp(getOwn(input, "completedAtIso"), "completedAtIso");
    if (!completedAtIso.ok) {
      return completedAtIso;
    }
    return {
      ok: true,
      value: {
        contractVersion: CONTRACT_VERSION,
        status: "succeeded",
        jobId,
        entrySlug: entrySlug.value,
        beforeAssetUrl: beforeAssetUrl.value,
        afterAssetUrl: afterAssetUrl.value,
        completedAtIso: completedAtIso.value,
      },
    };
  }

  if (status === "failed") {
    const keyCheck = hasOnlyAllowedKeys(input, FAILED_KEYS);
    if (!keyCheck.ok) {
      return keyCheck;
    }
    const failureCode = getOwn(input, "failureCode");
    if (
      failureCode !== "model_rejected" &&
      failureCode !== "policy_blocked" &&
      failureCode !== "upstream_timeout"
    ) {
      return {
        ok: false,
        error: 'failureCode must be "model_rejected", "policy_blocked", or "upstream_timeout"',
      };
    }
    const completedAtIso = parseUtcIsoTimestamp(getOwn(input, "completedAtIso"), "completedAtIso");
    if (!completedAtIso.ok) {
      return completedAtIso;
    }
    return {
      ok: true,
      value: {
        contractVersion: CONTRACT_VERSION,
        status: "failed",
        jobId,
        entrySlug: entrySlug.value,
        failureCode,
        completedAtIso: completedAtIso.value,
      },
    };
  }

  return {
    ok: false,
    error: 'status must be "queued", "running", "succeeded", or "failed"',
  };
}

const SYNC_BATCH_KEYS = new Set(["contractVersion", "revision", "upserts", "removedSlugs"]);

export function parseCatalogSyncBatch(input: unknown): ParseResult<CatalogSyncBatch> {
  if (!isPlainRecord(input)) {
    return { ok: false, error: "sync batch must be an object" };
  }
  const keyCheck = hasOnlyAllowedKeys(input, SYNC_BATCH_KEYS);
  if (!keyCheck.ok) {
    return keyCheck;
  }
  if (getOwn(input, "contractVersion") !== CONTRACT_VERSION) {
    return { ok: false, error: `contractVersion must be "${CONTRACT_VERSION}"` };
  }
  const revision = getOwn(input, "revision");
  if (typeof revision !== "string" || !COMMIT_SHA_PATTERN.test(revision)) {
    return { ok: false, error: "revision must be a 40-char lowercase hex commit SHA" };
  }
  const rawUpserts = getOwn(input, "upserts");
  const rawRemoved = getOwn(input, "removedSlugs");
  if (!Array.isArray(rawUpserts) || !Array.isArray(rawRemoved)) {
    return { ok: false, error: "upserts and removedSlugs must be arrays" };
  }
  const totalCount = rawUpserts.length + rawRemoved.length;
  if (totalCount === 0 || totalCount > MAX_BATCH_OPERATIONS) {
    return {
      ok: false,
      error: `batch must contain between 1 and ${MAX_BATCH_OPERATIONS} total operations`,
    };
  }

  const seenSlugs = new Set<string>();
  const upserts: CatalogEntry[] = [];
  for (const rawEntry of rawUpserts) {
    const parsedEntry = parseCatalogEntry(rawEntry);
    if (!parsedEntry.ok) {
      return parsedEntry;
    }
    if (seenSlugs.has(parsedEntry.value.slug)) {
      return { ok: false, error: `duplicate slug "${parsedEntry.value.slug}" in upserts` };
    }
    seenSlugs.add(parsedEntry.value.slug);
    upserts.push(parsedEntry.value);
  }

  const removedSlugs: EntrySlug[] = [];
  for (const rawSlug of rawRemoved) {
    const parsedSlug = parseEntrySlug(rawSlug);
    if (!parsedSlug.ok) {
      return parsedSlug;
    }
    if (seenSlugs.has(parsedSlug.value)) {
      return {
        ok: false,
        error: `duplicate or overlapping slug "${parsedSlug.value}" in sync batch`,
      };
    }
    seenSlugs.add(parsedSlug.value);
    removedSlugs.push(parsedSlug.value);
  }

  return {
    ok: true,
    value: {
      contractVersion: CONTRACT_VERSION,
      revision,
      upserts,
      removedSlugs,
    },
  };
}
