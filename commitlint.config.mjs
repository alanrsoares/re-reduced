import { readdirSync } from "node:fs";

const packages = readdirSync(new URL("packages", import.meta.url));

export default {
  extends: ["@commitlint/config-conventional"],
  rules: {
    "scope-empty": [2, "never"],
    "scope-enum": [2, "always", [...packages, "repo", "deps", "ci", "docs", "release"]],
    // Bodies hold URLs and pasted output.
    "body-max-line-length": [0, "always"],
    "footer-max-line-length": [0, "always"],
  },
};
