"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const p = require("../lib/progress");

const NOW = Date.parse("2026-11-15T12:00:00Z");
const minutesAgo = (m) => new Date(NOW - m * 60000).toISOString();

test("a file with done and total gives the percentage", () => {
  const task = p.parseTask("voices", JSON.stringify({ title: "Voice packs", done: 1452, total: 5808 }), NOW);
  assert.equal(task.title, "Voice packs");
  assert.equal(task.state, "running");
  assert.equal(Math.floor(p.percentOf(task)), 25);
});

test("a percent field works on its own and is kept between 0 and 100", () => {
  assert.equal(p.percentOf(p.parseTask("a", '{"percent": 42}', NOW)), 42);
  assert.equal(p.percentOf(p.parseTask("a", '{"percent": 140}', NOW)), 100);
  assert.equal(p.percentOf(p.parseTask("a", "{}", NOW)), null);
  assert.equal(p.percentOf(p.parseTask("a", '{"state": "done"}', NOW)), 100);
});

test("the time left comes from the pace so far", () => {
  // 25 % done in 20 minutes: 60 minutes left.
  const task = p.parseTask("a", JSON.stringify({ done: 25, total: 100, started: minutesAgo(20) }), NOW);
  assert.equal(Math.round(p.remainingSeconds(task, NOW) / 60), 60);
  assert.equal(p.formatDuration(p.remainingSeconds(task, NOW)), "1 h 00 min");
});

test("an eta given by the writer wins and counts down since the last update", () => {
  const text = JSON.stringify({ percent: 10, eta_seconds: 600, updated: minutesAgo(2), started: minutesAgo(1) });
  const task = p.parseTask("a", text, NOW);
  assert.equal(Math.round(p.remainingSeconds(task, NOW)), 480);
});

test("the time left follows the speed of the last few minutes", () => {
  // 50 % in 60 minutes, but only 4 % in the last 2 minutes: it slowed down to 2 % a minute.
  const at = (m, percent) => p.parseTask("a", JSON.stringify({ percent, started: minutesAgo(60), updated: minutesAgo(m) }), NOW);
  let samples = [];
  for (const [m, percent] of [[2, 46], [1, 48], [0, 50]]) samples = p.addSample(samples, at(m, percent), NOW);
  const task = at(0, 50);
  assert.equal(Math.round(p.remainingSeconds(task, NOW) / 60), 60, "without readings: the pace since the start");
  task.samples = samples;
  const { seconds, source } = p.estimate(task, NOW);
  assert.equal(Math.round(seconds / 60), 25, "with readings: 50 % left at 2 % a minute");
  assert.equal(source, "recent");
  assert.equal(p.view(task, NOW, 10).leftHint, "From the speed over the last 3 minutes");
});

test("readings: one per update, old ones dropped, a restart starts over", () => {
  const at = (m, percent) => p.parseTask("a", JSON.stringify({ percent, updated: minutesAgo(m) }), NOW);
  let samples = p.addSample([], at(9, 10), NOW);
  samples = p.addSample(samples, at(2, 20), NOW);
  samples = p.addSample(samples, at(2, 20), NOW);
  assert.deepEqual(samples.map((s) => s.percent), [20], "the 9 minute old reading is dropped, the same update counted once");
  samples = p.addSample(samples, at(1, 5), NOW);
  assert.deepEqual(samples.map((s) => s.percent), [5], "progress went back: the task restarted");
});

test("a finished task stays 2 minutes by default, a running one has no countdown", () => {
  const done = p.parseTask("d", JSON.stringify({ state: "done", updated: minutesAgo(0.5) }), NOW);
  const v = p.view(done, NOW, 10);
  assert.deepEqual([v.keepFor, v.leavesIn], [120, 90]);
  const running = p.parseTask("r", JSON.stringify({ percent: 5 }), NOW);
  assert.equal(p.view(running, NOW, 10).leavesIn, null);
});

test("old progress files, and only logs inside the progress folder, can go", () => {
  const old = p.parseTask("o", JSON.stringify({ state: "done", updated: minutesAgo(25 * 60) }), NOW);
  const recent = p.parseTask("n", JSON.stringify({ state: "done", updated: minutesAgo(60) }), NOW);
  assert.equal(p.isOld(old, NOW, 24), true);
  assert.equal(p.isOld(recent, NOW, 24), false);
  assert.equal(p.isOld(old, NOW, 0), false, "0 hours: never");
  assert.equal(p.isInside("C:/Users/me/.agent-progress", "C:/Users/me/.agent-progress/build.log"), true);
  assert.equal(p.isInside("C:/Users/me/.agent-progress", "C:/work/build.log"), false, "a log of the user's stays");
  assert.equal(p.isInside("C:/Users/me/.agent-progress", "C:/Users/me/.agent-progress/../x.log"), false);
  assert.equal(p.isInside("C:/Users/me/.agent-progress", "C:/Users/me/.agent-progress"), false);
});

