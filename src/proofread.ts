import { StateEffect, StateField } from '@codemirror/state';
import { ViewPlugin } from '@codemirror/view';
import type { EditorView } from '@codemirror/view';
import { lint, ignoreAllLints } from './lint';
import { lintToDiagnostic, setDiagnosticsEffect } from './decoration';
import { setClickTooltip } from './tooltip';

const setIgnoredLintsEffect = StateEffect.define<string | undefined>();
const closedViews = new WeakSet<EditorView>();

export const ignoredLintsField = StateField.define<{ json?: string }>({
  create: () => ({}),
  update(value, tr) {
    for (const effect of tr.effects) {
      if (effect.is(setIgnoredLintsEffect)) {
        return { json: effect.value };
      }
    }
    return value;
  },
});

export const proofreadingLifecycle = ViewPlugin.define(view => {
  closedViews.delete(view);
  return {
    destroy() {
      closedViews.add(view);
    },
  };
});

export async function proofread(view: EditorView, extraEffects: StateEffect<unknown>[] = []): Promise<void> {
  const doc = view.state.doc;
  const ignored = view.state.field(ignoredLintsField);

  try {
    const lints = await lint(doc.toString(), ignored.json);
    if (closedViews.has(view) || view.state.doc !== doc || view.state.field(ignoredLintsField) !== ignored) {
      return;
    }

    view.dispatch({ effects: [setDiagnosticsEffect.of(lints.map(lintToDiagnostic)), ...extraEffects] });
  } catch (error) {
    console.warn('[MarkEdit-proofreading] Failed to proofread document.', error);
  }
}

export async function ignoreAll(view: EditorView, extraEffects: StateEffect<unknown>[] = []): Promise<void> {
  const doc = view.state.doc;
  // A fresh state object invalidates lint results and ignore requests already in flight.
  view.dispatch({ effects: setIgnoredLintsEffect.of(view.state.field(ignoredLintsField).json) });
  const ignored = view.state.field(ignoredLintsField);

  try {
    const json = await ignoreAllLints(doc.toString(), ignored.json);
    if (closedViews.has(view) || view.state.doc !== doc || view.state.field(ignoredLintsField) !== ignored) {
      return;
    }

    view.dispatch({
      effects: [
        setIgnoredLintsEffect.of(json),
        setDiagnosticsEffect.of([]),
        setClickTooltip.of(null),
        ...extraEffects,
      ],
    });
  } catch (error) {
    console.warn('[MarkEdit-proofreading] Failed to ignore problems.', error);
  }
}

export async function resetIgnoredProblems(view: EditorView): Promise<void> {
  view.dispatch({ effects: [setIgnoredLintsEffect.of(undefined), setClickTooltip.of(null)] });
  await proofread(view);
}
