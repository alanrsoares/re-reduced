# @re-reduced/core

## 0.4.2

### Patch Changes

- 2b80a2f: Support projects that use `exactOptionalPropertyTypes`. These optional fields accept an explicit `undefined` in the types now, as they always did at run time:
  
  - `init` of `createContainer` and `useContainer`
  - `onError` of `QueryIntent`
  - `onSuccess`, `onError` and `invalidates` of `MutationIntent`
  - `debounceMs` and `onCancel` of `FormValidateAsyncIntent`, and `debounceMs` of `formValidateAsync`
  
  Nothing changes in a project that does not use that option.
  
  In a project that uses it, code that takes a whole intent must now allow for `undefined` in these fields. You can get a new type error in a type of your own, after `"onError" in intent`, or with `Required<QueryIntent>`. The old types did not show that the value can be `undefined`.
- 787b87c: Add the MIT `LICENSE` file to the package.
- Updated dependencies [787b87c]
- Updated dependencies [0cc6bf7]
  - @re-reduced/signals@0.2.1

## 0.4.1

### Patch Changes

- 3f63b6f: `store.select` accepts an optional `equals` argument. While the next value is equal, the signal keeps its previous reference and does not notify. React's `useSelect` now uses it, so an equal object no longer wakes the component at all.

## 0.4.0

### Minor Changes

- dbb0209: Add `store.get(key)` and `store.onAction(listener)`, `fx.onMount`, `createTestStore` and a `shallow` equality helper to core. Add `storageRemove`, `makeStorageRemoveInterpreter` and `readStored` for storage. `useSelect` takes an optional `equals` argument in the React adapter. The storage interpreters no longer throw when storage is unavailable or the value cannot be serialized.

## 0.3.2

### Patch Changes

- dddefa0: Fix published packages still resolving `main`/`types`/`exports` to `src/*.ts` instead of the built `dist/` output. npm does not apply `publishConfig` field promotion on this toolchain (verified: plain `npm pack` left `main`/`types`/`exports` untouched), so every published tarball shipped pointing at raw TypeScript source. This broke consumers with strict tsconfig settings (e.g. `noUncheckedIndexedAccess`), which ended up type-checking this library's internals against their own compiler flags. Added a `prepack`/`postpack` script pair that swaps `publishConfig` values into the real fields only for the packed tarball, then restores the dev-facing (`src`) values afterward so in-repo workspace resolution is unaffected. Also fixed the `publishConfig` values themselves, which pointed at nonexistent `dist/index.js`/`dist/index.d.ts` — `tsdown`'s actual output is `dist/index.cjs`/`dist/index.mjs`/`dist/index.d.cts`/`dist/index.d.mts`.

## 0.3.1

### Patch Changes

- f8ff304: Fix published packages being unusable outside this monorepo: `@re-reduced/core`, `@re-reduced/react`, `@re-reduced/preact`, and `@re-reduced/adapter-kit` all declared their internal dependency using the bun/pnpm-only `workspace:*` protocol. Changesets does not rewrite this range at publish time, so every published tarball shipped `workspace:*` verbatim, which `npm install`/`bun add` cannot resolve outside this repo. Replaced with real semver ranges (`^0.3.0`, `^0.2.0`), which bun still resolves to the local workspace package during development.

## 0.3.0

### Minor Changes

- 96a32eb: O(1) dispatch via a state mirror, and partial-return action handlers.

  Handlers now return only the keys that changed (`Partial<S>`, merged into state) —
  a one-field update is `(s) => ({ count: s.count + 1 })`, no `...s` spread. `state`
  is passed read-only. The store keeps a plain-object mirror of state in sync with
  the signals, so dispatch is O(changed keys) instead of O(fields): a one-field bump
  is flat regardless of container size (~23× faster at 64 fields). Full-`S` returns
  still type-check, so existing handlers keep working. See ADR-0010.

## 0.2.0

### Minor Changes

- b52057b: Initial v2 release: signal-backed, functional, component-scoped state container
  with React and Preact adapters, plus a Biome plugin for the container API.

### Patch Changes

- Updated dependencies [b52057b]
  - @re-reduced/signals@0.2.0
