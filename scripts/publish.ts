#!/usr/bin/env bun
/**
 * Publishes every package whose version is not on npm yet, dependencies first.
 *
 *   bun run release                   # CI (release.yml), or a local fallback
 *   bun run release --dry-run         # packs and runs `npm publish --dry-run`
 *   bun run release --otp=123456      # local: npm 2FA code
 *
 * It stops at the first failure. A rerun skips what is on npm already.
 * CI signs in with OIDC (npm trusted publishing) and adds provenance. A local
 * run uses `npm login`, has no provenance, and is the only way to publish the
 * first version of a new package: npm has no trusted publisher for a package
 * that does not exist.
 */
import { appendFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { $ } from "bun";
import { type Package, pack, publishablePackages, ROOT } from "./workspace";

$.cwd(ROOT);

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const ci = process.env.GITHUB_ACTIONS === "true";

const fail = (message: string): never => {
  console.error(`release: ${message}`);
  process.exit(1);
};

export const id = ({ manifest }: Package): string => `${manifest.name}@${manifest.version}`;

/** Only E404 means "not published". A network or auth error must stop the run. */
export const isMissing = (view: { exitCode: number; stderr: string }): boolean => {
  if (view.exitCode === 0) return false;
  if (/\bE404\b/.test(view.stderr)) return true;
  throw new Error(view.stderr.trim());
};

/** The line that changesets/action reads to push the tag and to create the GitHub release. */
export const tagEvent = (pkg: Package): string =>
  `${JSON.stringify({ type: "git-tag", tag: id(pkg), packageName: pkg.manifest.name })}\n`;

/** A local release ships what is on origin/main, and nothing else. */
const localProblem = async (): Promise<string | null> => {
  if ((await $`git branch --show-current`.text()).trim() !== "main") return "not on main";
  if ((await $`git status --porcelain`.text()).trim()) return "the working tree is not clean";
  if ((await $`git fetch origin main`.nothrow().quiet()).exitCode !== 0) return "git fetch failed";
  const [head, origin] = (await $`git rev-parse HEAD origin/main`.text()).trim().split("\n");
  if (head !== origin) return "main is not the same as origin/main";
  if ((await $`npm whoami`.nothrow().quiet()).exitCode !== 0) return "run npm login first";
  return null;
};

const pendingPackages = async (): Promise<Package[]> => {
  const packages = await publishablePackages();
  const missing = await Promise.all(
    packages.map(async (pkg) => {
      const view = await $`npm view ${id(pkg)} version`.nothrow().quiet();
      return isMissing({ exitCode: view.exitCode, stderr: view.stderr.toString() });
    }),
  );
  return packages.filter((_, index) => missing[index]);
};

const publish = (pkg: Package, tarball: string): boolean => {
  const flags = [
    "--access=public",
    // The flag wins over publishConfig. npm can make provenance only in CI.
    `--provenance=${ci}`,
    // npm logs why it refused a trusted publisher only at this level.
    ...(ci ? ["--loglevel=verbose"] : []),
    ...args.filter((arg) => arg === "--dry-run" || arg.startsWith("--otp=")),
  ];
  console.log(`+ ${id(pkg)}${dryRun ? " (dry run)" : ""}`);
  // npm offers its 2FA browser login only when it owns the terminal.
  const npm = Bun.spawnSync(["npm", "publish", tarball, ...flags], {
    stdio: ["inherit", "inherit", "inherit"],
  });
  return npm.exitCode === 0;
};

/** CI reports each tag to changesets/action. A local run pushes the tags itself. */
const tag = async (published: readonly Package[]): Promise<void> => {
  const output = process.env.CHANGESETS_OUTPUT;
  if (output) return appendFileSync(output, published.map(tagEvent).join(""));
  if (!published.length) return;
  const tags = published.map(id);
  for (const name of tags) await $`git tag ${name}`;
  await $`git push origin ${tags}`;
};

const main = async (): Promise<void> => {
  const problem = ci || dryRun ? null : await localProblem();
  if (problem) fail(problem);

  const pending = await pendingPackages();
  if (!pending.length) {
    // changesets/action warns when the file that it reads does not exist.
    if (!dryRun) await tag([]);
    return console.log("release: every version is on npm already");
  }

  await $`bun run build`;
  await $`bun run check:packaging`;

  const destination = mkdtempSync(join(tmpdir(), "release-"));
  const published: Package[] = [];
  try {
    // Pack everything first, so that a pack error publishes nothing.
    const tarballs: string[] = [];
    for (const pkg of pending) tarballs.push(await pack(pkg, destination));
    for (const [index, pkg] of pending.entries()) {
      if (!publish(pkg, tarballs[index] ?? "")) break;
      published.push(pkg);
    }
  } finally {
    rmSync(destination, { recursive: true, force: true });
  }

  if (!dryRun) await tag(published);
  const failed = pending[published.length];
  if (failed) fail(`npm refused ${id(failed)}. Correct the cause, then run this again`);
};

if (import.meta.main) await main();
