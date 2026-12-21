# Kodeboom JS

**Aprende JavaScript rompiéndolo.** 12 niveles + un proyecto final. Gratis, sin cuentas, en tu navegador.

Live: https://kodeboom-js.pages.dev · Roadmap: https://kodeboom.pages.dev

Every level has two steps:

1. **Rómpelo 💥:** you get working code and a challenge to break it in a specific way. The real JavaScript error is caught and explained "de colega a colega", with the raw error next to it so you learn to read it.
2. **Arréglalo 🔧:** you fix it and hit a goal that is checked automatically.

Levels: console.log, let/const, types, if/else, loops, functions, arrays, objects, scope, DOM, events, async/await, and the final project **Boom Clicker**.

## How the sandbox works

Learner code never runs on the page. Each run spins up a fresh module Web Worker (`/exec-worker.js`) with a fake `console`, a fake DOM and a mocked `fetch`. The page only renders snapshots of that fake DOM using `textContent` and a whitelist of CSS properties. Infinite loops are killed with `worker.terminate()` after 2 s.

`'unsafe-eval'` is allowed **only** in the worker's own CSP, which also sets `connect-src 'none'`. The page CSP has no `unsafe-*` at all.

Some bugs throw nothing (`if (x = 5)`), so a static check catches them and explains them too.

Progress is stored in localStorage (`kodeboom-js:v1`) and can be exported/imported as JSON (sanitized on import).

## Run it

```bash
bun install
bun run dev
bun run check   # typecheck + 120+ tests + build
```

See [ARCHITECTURE.md](ARCHITECTURE.md). MIT licence. Made by [HexDrifter](https://hexdrifter.pages.dev).

## Languages

The site is available in Español, English, Português (BR), Français, Deutsch and Italiano. It picks your browser language and remembers your choice. Add `?lang=en` (or pt, fr, de, it) to any link to force one.
