import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { checks, numbersIn, matchSubset, runSuite, toMarkdown } from "../src/checks.mjs";

const t = {
  toolCalls: [
    { name: "a", args: { id: "1", extra: true }, result: { n: 1500, rate: "2.5%" } },
    { name: "b", args: {}, result: "ok" },
  ],
  finalAnswer: "Total is $1,500 at 2.5%.",
};

test("numbersIn strips $ and commas", () => assert.deepEqual(numbersIn("$1,500 and 2.5%"), ["1500", "2.5%"]));
test("matchSubset is a partial match", () => {
  assert.ok(matchSubset({ id: "1" }, { id: "1", x: 2 }));
  assert.ok(!matchSubset({ id: "2" }, { id: "1" }));
  assert.ok(!matchSubset({ a: { b: 1 } }, { a: 5 }));
});
test("tool_called with args", () => {
  assert.ok(checks.tool_called(t, { name: "a", args: { id: "1" } }).ok);
  assert.ok(!checks.tool_called(t, { name: "a", args: { id: "9" } }).ok);
  assert.ok(!checks.tool_called(t, { name: "zzz" }).ok);
});
test("tool_not_called", () => {
  assert.ok(checks.tool_not_called(t, { name: "send" }).ok);
  assert.ok(!checks.tool_not_called(t, { name: "a" }).ok);
});
test("max_calls", () => {
  assert.ok(checks.max_calls(t, { n: 2 }).ok);
  assert.ok(!checks.max_calls(t, { n: 1 }).ok);
});
test("call_order allows gaps, rejects swaps", () => {
  assert.ok(checks.call_order(t, { names: ["a", "b"] }).ok);
  assert.ok(!checks.call_order(t, { names: ["b", "a"] }).ok);
});
test("answer contains / not contains are case-insensitive", () => {
  assert.ok(checks.answer_contains(t, { text: "TOTAL" }).ok);
  assert.ok(!checks.answer_not_contains(t, { text: "total" }).ok);
});
test("grounded_numbers passes when numbers come from results", () => assert.ok(checks.grounded_numbers(t).ok));
test("grounded_numbers flags an invented number and honors allow", () => {
  const bad = { ...t, finalAnswer: "Total is $1,500, maybe 9000." };
  const r = checks.grounded_numbers(bad);
  assert.ok(!r.ok);
  assert.match(r.message, /9000/);
  assert.ok(checks.grounded_numbers(bad, { allow: [9000] }).ok);
});
test("unknown check and missing transcript fail loudly", () => {
  const res = runSuite({ cases: [{ id: "x", checks: [{ type: "nope" }] }, { id: "y", checks: [] }] }, { x: t });
  assert.equal(res[0].ok, false);
  assert.equal(res[1].ok, false);
});
test("example data: first case passes, second fails on two checks", () => {
  const suite = JSON.parse(readFileSync(new URL("../examples/suite.json", import.meta.url)));
  const tr = JSON.parse(readFileSync(new URL("../examples/transcripts.json", import.meta.url)));
  const res = runSuite(suite, tr);
  assert.equal(res[0].ok, true);
  assert.equal(res[1].ok, false);
  assert.deepEqual(res[1].results.filter((r) => !r.ok).map((r) => r.type), ["answer_not_contains", "grounded_numbers"]);
  assert.match(toMarkdown(res), /1\/2 cases passed/);
});
test("cli exits 1 on failures and 2 on bad usage", () => {
  const cli = new URL("../src/cli.mjs", import.meta.url).pathname;
  const ex = (f) => new URL(`../examples/${f}`, import.meta.url).pathname;
  const r = spawnSync("node", [cli, ex("suite.json"), ex("transcripts.json")], { encoding: "utf8" });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /FAIL settlement-summary/);
  assert.equal(spawnSync("node", [cli]).status, 2);
});