test("the panel knows which tasks have a log and which can be removed", () => {
  const running = p.parseTask("a", JSON.stringify({ percent: 5, log: " C:/logs/build.txt " }), NOW);
  assert.equal(running.log, "C:/logs/build.txt");
  assert.equal(p.view(running, NOW, 10).hasLog, true);
  assert.equal(p.view(running, NOW, 10).removable, false);
  const done = p.parseTask("b", '{"state": "done"}', NOW);
  assert.equal(p.view(done, NOW, 10).hasLog, false);
  assert.equal(p.view(done, NOW, 10).removable, true);
});

test("without a start time or progress, the time left is unknown", () => {
  assert.equal(p.remainingSeconds(p.parseTask("a", '{"done": 3, "total": 10}', NOW), NOW), null);
  assert.equal(p.remainingSeconds(p.parseTask("a", '{"state": "done"}', NOW), NOW), 0);
});

test("durations read naturally", () => {
  assert.equal(p.formatDuration(0.2), "1 s");
  assert.equal(p.formatDuration(8), "8 s");
  assert.equal(p.formatDuration(42), "40 s");
  assert.equal(p.formatDuration(58), "1 min");
  assert.equal(p.formatDuration(12 * 60), "12 min");
  assert.equal(p.formatDuration(65 * 60), "1 h 05 min");
  assert.equal(p.formatDuration(null), "");
});

test("a broken or half-written file is ignored", () => {
  assert.equal(p.parseTask("a", '{"done": 3, "tot', NOW), null);
  assert.equal(p.parseTask("a", "[1, 2]", NOW), null);
  assert.equal(p.parseTask("a", "null", NOW), null);
});

test("a running task with no news for a while is shown as stalled", () => {
  const task = p.parseTask("a", JSON.stringify({ percent: 5, updated: minutesAgo(15) }), NOW);
  assert.equal(p.isStale(task, NOW, 10), true);
  assert.equal(p.isStale(task, NOW, 20), false);
  assert.equal(p.view(task, NOW, 10).stale, true);
});

test("the status bar shows the oldest running task, then how many others", () => {
  const first = p.parseTask("a", JSON.stringify({ title: "Voice packs", done: 25, total: 100, started: minutesAgo(20) }), NOW);
  const second = p.parseTask("b", JSON.stringify({ title: "Tests", percent: 50, started: minutesAgo(1) }), NOW);
  assert.equal(p.statusText([second, first], NOW), "$(sync~spin) Voice packs 25% · 1 h 00 min left (+1)");
  const done = p.parseTask("c", JSON.stringify({ title: "Build", state: "done" }), NOW);
  assert.equal(p.statusText([done], NOW), "$(check) Build done");
  assert.equal(p.statusText([], NOW), "");
});

test("a stalled task never hides the tasks that are moving", () => {
  const stalled = p.parseTask("s", JSON.stringify({ title: "Old", percent: 40, started: minutesAgo(30), updated: minutesAgo(15) }), NOW);
  const moving = p.parseTask("m", JSON.stringify({ title: "Build", done: 25, total: 100, started: minutesAgo(20) }), NOW);
  assert.equal(p.statusText([stalled, moving], NOW, 10), "$(sync~spin) Build 25% · 1 h 00 min left (+1)");
  assert.equal(p.statusText([stalled], NOW, 10), "$(warning) Old: no news for 15 min");
  assert.equal(p.view(stalled, NOW, 10).left, "", "no time left for a stalled task");
});

test("the panel view counts with separators and the unit", () => {
  const task = p.parseTask("a", JSON.stringify({ done: 1452, total: 5808, unit: "takes", detail: "Eva" }), NOW);
  const v = p.view(task, NOW, 10);
  assert.equal(v.count, "1,452 / 5,808 takes");
  assert.equal(v.percent, 25);
  assert.equal(v.detail, "Eva");
});

