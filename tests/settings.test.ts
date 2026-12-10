import { describe, expect, it } from 'vitest';
import { dialectFromLocale, getProofreadingSettings } from '../src/settings';
import { presetDisabledRules } from '../src/rules';
import { presetDisabledKinds } from '../src/kinds';

describe('proofreading settings', () => {
  it('uses strict defaults when no settings are provided', () => {
    const settings = getProofreadingSettings(undefined);

    expect(settings.autoLintDelay).toBe(1000);
    expect(settings.lintPreset).toBe('strict');
    expect(settings.lintRuleOverrides).toEqual({});
    expect(settings.disabledLintKinds).toEqual([]);
    expect(settings.addToDict).toBe(true);
    expect(settings.isolateEnglish).toBe(false);
  });

  it('only enables English isolation for an explicit true value', () => {
    for (const value of [true, false, 'true', 1, null]) {
      expect(getProofreadingSettings({
        'extension.markeditProofreading': { isolateEnglish: value },
      }).isolateEnglish).toBe(value === true);
    }
  });

  it('parses lint preset, per-rule overrides from user settings', () => {
    const settings = getProofreadingSettings({
      'extension.markeditProofreading': {
        lintPreset: 'strict',
        lintRuleOverrides: {
          SpelledNumbers: true,
          NoOxfordComma: false,
          Keep: null,
          InvalidStringValue: 'yes',
        },
        disabledLintKinds: ['Regionalism', 'Enhancement'],
      },
    });

    expect(settings.lintPreset).toBe('strict');
    expect(settings.lintRuleOverrides).toEqual({
      SpelledNumbers: true,
      NoOxfordComma: false,
      Keep: null,
    });
    expect(settings.disabledLintKinds).toEqual(['Regionalism', 'Enhancement']);
  });

  it('filters non-string values from disabledLintKinds', () => {
    const settings = getProofreadingSettings({
      'extension.markeditProofreading': {
        disabledLintKinds: ['Enhancement', 42, true, 'Style'],
      },
    });

    expect(settings.disabledLintKinds).toEqual(['Enhancement', 'Style']);
  });

  it('provides three presets with increasing disabled rule counts', () => {
    const strict = presetDisabledRules('strict');
    const standard = presetDisabledRules('standard');
    const relaxed = presetDisabledRules('relaxed');

    expect(strict).toEqual([]);
    expect(standard.length).toBeGreaterThan(0);
    expect(relaxed.length).toBeGreaterThan(standard.length);

    // relaxed includes all standard rules plus more
    for (const rule of standard) {
      expect(relaxed).toContain(rule);
    }
  });

  it('provides matching disabled kinds for each preset', () => {
    const strict = presetDisabledKinds('strict');
    const standard = presetDisabledKinds('standard');
    const relaxed = presetDisabledKinds('relaxed');

    expect(strict.size).toBe(0);
    expect(standard).toEqual(new Set(['Enhancement', 'Style', 'WordChoice']));
    expect(relaxed).toEqual(new Set(['Enhancement', 'Style', 'WordChoice', 'Readability', 'Redundancy', 'Repetition']));

    // relaxed includes all standard kinds
    for (const kind of standard) {
      expect(relaxed.has(kind)).toBe(true);
    }
  });

  it('falls back to strict for unrecognized preset values', () => {
    const settings = getProofreadingSettings({
      'extension.markeditProofreading': {
        lintPreset: 'unknown',
      },
    });

    expect(settings.lintPreset).toBe('strict');
  });

  it('parses autoLintDelay from user settings', () => {
    const settings = getProofreadingSettings({
      'extension.markeditProofreading': {
        autoLintDelay: 2000,
      },
    });

    expect(settings.autoLintDelay).toBe(2000);
  });

  it('accepts -1 as autoLintDelay to disable automatic proofreading', () => {
    const settings = getProofreadingSettings({
      'extension.markeditProofreading': {
        autoLintDelay: -1,
      },
    });

    expect(settings.autoLintDelay).toBe(-1);
  });

  it('falls back to 1000 for invalid autoLintDelay values', () => {
    expect(getProofreadingSettings({
      'extension.markeditProofreading': { autoLintDelay: 0 },
    }).autoLintDelay).toBe(1000);

    expect(getProofreadingSettings({
      'extension.markeditProofreading': { autoLintDelay: -2 },
    }).autoLintDelay).toBe(1000);

    expect(getProofreadingSettings({
      'extension.markeditProofreading': { autoLintDelay: 'fast' },
    }).autoLintDelay).toBe(1000);
  });

  it('defaults dialect to the system locale', () => {
    expect(getProofreadingSettings(undefined, 'en-AU').dialect).toBe('Australian');

    expect(getProofreadingSettings({
      'extension.markeditProofreading': {},
    }, 'en-GB').dialect).toBe('British');
  });

  it('defaults dialect to American without a usable locale', () => {
    expect(getProofreadingSettings(undefined).dialect).toBe('American');
    expect(getProofreadingSettings(undefined, '').dialect).toBe('American');
  });

  it('parses a supported dialect, overriding the locale', () => {
    for (const dialect of ['American', 'British', 'Australian', 'Canadian', 'Indian']) {
      expect(getProofreadingSettings({
        'extension.markeditProofreading': { dialect },
      }, 'en-NZ').dialect).toBe(dialect);
    }
  });

  it('falls back to the locale dialect for unsupported dialect values', () => {
    for (const dialect of ['australian', 'en-AU', 'Klingon', 2, null]) {
      expect(getProofreadingSettings({
        'extension.markeditProofreading': { dialect },
      }, 'en-CA').dialect).toBe('Canadian');
    }
  });
  it('defaults addToDict to true and allows disabling', () => {
    expect(getProofreadingSettings(undefined).addToDict).toBe(true);

    expect(getProofreadingSettings({
      'extension.markeditProofreading': { addToDict: false },
    }).addToDict).toBe(false);

    expect(getProofreadingSettings({
      'extension.markeditProofreading': { addToDict: true },
    }).addToDict).toBe(true);

    expect(getProofreadingSettings({
      'extension.markeditProofreading': { addToDict: 'yes' },
    }).addToDict).toBe(true);
  });
});

describe('dialectFromLocale', () => {
  it('maps English locales to Harper dialects', () => {
    expect(dialectFromLocale('en-US')).toBe('American');
    expect(dialectFromLocale('en-AU')).toBe('Australian');
    expect(dialectFromLocale('en-GB')).toBe('British');
    expect(dialectFromLocale('en-CA')).toBe('Canadian');
    expect(dialectFromLocale('en-IN')).toBe('Indian');
  });

  it('maps New Zealand and Irish English to British', () => {
    expect(dialectFromLocale('en-NZ')).toBe('British');
    expect(dialectFromLocale('en-IE')).toBe('British');
  });

  it('accepts underscores, lowercase regions and extra subtags', () => {
    expect(dialectFromLocale('en_AU')).toBe('Australian');
    expect(dialectFromLocale('en-gb')).toBe('British');
    expect(dialectFromLocale('en-Latn-AU')).toBe('Australian');
    expect(dialectFromLocale('en-AU-u-ca-gregory')).toBe('Australian');
  });

  it('falls back to American for other or missing locales', () => {
    for (const locale of [undefined, '', 'en', 'en-ZA', 'de-DE', 'fr-CA', 'Klingon']) {
      expect(dialectFromLocale(locale)).toBe('American');
    }
  });
});
