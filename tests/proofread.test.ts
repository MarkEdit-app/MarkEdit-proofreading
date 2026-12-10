import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EditorState } from '@codemirror/state';
import type { TransactionSpec } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import type { Lint } from 'harper.js';
import { diagnosticsField, setDiagnosticsEffect } from '../src/decoration';
import { clickTooltipField, setClickTooltip } from '../src/tooltip';
import { ignoredLintsField, ignoreAll, proofread, resetIgnoredProblems } from '../src/proofread';
import { lint, ignoreAllLints } from '../src/lint';

const ignoredJSON = '{"context_hashes":[123]}';

vi.mock('../src/lint', () => ({
  lint: vi.fn(),
  ignoreAllLints: vi.fn(),
  shouldAddToDict: false,
  addToDictionary: vi.fn(),
}));

function createView() {
  const diagnostic = {
    from: 8, to: 11, lintKind: 'Typo', title: 'Typo',
    messageHtml: '<p>Typo</p>', problemText: 'teh', actions: [],
  };
  let state = EditorState.create({
    doc: 'This is teh sentence.',
    extensions: [diagnosticsField, ignoredLintsField, clickTooltipField],
  }).update({
    effects: [setDiagnosticsEffect.of([diagnostic]), setClickTooltip.of(diagnostic)],
  }).state;
  const view = {
    get state() { return state; },
    dispatch: vi.fn((spec: TransactionSpec) => { state = state.update(spec).state; }),
  };
  return view as unknown as EditorView;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(lint).mockResolvedValue([]);
  vi.mocked(ignoreAllLints).mockResolvedValue(ignoredJSON);
});

describe('proofreading actions', () => {
  it('scopes ignores to the editor state, closes the tooltip, and resets before proofreading', async () => {
    const view = createView();
    const other = createView();
    await ignoreAll(view);

    expect(ignoreAllLints).toHaveBeenCalledWith(view.state.doc.toString(), undefined);
    expect(view.state.field(ignoredLintsField).json).toBe(ignoredJSON);
    expect(other.state.field(ignoredLintsField).json).toBeUndefined();
    expect(view.state.field(diagnosticsField).diagnostics).toEqual([]);
    expect(view.state.field(clickTooltipField)).toBeNull();

    await proofread(view);
    expect(lint).toHaveBeenLastCalledWith(view.state.doc.toString(), ignoredJSON);
    await resetIgnoredProblems(view);
    expect(view.state.field(ignoredLintsField).json).toBeUndefined();
    expect(lint).toHaveBeenLastCalledWith(view.state.doc.toString(), undefined);
  });

  it('does not apply a lint result that was started before Ignore All', async () => {
    let finish!: (lints: Lint[]) => void;
    vi.mocked(lint).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    const view = createView();
    const pending = proofread(view);
    await ignoreAll(view);
    vi.mocked(view.dispatch).mockClear();
    finish([]);
    await pending;
    expect(view.dispatch).not.toHaveBeenCalled();
  });

  it.each(['edit', 'reset'] as const)('discards an Ignore All result after a document %s', async action => {
    let finish!: (ignored: string) => void;
    vi.mocked(ignoreAllLints).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    const view = createView();
    const pending = ignoreAll(view);
    if (action === 'edit') {
      view.dispatch({ changes: { from: 0, insert: 'Updated: ' } });
    } else {
      await resetIgnoredProblems(view);
    }
    vi.mocked(view.dispatch).mockClear();
    finish(ignoredJSON);
    await pending;
    expect(view.dispatch).not.toHaveBeenCalled();
    expect(view.state.field(ignoredLintsField).json).toBeUndefined();
  });

  it('reports ignore failures without dismissing diagnostics', async () => {
    const error = new Error('Harper failed');
    vi.mocked(ignoreAllLints).mockRejectedValueOnce(error);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const view = createView();
      await ignoreAll(view);
      expect(view.state.field(diagnosticsField).diagnostics).toHaveLength(1);
      expect(view.state.field(ignoredLintsField).json).toBeUndefined();
      expect(warn).toHaveBeenCalledWith('[MarkEdit-proofreading] Failed to ignore problems.', error);
    } finally {
      warn.mockRestore();
    }
  });
});
