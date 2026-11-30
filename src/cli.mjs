#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { runSuite, toMarkdown } from "./checks.mjs";

const [suitePath, transcriptsPath] = process.argv.slice(2);
if (!suitePath || !transcriptsPath) {
  console.error("usage: agent-eval-lite <suite.json> <transcripts.json>");
  process.exit(2);
}
const results = runSuite(JSON.parse(readFileSync(suitePath, "utf8")), JSON.parse(readFileSync(transcriptsPath, "utf8")));
console.log(toMarkdown(results));
process.exit(results.every((r) => r.ok) ? 0 : 1);
