/**
 * The publishable packages of this workspace, and how a release packs one.
 * Shared by check-packaging.ts and publish.ts.
 */
import { join, resolve } from "node:path";
import { $, Glob } from "bun";
import root from "../package.json";

export const ROOT = resolve(import.meta.dirname, "..");

export type Exports = string | null | { readonly [key: string]: Exports };

export type Manifest = {
  readonly name: string;
  readonly version: string;
  readonly private?: boolean;
  readonly repository?: { readonly url?: string };
  readonly main?: string;
  readonly exports?: Exports;
  readonly engines?: Readonly<Record<string, string>>;
  readonly scripts?: Readonly<Record<string, string>>;
  readonly dependencies?: Readonly<Record<string, string>>;
  readonly peerDependencies?: Readonly<Record<string, string>>;
  readonly optionalDependencies?: Readonly<Record<string, string>>;
  readonly peerDependenciesMeta?: Readonly<Record<string, { readonly optional?: boolean }>>;
};

export type Package = { readonly dir: string; readonly manifest: Manifest };

/** Every range a consumer of the package has to satisfy. */
export const consumerRanges = (manifest: Manifest): Record<string, string> => ({
  ...manifest.dependencies,
  ...manifest.optionalDependencies,
  ...manifest.peerDependencies,
});

/** Dependencies come before the packages that need them. A cycle keeps the input order. */
export const releaseOrder = (packages: readonly Package[]): Package[] => {
  const byName = new Map(packages.map((pkg) => [pkg.manifest.name, pkg]));
  const seen = new Set<Package>();
  const ordered: Package[] = [];
  const visit = (pkg: Package | undefined): void => {
    if (!pkg || seen.has(pkg)) return;
    seen.add(pkg);
    for (const name of Object.keys(consumerRanges(pkg.manifest))) visit(byName.get(name));
    ordered.push(pkg);
  };
  packages.forEach(visit);
  return ordered;
};

const workspaces = root.workspaces as string[] | { packages: string[] };
const globs = Array.isArray(workspaces) ? workspaces : workspaces.packages;

export const publishablePackages = async (): Promise<Package[]> => {
  const paths = globs.flatMap((glob) => [...new Glob(`${glob}/package.json`).scanSync(ROOT)]);
  const packages = await Promise.all(
    paths.sort().map(async (path) => ({
      dir: resolve(ROOT, path, ".."),
      manifest: (await Bun.file(join(ROOT, path)).json()) as Manifest,
    })),
  );
  return releaseOrder(packages.filter((pkg) => !pkg.manifest.private));
};

/** `bun pm pack` runs prepack and postpack, and rewrites workspace: and catalog: ranges. */
export const pack = async (pkg: Package, destination: string): Promise<string> => {
  const stdout = await $`bun pm pack --destination ${destination} --quiet`.cwd(pkg.dir).text();
  const tarball = stdout.match(/^.+\.tgz$/m)?.[0];
  if (!tarball)
    throw new Error(`bun pm pack named no tarball for ${pkg.manifest.name}:\n${stdout}`);
  return tarball;
};
