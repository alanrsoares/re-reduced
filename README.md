<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/hero-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./assets/hero-light.svg" />
  <img alt="re-reduced — Signal-backed state and effect containers for React and Preact" src="./assets/hero-light.svg" width="100%" />
</picture>

<p align="center">
  <a href="https://alanrsoares.github.io/re-reduced/"><strong>Documentation</strong></a> ·
  <a href="https://alanrsoares.github.io/re-reduced/docs/getting-started">Getting Started</a> ·
  <a href="https://alanrsoares.github.io/re-reduced/docs/render-inspector">Live Render Inspector</a> ·
  <a href="https://alanrsoares.github.io/re-reduced/docs/benchmarks">Benchmarks</a>
</p>

---

**re-reduced** is a typed, signal-backed state and effect container for component-scoped logic in React and Preact.

Reach for it when a feature outgrows `useReducer` and `useEffect`, doesn't belong in a global store, and shouldn't fight your server-state cache. A Container Definition owns your **state transitions**, **derivations**, and **effect intent** — while leaving server data to TanStack Query (or whatever data layer you already use).

> **v2 is a ground-up rewrite** published under the `@re-reduced/*` scope. The original Redux/redux-saga helper (v1) is frozen and remains available as `re-reduced@2`.

## Why re-reduced

- **Fine-grained by construction.** Every top-level state key lives in its own signal. Actions return only the keys they change (`O(changed keys)`), and components re-render only when the slice they read actually updates — no `...state` spreads, no memo gymnastics.
- **Inferred end to end.** Define state, actions, derivations, and reactions in one `defineContainer` call. Payloads, derived values, and effect-interpreter registries are inferred with zero `any` and zero manual type arguments.
- **Effects as data, not middleware.** Reactions emit plain-data Effect Intents (`query`, `timeout`, `storageSet`, or your own). Adapters execute the I/O and feed results back as typed actions — keeping your core pure, portable, and trivial to test without a DOM.
- **Local-first, liftable, multi-renderer.** Start scoped to a single component with `useContainer`, lift to a subtree with `createContainerContext` when siblings need it, and run the exact same Container Definition in React, Preact, or headless scripts.

## Install

```bash
# React
bun add @re-reduced/react

# Preact
bun add @re-reduced/preact
```

## Quick look

```tsx
import { defineContainer, useContainer, useSelect } from "@re-reduced/react";

const counter = defineContainer("counter", {
  state: { count: 0 },
  actions: (on) => ({
    increment: on((s) => ({ count: s.count + 1 })),
    add: on<number>((s, n) => ({ count: s.count + n })),
  }),
  derive: ($) => ({
    isEven: () => $.count.value % 2 === 0,
  }),
});

function Counter() {
  const store = useContainer(counter);
  const count = useSelect(store, (s) => s.count.value);
  const isEven = useSelect(store, (_s, d) => d.isEven.value);

  return (
    <button type="button" onClick={() => store.actions.add(1)}>
      {count} ({isEven ? "even" : "odd"})
    </button>
  );
}
```

Explore the full guide at **[alanrsoares.github.io/re-reduced](https://alanrsoares.github.io/re-reduced/)**, or run the docs locally with `bun run docs`.

## Packages

| Package                    | Role                                                                                                           |
| -------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `@re-reduced/core`         | Framework-agnostic Container Definitions, signal-backed Store, and built-in intents                            |
| `@re-reduced/signals`      | Zero-dependency push-pull signal engine                                                                        |
| `@re-reduced/react`        | React 18+ adapter (`useContainer`, `useSelect`, `useStoreValues`, `useWatch`, context)                         |
| `@re-reduced/preact`       | Preact adapter (`useContainer`, `useSelect`, `useWatch`, context)                                              |
| `@re-reduced/adapter-kit`  | Renderer-agnostic `query` and `mutate` effect interpreters (e.g. TanStack Query)                               |
| `@re-reduced/form`         | Typed form containers with Standard Schema (Zod) validation, React/Preact hooks, and `@onrails/result` interop |
| `@re-reduced/biome-plugin` | Biome lint rules catching type-blind pitfalls like unstable selectors                                          |
| `re-reduced`               | **Frozen v1** (Redux / redux-saga helper)                                                                      |

## Examples

- [`examples/react-todo`](./examples/react-todo) — React TODO app
- [`examples/preact-todo`](./examples/preact-todo) — Preact TODO app sharing the exact same Container Definition
- [`examples/render-inspector`](./examples/render-inspector) — Conway's Game of Life comparing `re-reduced` against `useReducer` + Context side by side

## Develop

This repository is a Bun workspaces monorepo:

```bash
bun install
bun run docs    # start the local documentation site
bun run check   # build, lint, typecheck, tests and packaging: the same gate as CI
```

[`AGENTS.md`](./AGENTS.md) has the rules for contributors.

## License

MIT