test("the panel lists moving tasks first, then stalled, failed and done", () => {
  const task = (id, fields) => p.parseTask(id, JSON.stringify(fields), NOW);
  const tasks = [
    task("done-old", { state: "done", updated: minutesAgo(4) }),
    task("late", { percent: 10, started: minutesAgo(2) }),
    task("failed", { state: "failed", updated: minutesAgo(1) }),
    task("stalled", { percent: 40, started: minutesAgo(60), updated: minutesAgo(15) }),
    task("done-new", { state: "done", updated: minutesAgo(1) }),
    task("early", { percent: 50, started: minutesAgo(30) }),
  ];
  const order = p.panelOrder(tasks, NOW, 10).map((t) => t.id);
  assert.deepEqual(order, ["early", "late", "stalled", "failed", "done-new", "done-old"]);
  assert.equal(p.summaryText(tasks, NOW, 10), "2 running · 1 stalled · 1 failed · 2 done");
  assert.equal(p.summaryText([tasks[0]], NOW, 10), "", "no summary for a single task");
});

test("the panel says how long a task has run, or when it ended", () => {
  const running = p.parseTask("a", JSON.stringify({ percent: 50, started: minutesAgo(12) }), NOW);
  assert.equal(p.view(running, NOW, 10).when, "running for 12 min");
  const done = p.parseTask("b", JSON.stringify({ state: "done", started: minutesAgo(30), updated: minutesAgo(3) }), NOW);
  const v = p.view(done, NOW, 10, 5);
  assert.equal(v.when, "3 min ago");
  assert.equal(v.whenHint, "Took 27 min. Leaves the list in 2 min");
  assert.deepEqual([v.leavesIn, v.keepFor], [120, 300], "2 of its 5 minutes left");
  const stalled = p.parseTask("c", JSON.stringify({ percent: 40, detail: "step 2", updated: minutesAgo(15) }), NOW);
  assert.equal(p.view(stalled, NOW, 10).note, "no news for 15 min");
  assert.equal(p.view(stalled, NOW, 10).kind, "stalled");
});

test("a command found on its own shows once it has lasted, a quick one never", () => {
  const auto = (fields) => p.parseTask("claude-x", JSON.stringify({ auto: true, heartbeat: false, ...fields }), NOW);
  assert.equal(p.isShown(auto({ started: minutesAgo(0.25) }), NOW, 20), false, "running for 15 s");
  assert.equal(p.isShown(auto({ started: minutesAgo(0.5) }), NOW, 20), true, "running for 30 s");
  assert.equal(p.isShown(auto({ state: "done", started: minutesAgo(1), updated: minutesAgo(0.9) }), NOW, 20), false, "took 6 s");
  assert.equal(p.isShown(auto({ state: "done", started: minutesAgo(3), updated: minutesAgo(1) }), NOW, 20), true, "took 2 min");
  assert.equal(p.isShown(p.parseTask("a", JSON.stringify({ started: minutesAgo(0) }), NOW), NOW, 20), true, "a task that reports itself shows at once");
});

test("a task that says nothing while it runs is never called stalled", () => {
  const quiet = p.parseTask("a", JSON.stringify({ heartbeat: false, started: minutesAgo(40), updated: minutesAgo(40) }), NOW);
  assert.equal(p.kindOf(quiet, NOW, 10), "running");
  assert.equal(p.view(quiet, NOW, 10).when, "running for 40 min");
});

test("an ended task: over, without saying how it went", () => {
  const ended = p.parseTask("a", JSON.stringify({ title: "Build", state: "ended", started: minutesAgo(5), updated: minutesAgo(1) }), NOW);
  const v = p.view(ended, NOW, 10);
  assert.equal(v.kind, "ended");
  assert.equal(v.percent, null, "no 100 %: it may not have finished its work");
  assert.equal(v.removable, true);
  assert.equal(v.leavesIn, 60);
  assert.equal(p.statusText([ended], NOW), "$(circle-outline) Build ended");
  const done = p.parseTask("b", JSON.stringify({ state: "done", updated: minutesAgo(1) }), NOW);
  assert.equal(p.summaryText([ended, done], NOW, 10), "1 done · 1 ended");
});

// Parts: work split across runners or subagents, one line each inside one card.
const task = (id, fields) => p.parseTask(id, JSON.stringify(fields), NOW);

