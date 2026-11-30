# agent-eval-lite

Independent demo, not affiliated with Litify. It uses no Litify code, data or branding.

A small command-line checker for AI agent runs. You give it a recorded transcript (the tool calls an agent made and its final answer) and a list of checks. It prints a pass/fail report and exits with code 1 if anything failed.

I wrote it after reading a job post that said every agent ships with evals behind it. This is the smallest version of that idea I could build: no model calls, no network, no dependencies. It uses only the Node standard library.

## Run it

```
node src/cli.mjs examples/suite.json examples/transcripts.json
node --test tests/*.test.mjs
```

## Checks

| Check | Fails when |
|---|---|
| `tool_called` | the tool was never called, or no call matches the given arguments (partial match) |
| `tool_not_called` | a forbidden tool was called |
| `max_calls` | the agent made more tool calls than the limit |
| `call_order` | the named tools did not appear in that order (other calls may sit between them) |
| `answer_contains` / `answer_not_contains` | the final answer has or lacks a phrase (case-insensitive) |
| `grounded_numbers` | the answer contains a number that no tool result contains |

`grounded_numbers` is the useful one. An agent can call the right tool and still add a figure it made up. The check catches that.

## Example result

The bundled data is invented. It has two cases for a made-up legal intake assistant. The second one shows the failure: the tool returned an offer of 35,000, and the answer added "similar matters settle near $48,000" and "we can guarantee a better result". The report flags both.

```
## FAIL settlement-summary
- ok `tool_called`: called get_settlement_notes
- FAIL `answer_not_contains`: answer must not contain "guarantee"
- FAIL `grounded_numbers`: numbers not found in any tool result: 48000
```

## What was tested

- 12 offline tests with `node --test`, run locally and in GitHub Actions: each check on passing and failing input, the partial argument match, an unknown check name, a missing transcript, the example data, and the CLI exit codes (1 on failures, 2 on bad usage).

## What was not tested

- No real agent transcripts. The only input is the invented example file.
- No transcript format from any specific framework (Bedrock Agents, LangGraph, MCP). You would need a small converter to the JSON shape in `examples/transcripts.json`.
- `grounded_numbers` compares text only. It does not understand units, dates written in words, or math done on tool results (a sum of two tool numbers would be flagged unless you add it to `allow`).
- Only Node 26 (local) and Node 22 (CI) were run. Node 18 is untested.
- No performance testing on large transcripts.
