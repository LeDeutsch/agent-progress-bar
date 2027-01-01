"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const http = require("http");
const path = require("path");
const { once } = require("events");
const screen = require("../lib/screen");
const progress = require("../lib/progress");

const now = Date.parse("2026-11-15T12:00:00Z");
const card = (id, fields, at = now) => ({ ...progress.parseTask(id, JSON.stringify({ started: new Date(at - 60000).toISOString(), ...fields }), at), samples: [] });
const opts = (at = now) => ({ now: at, staleMinutes: 10, names: {} });

function get(port, headers = {}, url = "/tasks") {
  return new Promise((resolve) => http.get({ port, host: "127.0.0.1", path: url, headers: { host: `localhost:${port}`, ...headers } }, (res) => {
    let body = "";
    res.on("data", (d) => (body += d)).on("end", () => resolve({ status: res.statusCode, headers: res.headers, body }));
  }));
}

test("the board keeps what ended after the panel lets go, for an hour, unless it runs again", () => {
  const board = new screen.Board();
  board.update([card("a", { state: "done", command: "secret --token" }), card("b", { done: 1, total: 4 })], [], opts());
  board.update([card("b", { done: 1, total: 4 })], [], opts());
  const { tasks } = board.read(now);
  assert.deepEqual(tasks.map((t) => [t.id, t.kind, t.percent]), [["b", "running", 25], ["a", "done", 100]]);
  assert.ok(!JSON.stringify(tasks).includes("secret"));
  board.update([card("a", {})], [], opts());
  board.update([], [], opts());
  assert.equal(board.read(now).tasks.length, 0);
  board.update([card("a", { state: "failed" })], [], opts());
  board.update([], [], opts(now + screen.KEEP_ENDED_MS + 1));
  assert.equal(board.read(now).tasks.length, 0);
});

// Each server is stopped when its test ends, passed or failed: a failure must not leave the run waiting.
test("answers the widget, refuses web pages and other host names", async (t) => {
  const s = screen.serve(() => ({ ok: true }), { port: 0 });
  t.after(() => s.stop());
  await once(s.server, "listening");
  const { port, address } = s.server.address();
  assert.equal(address, "127.0.0.1");
  const ok = await get(port, { origin: "null" });
  assert.deepEqual([ok.status, ok.body, ok.headers["access-control-allow-origin"]], [200, '{"ok":true}', "null"]);
  assert.equal((await get(port, { origin: "https://example.com" })).status, 403);
  assert.equal((await get(port, { host: `evil.com:${port}` })).status, 403);
  assert.equal((await get(port, {}, "/")).status, 404);
});

test("a second window takes over when the first one closes", async (t) => {
  const a = screen.serve(() => 1, { port: 0 });
  t.after(() => a.stop());
  await once(a.server, "listening");
  const { port } = a.server.address();
  const b = screen.serve(() => 2, { port, retryMs: 20 });
  t.after(() => b.stop());
  await once(b.server, "error");
  a.stop();
  await once(b.server, "listening");
  assert.equal((await get(port)).body, "2");
});

test("the widget may reach the server's port, and nothing else", () => {
  const dir = path.join(__dirname, "..", "widget");
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));
  assert.deepEqual(manifest.permissions, [{ type: "url", domain: "localhost", port: screen.PORT }]);
  assert.ok(fs.readFileSync(path.join(dir, "index.html"), "utf8").includes(`http://localhost:${screen.PORT}/tasks`));
});

test("a page of this computer may read the tasks, a page from elsewhere may not, and each refusal is told", async (t) => {
  const refusals = [];
  const s = screen.serve(() => ({ ok: true }), { port: 0, onRefused: (r) => refusals.push(r) });
  t.after(() => s.stop());
  await once(s.server, "listening");
  const { port } = s.server.address();
  for (const origin of ["null", "file://", "qrc://widget", "http://localhost:5173", "http://127.0.0.1", "https://localhost"]) {
    assert.equal((await get(port, { origin })).status, 200, origin);
  }
  for (const origin of ["https://example.com", "http://localhost.example.com", "http://127.0.0.1.evil.com", "http://10.0.0.5:8080"]) {
    assert.equal((await get(port, { origin })).status, 403, origin);
  }
  assert.equal(refusals.length, 4);
  assert.deepEqual(refusals[0], { host: `localhost:${port}`, origin: "https://example.com" });
});
