#!/usr/bin/env bun
/**
 * Packaging gate for every publishable package. Runs after `build`.
 *
 * It packs each package as a release does, then checks the tarball, not the
 * source tree: publint, attw, stale files, exports and build entries that do
 * not match. Last, it installs each tarball on its own outside the repo and loads
 * each JS entry point in Node, as ESM and as CJS. Bun-only packages load in Bun.
 */
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { $ } from "bun";
import {
  consumerRanges,
  type Exports,
  type Manifest,
  type Package,
  pack,
  publishablePackages,
  ROOT,
} from "./workspace";

/** More of them at the same time is not faster. A GitHub runner has 4 cores. */
const PARALLEL_INSTALLS = 4;

type Packed = Package & { readonly tarball: string; readonly files: readonly string[] };

const subpaths = ({ exports, main }: Manifest): Record<string, Exports> => {
  if (exports === undefined) return main ? { ".": main } : {};
  if (exports === null || typeof exports === "string") return { ".": exports };
  return Object.keys(exports).some((key) => key.startsWith("."))
    ? { ...exports }
    : { ".": exports };
};

/** The file that Node loads for one subpath: the first condition that matches wins. */
const resolveTarget = (entry: Exports, conditions: readonly string[]): string | null => {
  if (entry === null || typeof entry === "string") return entry;
  for (const [condition, value] of Object.entries(entry)) {
    const target = conditions.includes(condition) ? resolveTarget(value, conditions) : null;
    if (target) return target;
  }
  return null;
};

const isBunOnly = ({ engines }: Manifest): boolean => Boolean(engines?.bun && !engines.node);

/** Bun loads the TypeScript source that a Bun-only package ships. */
const bunEntries = (manifest: Manifest): string[] =>
  Object.keys(subpaths(manifest)).map((subpath) => manifest.name + subpath.slice(1));

/** Import specifiers that Node can load. Empty for grit-only, ReScript and Bun-only packages. */
export const nodeEntries = (manifest: Manifest, system: "import" | "require"): string[] => {
  if (isBunOnly(manifest)) return [];
  return Object.entries(subpaths(manifest))
    .filter(([, entry]) =>
      /\.[cm]?js$/.test(resolveTarget(entry, ["node", system, "default"]) ?? ""),
    )
    .map(([subpath]) => manifest.name + subpath.slice(1));
};

