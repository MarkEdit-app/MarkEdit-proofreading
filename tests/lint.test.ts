import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LocalLinter } from 'harper.js';
import { binary } from 'harper.js/binary';

const settings = vi.hoisted(() => ({
  isolateEnglish: false,
  disabledLintKinds: new Array<string>(),
}));

vi.mock('markedit-api', () => ({
  MarkEdit: { userSettings: { 'extension.markeditProofreading': settings } },
}));

vi.mock('../src/dict', () => ({
  loadWords: vi.fn().mockResolvedValue([]),
  saveWords: vi.fn().mockResolvedValue(undefined),
}));

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  settings.isolateEnglish = false;
  settings.disabledLintKinds = [];
});

describe('document linting', () => {
  it('ignores overlapping findings without leaking between concurrent document requests', async () => {
    const { lint, ignoreAllLints } = await import('../src/lint');
    const { saveWords } = await import('../src/dict');
    const text = 'This is teh sentence. No longer I work there.';
    const original = await lint(text);
    expect(original.map(lint => lint.lint_kind())).toEqual(['Typo', 'WordOrder']);

    const ignored = await ignoreAllLints(text);
    const results = await Promise.all([lint(text, ignored), lint(text), lint(text, ignored)]);
    expect(results.map(lints => lints.map(lint => lint.lint_kind()))).toEqual([
      [], ['Typo', 'WordOrder'], [],
    ]);
    expect(saveWords).not.toHaveBeenCalled();

    await expect(lint(text, 'invalid JSON')).rejects.toBeDefined();
    expect(await lint(text)).toHaveLength(original.length);
  });

  it('does not ignore disabled kinds', async () => {
    settings.disabledLintKinds = ['WordOrder'];
    const { lint, ignoreAllLints } = await import('../src/lint');
    const text = 'This is teh sentence. No longer I work there.';
    expect((await lint(text)).map(lint => lint.lint_kind())).toEqual(['Typo']);

    const ignored = await ignoreAllLints(text);
    const unfiltered = new LocalLinter({ binary });
    try {
      await unfiltered.importIgnoredLints(ignored);
      expect((await unfiltered.lint(text)).map(lint => lint.lint_kind())).toEqual(['WordOrder']);
    } finally {
      await unfiltered.dispose();
    }
  });

  it('applies English isolation to proofreading and Ignore All while retaining source offsets', async () => {
    settings.isolateEnglish = true;
    const { lint, ignoreAllLints } = await import('../src/lint');
    const text = '\u{1F600} Ceci est une phrase fran\u00e7aise avec plusieurs mots.\n\nThis is a simple English sentence with teh spelling mistake in the middle.';
    const lints = await lint(text);
    expect(lints.map(lint => lint.get_problem_text())).toEqual(['teh']);
    const span = lints[0].span();
    expect(text.slice(span.start, span.end)).toBe('teh');

    const ignored = await ignoreAllLints(text);
    expect(await lint(text, ignored)).toEqual([]);
    const unfiltered = new LocalLinter({ binary });
    try {
      await unfiltered.importIgnoredLints(ignored);
      const remaining = (await unfiltered.lint(text)).map(lint => lint.get_problem_text());
      expect(remaining).toContain('fran\u00e7aise');
      expect(remaining).not.toContain('teh');
    } finally {
      await unfiltered.dispose();
    }
  });
});
