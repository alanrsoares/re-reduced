# @re-reduced/react

## 0.4.3

### Patch Changes

- 2b80a2f: Support projects that use `exactOptionalPropertyTypes`. These optional fields accept an explicit `undefined` in the types now, as they always did at run time:
  
  - `init` of `createContainer` and `useContainer`
  - `onError` of `QueryIntent`
  - `onSuccess`, `onError` and `invalidates` of `MutationIntent`
  - `debounceMs` and `onCancel` of `FormValidateAsyncIntent`, and `debounceMs` of `formValidateAsync`
  
  Nothing changes in a project that does not use that option.
  
  In a project that uses it, code that takes a whole intent must now allow for `undefined` in these fields. You can get a new type error in a type of your own, after `"onError" in intent`, or with `Required<QueryIntent>`. The old types did not show that the value can be `undefined`.
- 787b87c: Add the MIT `LICENSE` file to the package.
- Updated dependencies [2b80a2f]
- Updated dependencies [787b87c]
  - @re-reduced/core@0.4.2

## 0.4.2

### Patch Changes

- d70a493: `useContainer()` / `useStoreValues` now subscribe only to the keys a component rendered, so unread derived values stay lazy, and reads in event handlers no longer cause a re-render.

## 0.4.1

### Patch Changes

- 3f63b6f: `store.select` accepts an optional `equals` argument. While the next value is equal, the signal keeps its previous reference and does not notify. React's `useSelect` now uses it, so an equal object no longer wakes the component at all.
- 3f63b6f: `useContainer()` values no longer stay subscribed to keys read only in an event handler. Such a key costs at most one extra render, then drops out. Use `store.get(key)` in handlers to avoid it.
- Updated dependencies [3f63b6f]
  - @re-reduced/core@0.4.1

## 0.4.0

### Minor Changes

- dbb0209: Add `store.get(key)` and `store.onAction(listener)`, `fx.onMount`, `createTestStore` and a `shallow` equality helper to core. Add `storageRemove`, `makeStorageRemoveInterpreter` and `readStored` for storage. `useSelect` takes an optional `equals` argument in the React adapter. The storage interpreters no longer throw when storage is unavailable or the value cannot be serialized.

### Patch Changes

- Updated dependencies [dbb0209]
  - @re-reduced/core@0.4.0

## 0.3.1

### Patch Changes

- dddefa0: Fix published packages still resolving `main`/`types`/`exports` to `src/*.ts` instead of the built `dist/` output. npm does not apply `publishConfig` field promotion on this toolchain (verified: plain `npm pack` left `main`/`types`/`exports` untouched), so every published tarball shipped pointing at raw TypeScript source. This broke consumers with strict tsconfig settings (e.g. `noUncheckedIndexedAccess`), which ended up type-checking this library's internals against their own compiler flags. Added a `prepack`/`postpack` script pair that swaps `publishConfig` values into the real fields only for the packed tarball, then restores the dev-facing (`src`) values afterward so in-repo workspace resolution is unaffected. Also fixed the `publishConfig` values themselves, which pointed at nonexistent `dist/index.js`/`dist/index.d.ts` — `tsdown`'s actual output is `dist/index.cjs`/`dist/index.mjs`/`dist/index.d.cts`/`dist/index.d.mts`.
- Updated dependencies [dddefa0]
  - @re-reduced/core@0.3.2

## 0.3.0

### Minor Changes

- cfa6f72: Context-bound hooks + destructuring reads (unstated-next ergonomics).

  `createContainerContext` now returns context-bound hooks so consumers never
  thread the store: `Counter.useContainer()` destructures values **and** actions in
  one object (`const { count, increment } = Counter.useContainer()`),
  `Counter.useSelect(sel)` reads one slice, `Counter.useActions()` the action map.
  `Counter.use()` still returns the raw Store.

  New standalone `useStoreValues(store)` returns a proxy over state + derived where
  reading a key during render subscribes the component to **that key only** — the
  per-field bail-out is preserved (destructure the keys you read; don't spread).

### Patch Changes

- f8ff304: Fix published packages being unusable outside this monorepo: `@re-reduced/core`, `@re-reduced/react`, `@re-reduced/preact`, and `@re-reduced/adapter-kit` all declared their internal dependency using the bun/pnpm-only `workspace:*` protocol. Changesets does not rewrite this range at publish time, so every published tarball shipped `workspace:*` verbatim, which `npm install`/`bun add` cannot resolve outside this repo. Replaced with real semver ranges (`^0.3.0`, `^0.2.0`), which bun still resolves to the local workspace package during development.
- Updated dependencies [f8ff304]
  - @re-reduced/core@0.3.1

## 0.2.1

### Patch Changes

- Updated dependencies [96a32eb]
  - @re-reduced/core@0.3.0

## 0.2.0

### Minor Changes

- b52057b: Initial v2 release: signal-backed, functional, component-scoped state container
  with React and Preact adapters, plus a Biome plugin for the container API.

### Patch Changes

- Updated dependencies [b52057b]
  - @re-reduced/core@0.2.0
