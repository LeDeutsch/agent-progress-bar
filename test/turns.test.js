"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { onTurn } = require("../lib/turns");

const T0 = Date.parse("2026-11-15T12:00:00Z");
function play(...events) {
  let data = null;
  for (const [name, seconds, fields = {}] of events) {
    const next = onTurn({ session_id: "abc", cwd: "C:\\dev\\shop", hook_event_name: name, ...fields }, new Date(T0 + seconds * 1000), data);
    if (next !== undefined) data = next;
  }
  return data;
}

test("a turn: working, then done, started at the prompt; the prompt is not kept", () => {
  const t = play(["UserPromptSubmit", 0, { prompt: "secret" }], ["Stop", 60, { background_tasks: [{ status: "running" }, { status: "completed" }] }]);
  assert.equal(t.state, "done");
  assert.equal(t.project, "shop");
  assert.equal(t.background, 1);
  assert.equal(Date.parse(t.updated) - Date.parse(t.started), 60000);
  assert.ok(!JSON.stringify(t).includes("secret"));
});

test("a permission waits for the user until that tool ends", () => {
  const asked = [["UserPromptSubmit", 0], ["PermissionRequest", 5, { tool_name: "Edit" }]];
  assert.equal(play(...asked).state, "waiting");
  assert.equal(play(...asked, ["PostToolUse", 6, { tool_name: "Bash" }]).state, "waiting", "another call sent with it");
  assert.equal(play(...asked, ["PostToolUse", 9, { tool_name: "Edit" }]).state, "working");
  assert.equal(play(...asked, ["PreToolUse", 6, { tool_name: "Bash" }]).state, "waiting");
  assert.equal(play(...asked, ["PreToolUse", 20, { tool_name: "Bash" }]).state, "working", "refused: it moved on");
});

test("a question waits; a late notification does not undo the end; an error fails; the session's end forgets", () => {
  assert.equal(play(["UserPromptSubmit", 0], ["PreToolUse", 1, { tool_name: "AskUserQuestion" }]).state, "waiting");
  assert.equal(play(["UserPromptSubmit", 0], ["Stop", 1], ["Notification", 9, { notification_type: "permission_prompt" }]).state, "done");
  assert.equal(play(["UserPromptSubmit", 0], ["Notification", 9, { notification_type: "idle_prompt" }]).state, "working");
  assert.equal(play(["UserPromptSubmit", 0], ["SubagentStop", 1]).state, "working");
  assert.equal(play(["UserPromptSubmit", 0], ["StopFailure", 1]).state, "failed");
  assert.equal(play(["UserPromptSubmit", 0], ["SessionEnd", 1]), null);
});

test("the hook command writes the turn's file, and removes it", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "turns-"));
  const send = (event) => spawnSync(process.execPath, [path.join(__dirname, "..", "bin", "agent-progress.js"), "hook"], { input: JSON.stringify({ session_id: "s1", ...event }), env: { ...process.env, AGENT_PROGRESS_DIR: dir } });
  const file = path.join(dir, "turns", "s1.json");
  assert.equal(send({ hook_event_name: "UserPromptSubmit" }).stdout.toString(), "");
  assert.equal(JSON.parse(fs.readFileSync(file, "utf8")).state, "working");
  send({ hook_event_name: "Stop" });
  assert.equal(JSON.parse(fs.readFileSync(file, "utf8")).state, "done");
  send({ hook_event_name: "SessionEnd" });
  assert.ok(!fs.existsSync(file));
  send({ session_id: "../x", hook_event_name: "UserPromptSubmit" });
  assert.deepEqual(fs.readdirSync(path.join(dir, "turns")), []);
  fs.rmSync(dir, { recursive: true });
});

// Real sessions of Claude Code 2.1.355 (test/fixtures/claude-turns.js).
const captured = require("./fixtures/claude-turns");
const CAPTURED_AT = Date.parse("2027-01-01T03:20:00Z");
/** The turn after each captured event, in order. */
function states(events) {
  let data = null;
  const seen = [];
  for (const [ms, event] of events) {
    const next = onTurn(event, new Date(CAPTURED_AT + ms), data);
    if (next !== undefined) data = next;
    seen.push(data === null ? "gone" : data.state);
  }
  return seen;
}

test("a permission refused: its batch ends the wait, though no PostToolUse comes (real session)", () => {
  const seen = states(captured.permission);
  const names = captured.permission.map(([, e]) => e.hook_event_name);
  const at = (name, nth = 0) => seen[names.map((n, i) => (n === name ? i : -1)).filter((i) => i >= 0)[nth]];
  assert.equal(at("PermissionRequest"), "waiting");
  assert.equal(at("PostToolBatch", 1), "working", "the Write's batch, after the refusal");
  assert.equal(at("Stop"), "done");
  assert.equal(seen.at(-1), "gone", "the session's end forgets it");
});

test("Esc ends the answer: stopped, not working until the next message (real session)", () => {
  assert.deepEqual(states(captured.interrupt), ["working", "working", "stopped", "gone"]);
  assert.equal(play(["UserPromptSubmit", 0], ["Stop", 5], ["Interrupt", 6]).state, "done", "an answer already over stays done");
  assert.equal(play(["UserPromptSubmit", 0], ["PermissionRequest", 2, { tool_name: "Bash" }], ["Interrupt", 6]).state, "stopped", "Esc on a question too");
  assert.equal(play(["UserPromptSubmit", 0], ["PostToolBatch", 3]).state, "working", "a batch while working changes nothing");
});

test("the hook command reads no card for a batch's end, and writes none", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "turns-"));
  const send = (event) => spawnSync(process.execPath, [path.join(__dirname, "..", "bin", "agent-progress.js"), "hook"], { input: JSON.stringify({ session_id: "s2", ...event }), env: { ...process.env, AGENT_PROGRESS_DIR: dir } });
  fs.writeFileSync(path.join(dir, "claude-broken.json"), "{ not json");
  send({ hook_event_name: "UserPromptSubmit" });
  send({ hook_event_name: "PermissionRequest", tool_name: "Write" });
  send({ hook_event_name: "PostToolBatch", tool_calls: [{ tool_name: "Write", tool_use_id: "toolu_1" }] });
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, "turns", "s2.json"), "utf8")).state, "working");
  assert.deepEqual(fs.readdirSync(dir).sort(), ["claude-broken.json", "turns"], "no card written, the broken one left alone");
  fs.rmSync(dir, { recursive: true });
});