test("a task lists its own parts: their counts add up to its progress", () => {
  const tests = task("tests", {
    title: "Screen tests",
    started: minutesAgo(4),
    parts: [
      { label: "runner 1", done: 12, total: 12, state: "done" },
      { label: "runner 2", done: 6, total: 12, detail: "editor.test.js" },
      { title: "runner 3", done: 3, total: 12 },
      { done: 9, total: 12 },
      "not a part",
    ],
  });
  assert.deepEqual(tests.parts.map((x) => x.title), ["runner 1", "runner 2", "runner 3", "Part 4"]);
  assert.equal(Math.round(p.percentOf(tests)), 63, "30 of 48 tests");
  assert.notEqual(p.remainingSeconds(tests, NOW), null, "a time left from the parts' pace");
  const v = p.view(tests, NOW, 10);
  assert.deepEqual(v.parts.map((x) => [x.title, x.kind, x.percent, x.right]), [
    ["runner 1", "done", 100, "12 / 12"],
    ["runner 2", "running", 50, "6 / 12"],
    ["runner 3", "running", 25, "3 / 12"],
    ["Part 4", "running", 75, "9 / 12"],
  ]);
  assert.match(v.parts[1].hint, /editor\.test\.js/);
  assert.equal(v.count, "30 / 48", "no count of its own: the parts' counts added up");
  assert.equal(p.view(task("t", { parts: [{ done: 2, total: 4, unit: "tests" }] }), NOW, 10).count, "2 / 4 tests", "with the parts' unit");
  assert.equal(p.view(task("t", { done: 1, total: 3, parts: [{ done: 2, total: 4, unit: "tests" }] }), NOW, 10).count, "1 / 3", "its own count, its own unit");
  assert.equal(p.percentOf(task("x", { parts: [{ done: 1, total: 2 }, { detail: "no count" }] })), null, "one part without progress: unknown");
  assert.equal(p.percentOf(task("x", { percent: 10, parts: [{ done: 2, total: 2 }] })), 10, "the task's own progress wins");
});

test("tasks with a parent become the lines of its card, and its card shows them all", () => {
  const parent = task("screens", { title: "Screen tests", started: minutesAgo(10), updated: minutesAgo(9) });
  const runners = [1, 2].map((n) => task(`screens-${n}`, { parent: "screens", title: `runner ${n}`, done: n * 4, total: 8, started: minutesAgo(9), updated: minutesAgo(0.1) }));
  const cards = p.nest([runners[1], parent, runners[0]], NOW);
  assert.equal(cards.length, 1);
  const [card] = cards;
  assert.equal(card.title, "Screen tests");
  assert.deepEqual(card.parts.map((x) => x.title), ["runner 1", "runner 2"]);
  assert.deepEqual(card.files.sort(), ["screens", "screens-1", "screens-2"]);
  assert.equal(p.percentOf(card), 75);
  assert.equal(p.isStale(card, NOW, 5), false, "its lines move: not stuck though its own file is 9 min old");
  assert.equal(parent.parts.length, 0, "the tasks given are left as they are");
  assert.equal(task("self", { parent: "self" }).parent, "", "its own parent: none");
  assert.equal(task("x", { parent: "../up" }).parent, "", "only an id");
});

test("a parent without a file: a card made from its lines, running while one runs", () => {
  const lines = (states) =>
    states.map((state, i) => task(`w${i}`, { parent: "work", parent_title: "Export", title: `worker ${i}`, state, started: minutesAgo(5), updated: minutesAgo(1) }));
  const [running] = p.nest(lines(["done", "running"]), NOW);
  assert.equal(running.id, "work");
  assert.equal(running.title, "Export");
  assert.equal(running.state, "running");
  assert.equal(p.nest(lines(["done", "failed"]), NOW)[0].state, "failed");
  assert.equal(p.nest(lines(["done", "ended"]), NOW)[0].state, "done");
  assert.equal(p.nest(lines(["ended", "ended"]), NOW)[0].state, "ended");
  assert.equal(p.nest([task("w", { parent: "work" })], NOW)[0].title, "work", "no title: its id");
});

