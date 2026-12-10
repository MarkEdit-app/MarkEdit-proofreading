import type { LintConfig } from 'harper.js';
import type { MarkEdit } from 'markedit-api';

const settingsKey = 'extension.markeditProofreading';

export type LintPreset = 'strict' | 'standard' | 'relaxed';

// Names match harper.js's `Dialect` enum keys. Kept as strings so this module stays free of the
// harper.js runtime import; lint.ts maps them to the enum.
export type DialectName = 'American' | 'British' | 'Australian' | 'Canadian' | 'Indian';

const dialectNames: readonly string[] = ['American', 'British', 'Australian', 'Canadian', 'Indian'] satisfies DialectName[];

// English regions Harper has no dialect for map to the closest spelling convention
const dialectByRegion: Readonly<Record<string, DialectName>> = {
  US: 'American',
  AU: 'Australian',
  GB: 'British',
  NZ: 'British',
  IE: 'British',
  CA: 'Canadian',
  IN: 'Indian',
};

type JSONObject = MarkEdit['userSettings'];
type JSONValue = JSONObject[string];

export interface ProofreadingSettings {
  autoLintDelay: number;
  lintPreset: LintPreset;
  lintRuleOverrides: LintConfig;
  disabledLintKinds: string[];
  addToDict: boolean;
  isolateEnglish: boolean;
  dialect: DialectName;
}

// `locale` is a BCP 47 tag such as `navigator.language`; it picks the dialect when none is configured
export function getProofreadingSettings(userSettings: JSONObject | undefined, locale?: string): ProofreadingSettings {
  const localeDialect = dialectFromLocale(locale);
  const defaults: ProofreadingSettings = {
    autoLintDelay: 1000,
    lintPreset: 'strict',
    lintRuleOverrides: {},
    disabledLintKinds: [],
    addToDict: true,
    isolateEnglish: false,
    dialect: localeDialect,
  };

  const root = asObject(userSettings);
  const raw = asObject(root?.[settingsKey]);
  if (!raw) {
    return defaults;
  }

  const lintPreset = parseLintPreset(raw.lintPreset);
  const autoLintDelay = parseAutoLintDelay(raw.autoLintDelay);

  const lintRuleOverrides = Object.fromEntries(
    Object.entries(asObject(raw.lintRuleOverrides) ?? {}).filter(([, value]) => isLintRuleValue(value)),
  ) as LintConfig;

  const disabledLintKinds = parseStringArray(raw.disabledLintKinds);
  const addToDict = raw.addToDict !== false;
  const isolateEnglish = raw.isolateEnglish === true;
  const dialect = parseDialect(raw.dialect, localeDialect);

  return { autoLintDelay, lintPreset, lintRuleOverrides, disabledLintKinds, addToDict, isolateEnglish, dialect };
}

function parseLintPreset(value: JSONValue): LintPreset {
  if (value === 'strict' || value === 'standard' || value === 'relaxed') {
    return value;
  }

  return 'strict';
}

function parseAutoLintDelay(value: JSONValue): number {
  if (typeof value === 'number' && (value === -1 || value > 0)) {
    return value;
  }

  return 1000;
}

export function dialectFromLocale(locale: string | undefined): DialectName {
  const [language, ...subtags] = (locale ?? '').split(/[-_]/);
  if (language.toLowerCase() !== 'en') {
    return 'American';
  }

  // The region is the first two-letter subtag; a single-letter subtag starts extensions
  for (const subtag of subtags) {
    if (subtag.length === 1) {
      break;
    }

    if (subtag.length === 2) {
      return dialectByRegion[subtag.toUpperCase()] ?? 'American';
    }
  }

  return 'American';
}

function parseDialect(value: JSONValue, fallback: DialectName): DialectName {
  if (typeof value === 'string' && dialectNames.includes(value)) {
    return value as DialectName;
  }

  return fallback;
}

function asObject(value: JSONValue | undefined): JSONObject | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return undefined;
  }

  return value as JSONObject;
}

function isLintRuleValue(value: JSONValue): value is boolean | null {
  return typeof value === 'boolean' || value === null;
}

function parseStringArray(value: JSONValue): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is string => typeof item === 'string');
}
