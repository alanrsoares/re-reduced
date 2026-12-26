#!/usr/bin/env bun
/**
 * Publishes every package whose version is not on npm yet, dependencies first.
 *
 *   bun run release                   # CI (release.yml), or a local fallback
 *   bun run release --dry-run         # packs and runs `npm publish --dry-run`
 *   bun run release --otp=123456      # local: npm 2FA code
 *
 * When npm refuses a package, it skips the packages that need that one, publishes
 * the rest, and fails at the end. A rerun skips what is on npm already.
 * CI signs in with OIDC (npm trusted publishing) and adds provenance. A local
 * run uses `npm login`, has no provenance, and is the only way to publish the
 * first version of a new package: npm has no trusted publisher for a package
 * that does not exist.
 */
import { appendFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { $ } from "bun";
import { consumerRanges, type Package, pack, publishablePackages, ROOT } from "./workspace";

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

/** npm took this version in an earlier run, and does not show it yet. That run made the tag. */
export const isProcessing = (stderr: string): boolean =>
  /\bE409\b/.test(stderr) && stderr.includes("Cannot publish over previously staged version");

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

const publish = (pkg: Package, tarball: string): "published" | "processing" | "refused" => {
  const flags = [
    "--access=public",
    // The flag wins over publishConfig. npm can make provenance only in CI.
    `--provenance=${ci}`,
    // npm logs why it refused a trusted publisher only at this level.
    ...(ci ? ["--loglevel=verbose"] : []),
    ...args.filter((arg) => arg === "--dry-run" || arg.startsWith("--otp=")),
  ];
  console.log(`+ ${id(pkg)}${dryRun ? " (dry run)" : ""}`);
  // npm offers its 2FA browser login only when it owns the terminal, so only CI reads stderr.
  const npm = Bun.spawnSync(["npm", "publish", tarball, ...flags], {
    stdio: ["inherit", "inherit", ci ? "pipe" : "inherit"],
  });
  const stderr = npm.stderr?.toString() ?? "";
  process.stderr.write(stderr);
  if (npm.exitCode === 0) return "published";
  return isProcessing(stderr) ? "processing" : "refused";
};

/**
 * Publishes in order, so dependencies must come first. A refusal blocks only the
 * packages that need the refused one, directly or through a skipped one.
 */
export const publishAll = async (
  pending: readonly Package[],
  publishOne: (pkg: Package) => Promise<boolean>,
): Promise<Readonly<Record<"published" | "refused" | "skipped", Package[]>>> => {
  const published: Package[] = [];
  const refused: Package[] = [];
  const skipped: Package[] = [];
  for (const pkg of pending) {
    const missing = new Set([...refused, ...skipped].map(({ manifest }) => manifest.name));
    const blocked = Object.keys(consumerRanges(pkg.manifest)).some((name) => missing.has(name));
    const outcome = blocked ? skipped : (await publishOne(pkg)) ? published : refused;
    outcome.push(pkg);
  }
  return { published, refused, skipped };
};

/**
 * Runs right after each publish: a rerun skips the version, so it cannot add the tag.
 * In CI, changesets/action reads the event, and then makes the tag and the GitHub
 * release even when this script exits with an error.
 */
const tag = async (pkg: Package): Promise<void> => {
  const output = process.env.CHANGESETS_OUTPUT;
  if (output) appendFileSync(output, tagEvent(pkg));
  // The version was not on npm before, so a tag that exists already is stale: move it.
  // A failure must not stop the run. The push reports a missing tag.
  else await $`git tag --force ${id(pkg)}`.nothrow();
};

const main = async (): Promise<void> => {
  const problem = ci || dryRun ? null : await localProblem();
  if (problem) fail(problem);

  // changesets/action warns when the file that it reads does not exist.
  if (process.env.CHANGESETS_OUTPUT) appendFileSync(process.env.CHANGESETS_OUTPUT, "");

  const pending = await pendingPackages();
  if (!pending.length) return console.log("release: every version is on npm already");

  await $`bun run build`;
  await $`bun run check:packaging`;

  const destination = mkdtempSync(join(tmpdir(), "release-"));
  try {
    // Pack everything first, so that a pack error publishes nothing.
    const tarballs = new Map<Package, string>();
    for (const pkg of pending) tarballs.set(pkg, await pack(pkg, destination));
    const { published, refused, skipped } = await publishAll(pending, async (pkg) => {
      const outcome = publish(pkg, tarballs.get(pkg) ?? "");
      if (outcome === "processing") console.log(`release: npm has ${id(pkg)} already`);
      if (outcome === "published" && !dryRun) await tag(pkg);
      return outcome !== "refused";
    });
    // One push for all tags, because the pre-push hook runs the full gate each time.
    const tags = dryRun || process.env.CHANGESETS_OUTPUT ? [] : published.map(id);
    const pushed = !tags.length || (await $`git push origin ${tags}`.nothrow()).exitCode === 0;
    if (!pushed) console.error(`release: git push failed. Push these tags: ${tags.join(" ")}`);
    for (const pkg of refused) console.error(`release: npm refused ${id(pkg)}`);
    for (const pkg of skipped)
      console.error(`release: skipped ${id(pkg)}, because it needs a refused package`);
    if (refused.length) console.error("release: correct the cause, then run this again");
    if (refused.length || !pushed) process.exitCode = 1;
  } finally {
    rmSync(destination, { recursive: true, force: true });
  }
};

if (import.meta.main) await main();
