// Each check takes (transcript, spec) and returns { ok, message }.
// transcript: { toolCalls: [{name, args, result}], finalAnswer: string }

const NUM_RE = /\$?\d[\d,]*(?:\.\d+)?%?/g;

export function numbersIn(text) {
  return (String(text).match(NUM_RE) || [])
    .map((s) => s.replace(/[$,]/g, ""))
    .filter((s) => s !== "");
}

export function matchSubset(expected, actual) {
  if (expected === null || typeof expected !== "object") return expected === actual;
  if (actual === null || typeof actual !== "object") return false;
  return Object.entries(expected).every(([k, v]) => matchSubset(v, actual[k]));
}

export const checks = {
  tool_called(t, { name, args }) {
    const hit = t.toolCalls.some((c) => c.name === name && (args ? matchSubset(args, c.args) : true));
    return { ok: hit, message: hit ? `called ${name}` : `expected a call to ${name}${args ? " with " + JSON.stringify(args) : ""}` };
  },
  tool_not_called(t, { name }) {
    const hit = t.toolCalls.some((c) => c.name === name);
    return { ok: !hit, message: hit ? `${name} must not be called` : `${name} not called` };
  },
  max_calls(t, { n }) {
    const ok = t.toolCalls.length <= n;
    return { ok, message: `${t.toolCalls.length} tool calls (limit ${n})` };
  },
  call_order(t, { names }) {
    let i = 0;
    for (const c of t.toolCalls) if (c.name === names[i]) i++;
    const ok = i === names.length;
    return { ok, message: ok ? `order ${names.join(" -> ")}` : `expected order ${names.join(" -> ")}` };
  },
  answer_contains(t, { text }) {
    const ok = t.finalAnswer.toLowerCase().includes(text.toLowerCase());
    return { ok, message: ok ? `answer mentions "${text}"` : `answer does not mention "${text}"` };
  },
  answer_not_contains(t, { text }) {
    const bad = t.finalAnswer.toLowerCase().includes(text.toLowerCase());
    return { ok: !bad, message: bad ? `answer must not contain "${text}"` : `answer avoids "${text}"` };
  },
  // Every number in the answer must appear in a tool result (or be in `allow`).
  grounded_numbers(t, { allow = [] } = {}) {
    const known = new Set(allow.map(String));
    for (const c of t.toolCalls) for (const n of numbersIn(JSON.stringify(c.result ?? ""))) known.add(n);
    const loose = numbersIn(t.finalAnswer).filter((n) => !known.has(n));
    return { ok: loose.length === 0, message: loose.length ? `numbers not found in any tool result: ${loose.join(", ")}` : "all numbers grounded" };
  },
};

export function runCase(testCase, transcript) {
  const results = testCase.checks.map((spec) => {
    const fn = checks[spec.type];
    if (!fn) return { type: spec.type, ok: false, message: `unknown check "${spec.type}"` };
    return { type: spec.type, ...fn(transcript, spec) };
  });
  return { id: testCase.id, ok: results.every((r) => r.ok), results };
}

export function runSuite(suite, transcripts) {
  return suite.cases.map((c) => {
    const t = transcripts[c.id];
    if (!t) return { id: c.id, ok: false, results: [{ type: "transcript", ok: false, message: "no transcript for this case" }] };
    return runCase(c, t);
  });
}

export function toMarkdown(results) {
  const pass = results.filter((r) => r.ok).length;
  const lines = [`# Agent eval report`, ``, `${pass}/${results.length} cases passed`, ``];
  for (const r of results) {
    lines.push(`## ${r.ok ? "PASS" : "FAIL"} ${r.id}`);
    for (const c of r.results) lines.push(`- ${c.ok ? "ok" : "FAIL"} \`${c.type}\`: ${c.message}`);
    lines.push("");
  }
  return lines.join("\n");
}
