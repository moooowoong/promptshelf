export type EntrySlug = string & { readonly __brand: "EntrySlug" };
export type YearMonthStamp = string & { readonly __brand: "YearMonthStamp" };

export type ParseResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: string };

export type SocialPlatform = "threads" | "instagram";
export type BenchmarkModelFamily = "chatgpt" | "gemini" | "grok" | "kimi";
export type BenchmarkTrack = "image-edit" | "image-generation" | "prompt-architect";
export type BenchmarkSurface = "web-session" | "app-session";

export interface BenchmarkFairnessLock {
  readonly baseSampleId: EntrySlug;
  readonly firstPassConfirmed: true;
  readonly noPostEditConfirmed: true;
  readonly executionSurface: BenchmarkSurface;
  readonly testedYearMonth: YearMonthStamp;
}

export type ModelBenchmarkRun =
  | {
      readonly track: "image-edit";
      readonly modelFamily: BenchmarkModelFamily;
      readonly modelLabel: string;
      readonly outputAssetUrl: string;
      readonly fairness: BenchmarkFairnessLock;
    }
  | {
      readonly track: "image-generation";
      readonly modelFamily: BenchmarkModelFamily;
      readonly modelLabel: string;
      readonly outputAssetUrl: string;
      readonly fairness: BenchmarkFairnessLock;
    }
  | {
      readonly track: "prompt-architect";
      readonly modelFamily: BenchmarkModelFamily;
      readonly modelLabel: string;
      readonly structuredNotes: readonly [string, ...string[]];
      readonly fairness: BenchmarkFairnessLock;
    };

export type PortraitModelBenchmarkRun = Exclude<
  ModelBenchmarkRun,
  { readonly track: "image-generation" }
>;

export interface ExternalReferenceMedia {
  readonly baseSampleId: EntrySlug;
  readonly beforeAssetUrl?: string;
}

export interface TemplateVariable {
  readonly key: string;
  readonly label: string;
  readonly defaultValue?: string;
  readonly allowedValues?: readonly [string, ...string[]];
}

export type SourceAttribution =
  | {
      readonly authorHandle: string;
      readonly sourcePlatform: SocialPlatform;
      readonly sourceUrl: string;
      readonly spdxLicense: "MIT" | "CC0-1.0";
      readonly licenseNote: string;
    }
  | {
      readonly authorHandle: string;
      readonly sourcePlatform: "community";
      readonly sourceUrl?: string;
      readonly spdxLicense: "MIT" | "CC0-1.0";
      readonly licenseNote: string;
    };

export type CatalogEntry =
  | {
      readonly kind: "portrait-retouch";
      readonly slug: EntrySlug;
      readonly title: string;
      readonly summary: string;
      readonly targetModels: readonly [string, ...string[]];
      readonly template: string;
      readonly preservationLocks: readonly [string, ...string[]];
      readonly variables: readonly TemplateVariable[];
      readonly tags: readonly string[];
      readonly attribution: SourceAttribution;
      readonly referenceMedia?: ExternalReferenceMedia;
      readonly modelRuns?: readonly [PortraitModelBenchmarkRun, ...PortraitModelBenchmarkRun[]];
    }
  | {
      readonly kind: "general-prompt";
      readonly slug: EntrySlug;
      readonly title: string;
      readonly summary: string;
      readonly targetModels: readonly [string, ...string[]];
      readonly template: string;
      readonly variables: readonly TemplateVariable[];
      readonly tags: readonly string[];
      readonly attribution: SourceAttribution;
      readonly referenceMedia?: ExternalReferenceMedia;
      readonly modelRuns?: readonly [ModelBenchmarkRun, ...ModelBenchmarkRun[]];
    }
  | {
      readonly kind: "agent-skill";
      readonly slug: EntrySlug;
      readonly title: string;
      readonly summary: string;
      readonly instructions: string;
      readonly triggers: readonly [string, ...string[]];
      readonly tags: readonly string[];
      readonly attribution: SourceAttribution;
    };
