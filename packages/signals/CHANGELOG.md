# @re-reduced/signals

## 0.2.1

### Patch Changes

- 787b87c: Add the MIT `LICENSE` file to the package.
- 0cc6bf7: Fix the published package: `main`, `types` and `exports` now point to the files in `dist/`. Version 0.2.0 pointed to `src/index.ts`, so `import` and `require` of `@re-reduced/signals`, and of every package that depends on it, failed in Node.
  
  This release also ships the owned signal engine (#112) in place of `@preact/signals-core`. The package has no runtime dependencies now. `subscribe(cb)` calls `cb` only when the value changes, and no longer calls it once at the start.

## 0.2.0

### Minor Changes

- b52057b: Initial v2 release: signal-backed, functional, component-scoped state container
  with React and Preact adapters, plus a Biome plugin for the container API.
