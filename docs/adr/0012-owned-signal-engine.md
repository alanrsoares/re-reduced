# Owned zero-dependency signal engine in `@re-reduced/signals`

Replace `@preact/signals-core` inside `@re-reduced/signals` with a tailor-made,
zero-dependency push-pull signal engine, and switch `@re-reduced/preact` to
hook-based fine-grained subscriptions (dropping `@preact/signals` as well).

## Context

ADR-0001 introduced `@re-reduced/signals` as a façade over `@preact/signals-core`
with only four primitives: `signal`, `computed`, `effect`, and `batch`.

In practice:

- Every React and headless user had to install `@preact/signals-core` alongside
  `@re-reduced/react` / `@re-reduced/core`.
- `@preact/signals-core`'s `.subscribe(cb)` invokes `cb` synchronously on
  subscribe, which clashed with React's `useSyncExternalStore` and forced
  workarounds in both `useSelect` and `useStoreValues`.
- The only reason to keep `@preact/signals-core` was Preact's native JSX text-node
  fast path via `@preact/signals`, which is narrow compared to making the entire
  `@re-reduced/*` stack zero-dependency.

## Decision

- Implement a compact, glitch-free push-pull reactive graph directly in
  `@re-reduced/signals` with zero runtime dependencies:
  - **Versioned push-pull**: `signal` writes increment a global epoch and mark
    downstream `computed` nodes dirty / schedule `effect` nodes; `computed`
    re-evaluates lazily on read and bails out via `Object.is` when unchanged.
  - **Glitch-free diamonds**: `batch` defers effect/subscriber flushing until the
    outermost batch finishes, and `computed` verifies upstream versions before
    recomputing.
  - **Dynamic dependency tracking**: each evaluation reconciles its dependency
    set so unreachable branches unsubscribe automatically.
  - **Change-only `subscribe(cb)`**: fires only when the signal's value actually
    changes, never synchronously on subscribe — matching `useSyncExternalStore`
    semantics directly.
  - **Cycle detection**: reading a `computed` currently being evaluated throws a
    descriptive error.
- Update `@re-reduced/preact` to subscribe to `store.select(...)` via Preact
  hooks (`useReducer` + `useEffect`), preserving fine-grained per-component
  bail-out with zero dependency on `@preact/signals`.
- Simplify `@re-reduced/react` where workarounds for immediate-fire `subscribe`
  are no longer needed.

## Consequences

- `@re-reduced/signals`, `@re-reduced/core`, `@re-reduced/react`, and
  `@re-reduced/preact` ship with **zero third-party runtime dependencies**
  (aside from the framework peer dependency `react` / `preact`).
- `bun add @re-reduced/react` and `bun add @re-reduced/preact` become single-package
  installs.
- Preact loses direct `{store.$state.x}` JSX text-node binding without `useSelect`;
  components read slices via `useSelect` (same fine-grained component bail-out
  as React).
- Supersedes ADR-0001's default `@preact/signals-core` engine choice while keeping
  the `@re-reduced/signals` façade boundary intact.