/** `./dist/api/x.d.ts` and `src/api/x.ts` -> `api/x`: the key that exports and entries share. */
const moduleKey = (path: string): string =>
  path.replace(/^(\.\/)?(src|dist)\//, "").replace(/(\.d)?\.[cm]?[jt]sx?$/, "");

const allTargets = (entry: Exports): string[] => {
  if (entry === null) return [];
  return typeof entry === "string" ? [entry] : Object.values(entry).flatMap(allTargets);
};

/** Entries that the bundler builds but that no export reaches. */
export const unexportedEntries = (manifest: Manifest, entries: readonly string[]): string[] => {
  const exported = new Set(Object.values(subpaths(manifest)).flatMap(allTargets).map(moduleKey));
  return entries.filter((entry) => !exported.has(moduleKey(entry)));
};

/** Exported files that the bundler does not build. Only an old dist can still hold them. */
export const unbuiltExports = (manifest: Manifest, entries: readonly string[]): string[] => {
  if (!entries.length) return [];
  const built = new Set(entries.map(moduleKey));
  return Object.values(subpaths(manifest))
    .flatMap(allTargets)
    .filter((target) => /^\.\/dist\/.*\.[cm]?js$/.test(target) && !built.has(moduleKey(target)));
};

/** From tsup.config.ts, or from the arguments of the build script (tsdown). */
const bundlerEntries = async ({ dir, manifest }: Package): Promise<string[]> => {
  const config = join(dir, "tsup.config.ts");
  if (!existsSync(config)) return manifest.scripts?.build?.match(/\bsrc\/\S+\.tsx?\b/g) ?? [];
  const { default: options } = await import(config);
  return Object.values((typeof options === "function" ? options({}) : options).entry ?? {});
};

export const staleFiles = (files: readonly string[]): string[] =>
  files.filter((file) => /^package\/dist\/(src|test)\/|\.spec\.[cm]?[jt]sx?$/.test(file));

/** The test install forces every internal dependency to its tarball, so check the range here. */
export const badInternalRanges = (manifest: Manifest, versions: ReadonlyMap<string, string>) =>
  Object.entries(consumerRanges(manifest))
    .filter(([name, range]) => {
      const version = versions.get(name);
      return version !== undefined && !Bun.semver.satisfies(version, range);
    })
    .map(([name, range]) => `${name}@${range}`);

const packAll = async (packages: readonly Package[], destination: string): Promise<Packed[]> => {
  const packed: Packed[] = [];
  // One at a time: a prepack script can rewrite its package.json while it runs.
  for (const pkg of packages) {
    const tarball = await pack(pkg, destination);
    packed.push({
      dir: pkg.dir,
      manifest: await $`tar -xzOf ${tarball} package/package.json`.json(),
      tarball,
      files: (await $`tar -tzf ${tarball}`.text()).trim().split("\n"),
    });
  }
  return packed;
};

const checkTarball = async (pkg: Packed, versions: ReadonlyMap<string, string>) => {
  const bin = join(ROOT, "node_modules/.bin");
  const forNode = nodeEntries(pkg.manifest, "import").length > 0;
  const entries = await bundlerEntries(pkg);
  const tools = await Promise.all([
    $`${bin}/publint run ${pkg.tarball} --strict`.nothrow().quiet(),
    // node16: node10 resolution cannot see `exports` subpaths at all.
    ...(forNode ? [$`${bin}/attw ${pkg.tarball} --profile node16`.nothrow().quiet()] : []),
  ]);
  return [
    ...tools.filter((run) => run.exitCode !== 0).map((run) => `${run.stdout}${run.stderr}`.trim()),
    // npm matches it with the GitHub repo that publishes, and refuses the release without it.
    ...(pkg.manifest.repository?.url ? [] : ["has no repository.url"]),
    ...staleFiles(pkg.files).map((file) => `ships ${file}: stale build output or a test`),
    ...unexportedEntries(pkg.manifest, entries).map(
      (entry) => `builds ${entry}, but no export reaches it`,
    ),
    ...unbuiltExports(pkg.manifest, entries).map(
      (target) => `exports ${target}, but no build entry makes it`,
    ),
    ...badInternalRanges(pkg.manifest, versions).map(
      (range) => `needs ${range}, which the version in this repo does not satisfy`,
    ),
  ];
};

const loader = (load: "import" | "require") => `(async () => {
  for (const id of process.argv.slice(2)) {
    try { await ${load}(id); } catch (error) {
      console.log(id + ": " + String(error).split("\\n")[0]);
      process.exitCode = 1;
    }
  }
  process.exit();
})();`;

/** Package managers install required peers, but not optional ones. */
const optionalPeers = ({ peerDependencies, peerDependenciesMeta }: Manifest) =>
  Object.entries(peerDependencies ?? {}).filter(([name]) => peerDependenciesMeta?.[name]?.optional);

/** Installs one package and loads its entry points, in Bun when Node cannot. */
const checkConsumer = async (
  manifest: Manifest,
  withOptional: boolean,
  tarballs: Readonly<Record<string, string>>,
  cwd: string,
): Promise<string[]> => {
  const { name } = manifest;
  const label = withOptional ? name : `${name} without its optional peers`;
  const peers = withOptional ? Object.fromEntries(optionalPeers(manifest)) : {};
  await Bun.write(
    join(cwd, "package.json"),
    JSON.stringify({
      private: true,
      dependencies: { ...peers, [name]: tarballs[name] },
      // An override installs nothing by itself: a package has to ask for it.
      overrides: tarballs,
    }),
  );
  // Without hoisting, a package cannot load what only its dependencies declare.
  await Bun.write(join(cwd, "bunfig.toml"), '[install]\nlinker = "isolated"\nhoist = false\n');
  const install = await $`bun install`.cwd(cwd).nothrow().quiet();
  if (install.exitCode !== 0) return [`${label}: install failed:\n${install.stderr}`];

  const runtime = isBunOnly(manifest) ? "Bun" : "Node";
  const runs = [
    { system: "import", file: "load.mjs" },
    { system: "require", file: "load.cjs" },
  ] as const;
  const failures = await Promise.all(
    runs.map(async ({ system, file }) => {
      const entries = runtime === "Bun" ? bunEntries(manifest) : nodeEntries(manifest, system);
      // An optional peer can serve a subpath, but the main entry must load without it.
      const ids = entries.filter((id) => withOptional || id === name);
      if (!ids.length) return [];
      await Bun.write(join(cwd, file), loader(system));
      const run = await $`${runtime.toLowerCase()} ${file} ${ids}`.cwd(cwd).nothrow().quiet();
      if (run.exitCode === 0) return [];
      return [`${label}: ${system} in ${runtime} failed:\n${run.stdout}${run.stderr}`];
    }),
  );
  return failures.flat();
};

/** Each package gets its own install, so none can bring in what another forgot to declare. */
export const checkConsumers = async (
  packed: readonly Pick<Packed, "manifest" | "tarball">[],
  destination: string,
): Promise<string[]> => {
  const tarballs = Object.fromEntries(packed.map((p) => [p.manifest.name, `file:${p.tarball}`]));
  const consumers = packed.flatMap(({ manifest }) =>
    (optionalPeers(manifest).length ? [true, false] : [true]).map((withOptional) => ({
      manifest,
      withOptional,
    })),
  );
  const failures: string[][] = [];
  const queue = consumers.entries();
  const work = async () => {
    for (const [index, { manifest, withOptional }] of queue) {
      const cwd = join(destination, `consumer-${index}`);
      failures[index] = await checkConsumer(manifest, withOptional, tarballs, cwd);
    }
  };
  await Promise.all(Array.from({ length: PARALLEL_INSTALLS }, work));
  return failures.flat();
};

const main = async (): Promise<number> => {
  const temporary = mkdtempSync(join(tmpdir(), "check-packaging-"));
  try {
    const packed = await packAll(await publishablePackages(), temporary);
    const versions = new Map(packed.map(({ manifest }) => [manifest.name, manifest.version]));
    const results = await Promise.all(
      packed.map(async (pkg) => ({ pkg, problems: await checkTarball(pkg, versions) })),
    );
    for (const { pkg, problems } of results) {
      const entries = nodeEntries(pkg.manifest, "import").length;
      const note = entries ? `${entries} entry point(s)` : "no JS entry point for Node";
      console.log(`${problems.length ? "✖" : "✓"} ${pkg.manifest.name}: ${note}`);
      for (const problem of problems) console.error(problem.replace(/^/gm, "    "));
    }
    const failures = await checkConsumers(packed, temporary);
    for (const failure of failures) console.error(`✖ ${failure}`);
    if (!failures.length) console.log("✓ each tarball installs on its own and loads");
    return failures.length + results.flatMap(({ problems }) => problems).length;
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
};

if (import.meta.main) process.exit((await main()) ? 1 : 0);
