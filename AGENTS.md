# AGENTS.md

Operating rules for human and AI contributors. Repo-local: they override external skill defaults.

## What this repo is

re-reduced is a typed, signal-backed state and effect container for component-scoped logic. It owns state transitions and effect intent, and leaves server data to the data layer of the host. It is a set of libraries: no server, no database.

- `packages/`: `signals`, `core`, `adapter-kit`, `react`, `preact`, `form` and `biome-plugin` go to npm as `@re-reduced/*`. `demos` is private, and feeds the docs and the examples.
- `apps/docs`, `examples/*`, `bench`: private.
- [`CONTEXT.md`](CONTEXT.md): the domain terms, and the synonyms to avoid. [`docs/adr/`](docs/adr): the decisions and their reasons.

## Toolchain

- **Bun** only, at the version in `packageManager`. No npm, yarn or pnpm. The one exception is `npm publish`, in `scripts/publish.ts`.
- **Biome** for lint and format: `biome.base.json` is the shared base, `biome.json` holds the overrides of this repo.
- **TypeScript** strict, from `tsconfig.base.json`, with `exactOptionalPropertyTypes`. If an optional property can hold `undefined`, write `x?: T | undefined`. Only `apps/docs` has a separate config, without that option.
- **Lefthook** installs the hooks on `bun install`: `pre-commit` formats and lints staged files, `commit-msg` removes AI co-author trailers and runs commitlint, `pre-push` runs `bun run check`.

## Commands

- `bun run check`: the only gate. CI and the pre-push hook run it. It covers build, lint, typecheck, tests and packaging.
- `bun run lint:fix`, `bun run typecheck`, `bun run test`, `bun run build`: one part at a time.
- `bun run check:packaging`: needs a build. It packs each package as a release does, installs it with only what it declares, then loads every entry point in Node.
- `bun run docs`: the docs site, in dev mode.
- `bun test packages/core/test/container.spec.ts`: one test file, from the root.
- `bun run --filter @re-reduced/bench bench:all`: the benchmarks, for a change on a hot path.

## Quality bar

- No `any` outside specs. No non-null assertion.
- No `@ts-expect-error` and no `as unknown as` without a comment that names the reason.
- Never skip a hook, and never weaken a test, a lint rule or a check to get green.
- No new runtime dependency without discussion.
- A Container Definition is pure data and pure functions: no renderer, no I/O.
- Core and the adapters import signals from `@re-reduced/signals` only (ADR-0001, ADR-0012).
- An Action returns only the keys that change (ADR-0010). It never throws and never returns a `Result`: a failure goes in state (ADR-0003).
- An `effects` block returns Effect Intents. Only an interpreter does I/O (ADR-0004, ADR-0005).
- React and Preact are separate adapters (ADR-0007). Check whether a fix in one hook is necessary in the other.

## Commits

Conventional Commits, and the scope is required: a folder name in `packages/`, or `repo`, `deps`, `ci`, `docs`, `release`. Imperative subject, 50 characters or less. No AI attribution, no emoji.

## Tests

- `bun:test`, in `test/*.spec.ts` or `.spec.tsx` of each package. The specs of `biome-plugin` are in `src/`.
- `bun run test` uses `--isolate`: the React and Preact testing libraries share one `@testing-library/dom`, and overwrite its `act` wrapper.
- Run tests from the root, or in one package. Bun reads only the `bunfig.toml` of the current folder, so a package with DOM tests has its own happy-dom preload.
- Type tests use `ts-expect` in a function that nothing calls. `tsconfig.test.json` includes them, and `bun run typecheck` checks them.
- Render-count tests protect the fine-grained updates. Do not raise a count to make one pass.

## PRs

- A change to a published package needs a changeset: `bun run changeset`. If it needs no release, run `bunx changeset --empty`.
- CI must be green before a merge. Its check is "Typecheck, lint, test". GitHub does not enforce it here: `main` has no branch protection.

## Releases

- When a changeset that names a package reaches `main`, `release.yml` opens or updates the pull request "chore(release): version packages". An empty changeset waits for the next one. GitHub can hold CI on that pull request: approve the run by hand.
- When it merges, `release.yml` publishes every version that is not on npm, with OIDC and provenance, then makes the tags and the GitHub releases. It uses no npm token.
- If npm refuses a package, the release skips only the packages that need it, publishes and tags the rest, and fails. Correct the cause, then start the Release workflow by hand: it skips what is on npm.
- Publish the first version of a new package from a clean `main` with `bun run release`. Then add its trusted publisher on npmjs.com (workflow `release.yml`).

## Entry points

- In the workspace, `main`, `types` and `exports` point to `src/`, so tests, types and docs need no build.
- `publishFields` holds the same fields for `dist/`. `scripts/swap-publish-fields.mjs` swaps them at `prepack`, and `postpack` restores them. Change an entry point in both places.
- `tsdown` emits `.mjs`, `.cjs`, `.d.mts` and `.d.cts`. Other names do not exist in `dist/`.
- If a pack stops halfway, `package.json.dev` holds the original manifest.

## Docs site

- Next.js and Fumadocs, a static export on GitHub Pages under `/re-reduced` (`docs.yml`).
- Edit code snippets in `packages/demos/src/snippets`. `apps/docs/lib/snippets.generated.ts` is generated from them.
- A change to the public API also changes `apps/docs/content` and [`skills/re-reduced/SKILL.md`](skills/re-reduced/SKILL.md).
