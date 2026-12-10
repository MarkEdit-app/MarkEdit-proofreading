# MarkEdit-proofreading

[MarkEdit](https://github.com/MarkEdit-app/MarkEdit) grammar checker based on [Harper](https://writewithharper.com/).

<img src="./screenshots/01.png" width="640" title="Suggestion Card">

<img src="./screenshots/02.png" width="640" title="Review Problems">

## Installation

Install this extension from the [MarkEdit Extension Registry](https://markedit-app.github.io/extensions/#markedit-proofreading).

## Configuration

This extension provides three presets to control how aggressively Harper checks your writing. Each preset disables specific [rules](https://writewithharper.com/docs/rules) via [`setLintConfig`](https://writewithharper.com/docs/harperjs/configurerules) and filters by lint kind as a safety net:

- `"strict"` (default): All Harper rules are active
- `"standard"`: Disables Enhancement, Style, and WordChoice rules
- `"relaxed"`: Also disables Readability, Redundancy, and Repetition rules

You can customize behavior from `settings.json` with the `extension.markeditProofreading` section (see [MarkEdit advanced settings](https://github.com/MarkEdit-app/MarkEdit/wiki/Customization#advanced-settings)):

```json
{
  "extension.markeditProofreading": {
    "autoLintDelay": 1000,
    "addToDict": true,
    "isolateEnglish": false,
    "dialect": "British",
    "lintPreset": "relaxed",
    "lintRuleOverrides": {
      "SpelledNumbers": false,
      "NoOxfordComma": true
    },
    "disabledLintKinds": ["Regionalism"]
  }
}
```

- `autoLintDelay`: Delay in milliseconds before automatic proofreading runs after a document change (default: `1000`). Set to `-1` to disable automatic proofreading entirely (use "Proofread Now" to lint on demand).
- `addToDict`: When `true` (default), clicking "Ignore" on a flagged word also adds it to a personal dictionary so it won't be flagged in future sessions. Set to `false` to disable this behavior.
- `isolateEnglish`: When `true`, skips text Harper considers unlikely to be English (default: `false`). Useful for multilingual documents, but detection is heuristic and may also skip short English passages or passages with many spelling errors. This does not enable proofreading in other languages.
- `dialect`: English dialect for spelling checks and suggestions: `"American"`, `"British"`, `"Australian"`, `"Canadian"`, or `"Indian"`. Defaults to the system language (e.g. `en-AU` uses `"Australian"`, `en-NZ` and `en-IE` use `"British"`), or `"American"` when the system language has no matching dialect.
- `lintPreset`: `"strict"` (default), `"standard"`, or `"relaxed"`.
- `lintRuleOverrides`: Per-rule overrides (`true` / `false` / `null`) applied on top of the preset.
- `disabledLintKinds`: Additional lint kinds to filter out. Available kinds:
  - `Agreement`, `BoundaryError`, `Capitalization`, `Eggcorn`, `Enhancement`
  - `Formatting`, `Grammar`, `Malapropism`, `Miscellaneous`, `Nonstandard`
  - `Punctuation`, `Readability`, `Redundancy`, `Regionalism`, `Repetition`
  - `Spelling`, `Style`, `Typo`, `Usage`, `WordChoice`, `WordOrder`

For a full list of available rule names, see:
https://writewithharper.com/docs/rules

## Ignoring Problems

"Ignore All" in the Proofread menu or Problems sidebar suppresses the current document's eligible findings, including overlapping findings hidden by Harper. It respects the configured preset, disabled kinds, and English-only filtering. Unlike the individual "Ignore" action, it does not add words to the dictionary.

Ignored findings stay suppressed on subsequent proofreading runs in the current document session, but may return if their surrounding context changes. Ignores are not shared with other documents or saved to disk; reopening the document clears them. Use "Reset Ignored Problems" in the Proofread menu to clear the current document's ignores and proofread it again.

## Dictionary

When `addToDict` is enabled (default), clicking "Ignore" on a flagged word also adds it to a personal dictionary stored at `~/Library/Containers/app.cyan.markedit/Data/Documents/proofreading-dict.txt`. Dictionary words are automatically loaded when the extension starts.

## Development

Install dependencies:

```sh
yarn install
```

Lint the codebase with [ESLint](https://eslint.org/):

```sh
yarn lint
```

Run the test suite with [Vitest](https://vitest.dev/):

```sh
yarn test
```

Build the extension (runs lint, tests, then [Vite](https://vite.dev/)):

```sh
yarn build
```

## Contribution

Bug fix pull requests are generally welcome. For feature additions or behavior changes, please open a discussion or issue first so the approach can be agreed upon before any work begins.
