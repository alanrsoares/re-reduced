import { expect, test } from "bun:test";
import {
  badInternalRanges,
  nodeEntries,
  staleFiles,
  unbuiltExports,
  unexportedEntries,
} from "./check-packaging";

const dual = {
  name: "@t/dual",
  version: "1.0.0",
  exports: {
    ".": {
      import: { types: "./dist/index.d.mts", default: "./dist/index.mjs" },
      require: { types: "./dist/index.d.cts", default: "./dist/index.cjs" },
    },
    "./api": { types: "./dist/api/run.d.ts", import: "./dist/api/run.js" },
    "./package.json": "./package.json",
  },
};

test("nodeEntries lists what each module system can load", () => {
  expect(nodeEntries(dual, "import")).toEqual(["@t/dual", "@t/dual/api"]);
  expect(nodeEntries(dual, "require")).toEqual(["@t/dual"]);
});

test("nodeEntries reads main when there is no exports field", () => {
  const manifest = { name: "@t/main", version: "1.0.0", main: "./dist/index.cjs" };
  expect(nodeEntries(manifest, "require")).toEqual(["@t/main"]);
});

test("nodeEntries skips packages that Node cannot load", () => {
  const grit = { name: "@t/grit", version: "1.0.0", exports: { "./rule": "./rule.grit" } };
  const bunOnly = { ...dual, engines: { bun: ">=1" } };
  expect(nodeEntries(grit, "import")).toEqual([]);
  expect(nodeEntries(bunOnly, "import")).toEqual([]);
  expect(nodeEntries({ name: "@t/res", version: "1.0.0" }, "import")).toEqual([]);
});

test("unexportedEntries finds a build entry that no export reaches", () => {
  expect(unexportedEntries(dual, ["src/index.ts", "src/api/run.ts"])).toEqual([]);
  expect(unexportedEntries(dual, ["src/extra.ts"])).toEqual(["src/extra.ts"]);
});

test("unbuiltExports finds an export that no build entry makes", () => {
  expect(unbuiltExports(dual, ["src/index.ts", "src/api/run.ts"])).toEqual([]);
  expect(unbuiltExports(dual, ["src/index.ts"])).toEqual(["./dist/api/run.js"]);
  expect(unbuiltExports(dual, [])).toEqual([]);
});

test("staleFiles finds tests and old build output", () => {
  const files = ["package/dist/index.js", "package/dist/src/a.js", "package/src/a.spec.ts"];
  expect(staleFiles(files)).toEqual(files.slice(1));
});

test("badInternalRanges finds a range that the repo version does not satisfy", () => {
  const manifest = {
    ...dual,
    dependencies: { "@t/a": "^0.4.0", react: "^19.0.0" },
    peerDependencies: { "@t/b": ">=0.2.0" },
  };
  const versions = new Map([
    ["@t/a", "0.5.0"],
    ["@t/b", "0.9.0"],
  ]);
  expect(badInternalRanges(manifest, versions)).toEqual(["@t/a@^0.4.0"]);
});
