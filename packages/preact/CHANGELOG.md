# @re-reduced/preact

## 0.2.6

### Patch Changes

- 2b80a2f: Support projects that use `exactOptionalPropertyTypes`. These optional fields accept an explicit `undefined` in the types now, as they always did at run time:
  
  - `init` of `createContainer` and `useContainer`
  - `onError` of `QueryIntent`
  - `onSuccess`, `onError` and `invalidates` of `MutationIntent`
  - `debounceMs` and `onCancel` of `FormValidateAsyncIntent`, and `debounceMs` of `formValidateAsync`
  
  Nothing changes in a project that does not use that option.
  
  In a project that uses it, code that takes a whole intent must now allow for `undefined` in these fields. You can get a new type error in a type of your own, after `"onError" in intent`, or with `Required<QueryIntent>`. The old types did not show that the value can be `undefined`.
- 787b87c: Add the MIT `LICENSE` file to the package.
- 0cc6bf7: `useSelect` now subscribes through Preact hooks, and the `@preact/signals` peer dependency is gone (#112). Update to this version together with `@re-reduced/signals` 0.2.1: version 0.2.5 tracks reads through `@preact/signals`, so its components do not re-render with the owned signal engine.
  
  A signal in JSX (`{store.$state.x}`) renders nothing now, and TypeScript does not report it. Read the value with `useSelect`.
- Updated dependencies [2b80a2f]
- Updated dependencies [787b87c]
  - @re-reduced/core@0.4.2

## 0.2.5

### Patch Changes

- 3f63b6f: `useSelect` accepts an optional `equals` argument, like the React package. Pass `shallow` to keep the previous reference when a selector returns an equal object.
- Updated dependencies [3f63b6f]
  - @re-reduced/core@0.4.1

## 0.2.4

### Patch Changes

- Updated dependencies [dbb0209]
  - @re-reduced/core@0.4.0

## 0.2.3

### Patch Changes

- dddefa0: Fix published packages still resolving `main`/`types`/`exports` to `src/*.ts` instead of the built `dist/` output. npm does not apply `publishConfig` field promotion on this toolchain (verified: plain `npm pack` left `main`/`types`/`exports` untouched), so every published tarball shipped pointing at raw TypeScript source. This broke consumers with strict tsconfig settings (e.g. `noUncheckedIndexedAccess`), which ended up type-checking this library's internals against their own compiler flags. Added a `prepack`/`postpack` script pair that swaps `publishConfig` values into the real fields only for the packed tarball, then restores the dev-facing (`src`) values afterward so in-repo workspace resolution is unaffected. Also fixed the `publishConfig` values themselves, which pointed at nonexistent `dist/index.js`/`dist/index.d.ts` — `tsdown`'s actual output is `dist/index.cjs`/`dist/index.mjs`/`dist/index.d.cts`/`dist/index.d.mts`.
- Updated dependencies [dddefa0]
  - @re-reduced/core@0.3.2

## 0.2.2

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
