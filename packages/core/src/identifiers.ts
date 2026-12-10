import type { EntrySlug, ParseResult, YearMonthStamp } from "./types.ts";

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const YEAR_MONTH_PATTERN = /^(20[2-9][0-9])-(0[1-9]|1[0-2])$/;

export function parseEntrySlug(input: unknown): ParseResult<EntrySlug> {
  if (typeof input !== "string") {
    return { ok: false, error: "slug must be a string" };
  }
  if (input.length < 3 || input.length > 64 || !SLUG_PATTERN.test(input)) {
    return {
      ok: false,
      error: "slug must match /^[a-z0-9]+(?:-[a-z0-9]+)*$/ and be 3..64 chars",
    };
  }
  return { ok: true, value: input as EntrySlug };
}

export function parseYearMonthStamp(input: unknown): ParseResult<YearMonthStamp> {
  if (typeof input !== "string" || !YEAR_MONTH_PATTERN.test(input)) {
    return {
      ok: false,
      error: "testedYearMonth must match YYYY-MM between 2020-01 and 2099-12",
    };
  }
  return { ok: true, value: input as YearMonthStamp };
}