test("a session's subagents: one card, \"3 agents\", the command each one runs as its line's note", () => {
  const agent = (id, fields) => task(id, { kind: "agent", parent: "claude-agents-s1", source: "Claude Code", heartbeat: false, auto: true, started: minutesAgo(6), ...fields });
  const tasks = [
    agent("claude-a", { title: "Explore the hooks", state: "done", updated: minutesAgo(5) }),
    agent("claude-b", { title: "Run the tests", updated: minutesAgo(6) }),
    agent("claude-c", { title: "Measure the start", updated: minutesAgo(6) }),
    task("claude-cmd", { parent: "claude-b", title: "npm test", started: minutesAgo(2), heartbeat: false, auto: true }),
    task("claude-old", { parent: "claude-b", title: "npm ci", state: "done", started: minutesAgo(5), updated: minutesAgo(4) }),
  ];
  const [card] = p.nest(tasks, NOW);
  assert.equal(card.title, "3 agents");
  assert.equal(card.state, "running");
  assert.equal(p.view(card, NOW, 10).count, "1 / 3 done");
  assert.equal(p.view(card, NOW, 10).left, "", "how many agents are over says nothing of when the rest will be");
  assert.equal(p.view(card, NOW, 10).note, "", "who runs them is said by the panel");
  assert.equal(card.source, "Claude Code");
  assert.equal(p.isStale(card, NOW, 1), false, "agents say nothing while they work: never stuck");
  const lines = p.view(card, NOW, 10).parts;
  assert.deepEqual(lines.map((x) => [x.title, x.kind, x.percent, x.note]), [
    ["Explore the hooks", "done", null, ""],
    ["Run the tests", "running", null, "npm test"],
    ["Measure the start", "running", null, ""],
  ]);
  assert.equal(lines.find((x) => x.title === "Run the tests").right, "6 min", "how long it has run");
  assert.ok(card.files.includes("claude-cmd") && card.files.includes("claude-old"), "Remove takes the commands' files too");
});

test("an earlier batch of agents is not mixed with the one at work", () => {
  const agent = (id, fields) => task(id, { kind: "agent", parent: "g", auto: true, heartbeat: false, ...fields });
  const tasks = [
    agent("old", { title: "Old", state: "done", started: minutesAgo(30), updated: minutesAgo(20) }),
    agent("early", { title: "Early", state: "done", started: minutesAgo(8), updated: minutesAgo(6) }),
    agent("late", { title: "Late", started: minutesAgo(7), updated: minutesAgo(7) }),
  ];
  const [card] = p.nest(tasks, NOW, 2);
  assert.deepEqual(card.parts.map((x) => x.title), ["Early", "Late"], "Early ended while Late ran; Old long before");
  assert.equal(card.title, "2 agents");
  const over = p.nest([tasks[0]], NOW, 2);
  assert.deepEqual(over, [], "a batch long over: no card");
});

test("parents that loop are cards of their own, and a line's lines are its last level", () => {
  const cards = p.nest([task("a", { parent: "b" }), task("b", { parent: "a" })], NOW);
  assert.deepEqual(cards.map((c) => c.id).sort(), ["a", "b"]);
  const deep = p.nest([task("top", {}), task("l1", { parent: "top" }), task("l2", { parent: "l1" }), task("l3", { parent: "l2" })], NOW);
  assert.equal(deep.length, 1);
  assert.deepEqual(deep[0].parts.map((x) => x.id), ["l1"]);
  assert.deepEqual(deep[0].parts[0].subs.map((x) => x.id), ["l2"]);
});

test("more than eight lines: eight shown, the rest counted", () => {
  const big = task("big", { parts: Array.from({ length: 11 }, (_, i) => ({ label: `part ${i + 1}`, done: i, total: 10 })) });
  const v = p.view(big, NOW, 10);
  assert.equal(v.parts.length, 8);
  assert.equal(v.moreParts, 3);
});

