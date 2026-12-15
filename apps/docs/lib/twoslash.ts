import { resolve } from "node:path";

// Resolve @re-reduced/* to source (not built dist) so hover types never go
// stale. Shared by the MDX pipeline (source.config.ts) and the server-rendered
// snippets (components/twoslash-snippet.tsx). Build/codegen always run from
// apps/docs, so the repo root is two levels up. (Avoid `new URL(import.meta.url)`
// here — the bundler treats it as an asset import.)
const repoRoot = resolve(process.cwd(), "../..");

export const twoslashCompilerOptions = {
  moduleResolution: "bundler",
  module: "esnext",
  target: "es2022",
  jsx: "react-jsx",
  strict: true,
  paths: {
    "@re-reduced/core": [resolve(repoRoot, "packages/core/src/index.ts")],
    "@re-reduced/react": [resolve(repoRoot, "packages/react/src/index.ts")],
    "@re-reduced/preact": [resolve(repoRoot, "packages/preact/src/index.ts")],
    "@re-reduced/signals": [resolve(repoRoot, "packages/signals/src/index.ts")],
    "@re-reduced/adapter-kit": [resolve(repoRoot, "packages/adapter-kit/src/index.ts")],
    "@re-reduced/form": [resolve(repoRoot, "packages/form/src/index.ts")],
    "@re-reduced/form/react": [resolve(repoRoot, "packages/form/src/react.ts")],
    "@re-reduced/form/preact": [resolve(repoRoot, "packages/form/src/preact.ts")],
    "@re-reduced/form/onrails": [resolve(repoRoot, "packages/form/src/onrails.ts")],
  },
};
