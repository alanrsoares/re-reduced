import { expect, test } from "bun:test";
import { isMissing, tagEvent } from "./publish";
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

test("tagEvent is one NDJSON line for changesets/action", () => {
  expect(tagEvent(pkg("@t/core"))).toBe(
    '{"type":"git-tag","tag":"@t/core@1.0.0","packageName":"@t/core"}\n',
  );
});
