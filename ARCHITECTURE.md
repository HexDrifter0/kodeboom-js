# Architecture

## Files

- `src/levels.ts`: the 13 levels. Each has lesson text, a "break" stage (starter code + a check that the learner caused the expected error) and a "fix" stage (goal check on console output / fake DOM).
- `src/exec-worker.ts`: built separately (`vite.worker.config.ts`) to `dist/exec-worker.js`. Runs code with the `AsyncFunction` constructor inside a fresh Worker, with a fake console, fake `document` (from `sandbox-core.ts`), mocked `fetch`, and `unhandledrejection` capture. Posts back logs, the error and a DOM snapshot.
- `src/sandbox-core.ts`: `FakeDom` / `FakeElement`, `STYLE_WHITELIST`, `buildSource`, and `hasAssignInIf` (static check for `if (x = ...)`).
- `src/runner.ts`: one Worker per run, 2 s timeout via `terminate()`, replays clicks on the snapshot into the worker with a 1.5 s timeout.
- `src/errors.ts`: `friendly()` maps real engine messages (Chrome, Firefox, Safari wordings) to a friendly title, explanation and hint; `lineFromStack()` finds the learner's line.
- `src/progress.ts`: localStorage state, export, sanitized import.
- `src/theme.ts`, `src/theme.css`, `public/theme-boot.js`: the shared Kodeboom theme system (same as the hub).
- `src/main.ts`: UI. Plain `<textarea>` with a line gutter (no heavy editor), all DOM via `createElement` / `textContent`.

## Security model

| Layer | What it does |
| --- | --- |
| Worker isolation | Learner code has no `window`, no real DOM, no cookies, no page storage. |
| Worker CSP | `script-src 'self' 'unsafe-eval'; connect-src 'none'`: eval allowed, network blocked. |
| Page CSP | `default-src 'none'`, no `unsafe-*`, `frame-ancestors 'none'`. |
| Rendering | Snapshots rendered with `textContent` and whitelisted style properties only. |
| Timeouts | 2 s per run, 1.5 s per click; the Worker is terminated. |
| Import | Progress JSON is validated and unknown keys dropped. |

`test/headers.test.ts` fails CI if either CSP loosens.

## Tests

`test/harness.ts` runs the worker logic in Node. `test/levels.test.ts` proves every level's break step really breaks and every reference fix passes. `test/errors.test.ts` covers the friendly messages across engine wordings.
