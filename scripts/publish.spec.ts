import { expect, test } from "bun:test";
import { isMissing, isProcessing, publishAll, tagEvent } from "./publish";
import { releaseOrder } from "./workspace";

const pkg = (name: string, ranges: object = {}) => ({
  dir: name,
  manifest: { name, version: "1.0.0", ...ranges },
});

test("releaseOrder puts dependencies and peers first", () => {
  const react = pkg("react", { dependencies: { core: "^1.0.0", zod: "^4.0.0" } });
  const form = pkg("form", { peerDependencies: { react: ">=1.0.0" } });
  const order = releaseOrder([form, react, pkg("core")]);
  expect(order.map(({ dir }) => dir)).toEqual(["core", "react", "form"]);
});

test("releaseOrder survives a cycle", () => {
  const a = pkg("a", { dependencies: { b: "^1.0.0" } });
  const b = pkg("b", { peerDependencies: { a: "^1.0.0" } });
  expect(releaseOrder([a, b])).toHaveLength(2);
});

test("only E404 means that a version is not on npm", () => {
  expect(isMissing({ exitCode: 0, stderr: "" })).toBe(false);
  expect(isMissing({ exitCode: 1, stderr: "npm error code E404" })).toBe(true);
  expect(() => isMissing({ exitCode: 1, stderr: "npm error code ECONNREFUSED" })).toThrow();
});

test("only a staged version counts as on npm after a refusal", () => {
  const conflict = "npm error code E409\nnpm error 409 Conflict - PUT https://registry.npmjs.org/a";
  expect(isProcessing(`${conflict} - Cannot publish over previously staged version "1.0.0".`)).toBe(
    true,
  );
  expect(isProcessing(conflict)).toBe(false);
  expect(isProcessing("npm error code ENEEDAUTH")).toBe(false);
});

test.each<Record<"refusals" | "published" | "skipped", string[]> & { label: string }>([
  {
    label: "no refusal",
    refusals: [],
    published: ["core", "react", "form", "lint", "theme"],
    skipped: [],
  },
  {
    label: "dependency at the root",
    refusals: ["core"],
    published: ["lint", "theme"],
    skipped: ["react", "form"],
  },
  {
    label: "two refusals",
    refusals: ["react", "theme"],
    published: ["core", "lint"],
    skipped: ["form"],
  },
])("publishAll skips only what needs a refused package: $label", async (expected) => {
  const pending = [
    pkg("core"),
    pkg("react", { dependencies: { core: "^1.0.0" } }),
    pkg("form", { peerDependencies: { react: ">=1.0.0" } }),
    pkg("lint", { peerDependencies: { eslint: "^10.0.0" } }),
    pkg("theme", { dependencies: { lint: "^1.0.0" } }),
  ];
  const attempts: string[] = [];
  const { published, refused, skipped } = await publishAll(pending, async ({ dir }) => {
    attempts.push(dir);
    return !expected.refusals.includes(dir);
  });
  const names = (packages: typeof pending) => packages.map(({ dir }) => dir);
  expect(names(published)).toEqual(expected.published);
  expect(names(refused)).toEqual(expected.refusals);
  expect(names(skipped)).toEqual(expected.skipped);
  expect(attempts.filter((name) => expected.skipped.includes(name))).toEqual([]);
});

test("tagEvent is one NDJSON line for changesets/action", () => {
  expect(tagEvent(pkg("@t/core"))).toBe(
    '{"type":"git-tag","tag":"@t/core@1.0.0","packageName":"@t/core"}\n',
  );
});