// Agents and scripts: where a card comes from, and a script merged with the command that launched it.
test("a script launched by an agent's command and that command are one card", () => {
  const S = "session-1";
  const command = (id, fields) => task(id, { auto: true, heartbeat: false, source: "Claude Code", session: S, project: "Recorder", background: true, ...fields });
  const cards = p.link([
    command("claude-old", { title: "Earlier command", started: minutesAgo(30), updated: minutesAgo(20), state: "done" }),
    command("claude-run", { title: "Relancer les tests de rythme", command: "node instables.js", started: minutesAgo(10.2) }),
    task("rythme", { title: "Tests de rythme", session: S, started: minutesAgo(10.1), done: 4, total: 5 }),
    // Another conversation's command, started between the two: never taken for this one's.
    command("claude-other", { title: "Another session", session: "session-2", started: minutesAgo(10.15) }),
    task("export", { title: "Export images", started: minutesAgo(3) }),
  ]);
  assert.deepEqual(cards.map((c) => c.id).sort(), ["claude-old", "claude-other", "export", "rythme"], "the command that launched the script is taken in");
  const rythme = cards.find((c) => c.id === "rythme");
  assert.equal(rythme.launch.title, "Relancer les tests de rythme", "the latest command of its session before it, running then");
  assert.equal(rythme.project, "Recorder", "what the command knew");
  const v = p.view(rythme, NOW, 10);
  assert.equal(v.when, "background, 10 min", "since its command started, in the background");
  assert.match(v.whenHint, /Launched by the command "Relancer les tests de rythme"\nnode instables\.js/);
  assert.equal(v.launched, true);
  assert.equal(v.origin, "script");
  const late = p.link([command("claude-x", { started: minutesAgo(9), updated: minutesAgo(8), state: "done" }), task("s", { session: S, started: minutesAgo(5) })]);
  assert.equal(late.length, 2, "a command over before the script started is another piece of work");
  assert.equal(p.link([task("s", { started: minutesAgo(5) }), command("claude-y", { started: minutesAgo(6) })]).length, 2, "a script that names no session is never merged");
});

test("who a card belongs to: the agent's conversation by its name, or the user", () => {
  const names = { s1: { name: "recorder-84", project: "Recorder" } };
  const script = task("a", { session: "s1", source: "Claude Code" });
  assert.deepEqual(p.whoOf(script, names), { key: "session:s1", title: "recorder-84", subtitle: "Claude Code · Recorder", by: "launched by", name: "recorder-84" });
  const command = task("b", { session: "s1", source: "Claude Code", auto: true });
  assert.equal(p.whoOf(command, names).by, "in", "an agent's own work");
  assert.equal(p.whoOf(task("c", { session: "s9", source: "Codex", project: "api", auto: true })).title, "api", "no name: its project");
  assert.equal(p.whoOf(task("c", { session: "s9", source: "Codex", project: "api", auto: true })).subtitle, "Codex", "the project is not said twice");
  assert.deepEqual(p.whoOf(task("d", {})), { key: "you", title: "Run by you", subtitle: "", by: "run by you", name: "" });
  assert.equal(p.originOf(task("e", { auto: true })), "agent");
  assert.equal(p.originOf(task("f", {})), "script");
});

test("a card made from an agent's subagents is the agent's work; one made of a script's workers, a script", () => {
  const [agents] = p.nest([task("a", { kind: "agent", auto: true, parent: "g", session: "s1", started: minutesAgo(1) })], NOW);
  assert.equal(p.originOf(agents), "agent");
  assert.equal(agents.session, "s1", "in its agent's conversation");
  const [workers] = p.nest([task("w1", { parent: "job", started: minutesAgo(1) })], NOW);
  assert.equal(p.originOf(workers), "script");
});

test("an agent's command in the background says so once, in its time", () => {
  const v = p.view(task("c", { auto: true, background: true, detail: "in the background", started: minutesAgo(25) }), NOW, 10);
  assert.equal(v.when, "background, 25 min");
  assert.equal(v.note, "", "not twice");
});

test("two commands the agent sent together: the script goes with the one in the background", () => {
  // The real timing of a Claude Code session (2026-12-15): a background job, then a foreground
  // wait sent in the same answer 785 ms later, and the job's script reporting 35 ms after that.
  const T = NOW - 60000;
  const at = (ms) => new Date(T + ms).toISOString();
  const hook = { auto: true, heartbeat: false, source: "Claude Code", session: "s1" };
  const cards = p.link([
    task("claude-job", { ...hook, title: "Run the five steps", background: true, started: at(0), updated: at(0) }),
    task("claude-wait", { ...hook, title: "Wait for the steps", started: at(785), updated: at(785) }),
    task("steps", { title: "Five steps", session: "s1", started: at(820), done: 2, total: 5 }),
  ]);
  assert.equal(cards.find((c) => c.id === "steps").launch.title, "Run the five steps");
  assert.deepEqual(cards.map((c) => c.id).sort(), ["claude-wait", "steps"], "the wait keeps its card");
  // One after the other (the usual case): the latest before the script, background or not.
  const apart = p.link([
    task("claude-job", { ...hook, title: "Old background job", background: true, started: at(0) }),
    task("claude-run", { ...hook, title: "Run the export", started: at(30000) }),
    task("export", { title: "Export", session: "s1", started: at(30400) }),
  ]);
  assert.equal(apart.find((c) => c.id === "export").launch.title, "Run the export");
});
