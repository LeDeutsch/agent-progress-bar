"use strict";
// The companion screen: a tiny server on this computer only (127.0.0.1), off unless the setting
// `agentProgress.screen` is on, that the iCUE widget (widget/) reads once a second to show the
// tasks on a Corsair Xeneon Edge. Read only: one address, GET, nothing can be changed through it.
// No VS Code API here, tested with plain `node --test`.

const fs = require("fs");
const http = require("http");
const path = require("path");
const progress = require("./progress");

/** Also in widget/manifest.json (iCUE only lets the widget reach this port). */
const PORT = 47615;
/** Another window serves already: try again this often, to take over when it closes. */
const RETRY_MS = 5000;
/** The screen keeps what ended longer than the panel: it is looked at from afar. */
const KEEP_ENDED_MS = 60 * 60000;

/** A card as the widget draws it. No command line and no log: what the screen does not show is not sent. */
function taskOf(task, now, staleMinutes, names) {
  const v = progress.view(task, now, staleMinutes);
  const left = v.kind === "running" ? progress.remainingSeconds(task, now) : null;
  const who = progress.whoOf(task, names);
  return {
    id: task.id,
    title: task.title,
    kind: v.kind,
    percent: v.percent,
    count: v.count,
    left: left === null ? null : Math.round(left),
    detail: v.detail,
    who: who.name,
    started: task.started,
    updated: task.updated,
    parts: v.parts.map((p) => ({ title: p.title, kind: p.kind, percent: p.percent, right: p.right, note: p.note })),
    moreParts: v.moreParts,
  };
}

/** The conversations' turns, from their files (lib/turns.js). */
function readTurns(folder, names) {
  let files = [];
  try {
    files = fs.readdirSync(path.join(folder, "turns")).filter((f) => f.endsWith(".json"));
  } catch {
    return [];
  }
  const turns = [];
  for (const file of files) {
    try {
      const t = JSON.parse(fs.readFileSync(path.join(folder, "turns", file), "utf8"));
      const known = names[t.session] || {};
      turns.push({
        id: t.session,
        title: known.name || t.project || t.source,
        project: known.project || t.project || "",
        state: t.state,
        background: t.background || 0,
        started: Date.parse(t.started),
        updated: Date.parse(t.updated),
      });
    } catch {
      // Half-written or just removed: next second.
    }
  }
  return turns;
}

/**
 * Only programs on this computer: no other host name, and no web page from elsewhere (its Origin is
 * an http or https address). A page of this computer (http://localhost...) may read it: iCUE's
 * documentation does not say how it loads a widget, and a local server is one way.
 */
function isAllowed(req, port) {
  if (!["localhost", "127.0.0.1"].some((h) => req.headers.host === `${h}:${port}`)) return false;
  const origin = req.headers.origin || "";
  if (!/^https?:/i.test(origin)) return true;
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
}

/**
 * Serves `read()` (an object) until stop(). `onError` gets what is not "another window has the
 * port"; `onRefused({ host, origin })` each request turned away, to tell why a screen stays empty.
 */
function serve(read, { port = PORT, retryMs = RETRY_MS, onError = () => {}, onRefused = () => {} } = {}) {
  let stopped = false;
  let retry;
  const server = http.createServer((req, res) => {
    if (!isAllowed(req, server.address().port)) {
      onRefused({ host: req.headers.host || "", origin: req.headers.origin || "" });
      return res.writeHead(403).end();
    }
    if (req.method !== "GET" || req.url.split("?")[0] !== "/tasks") return res.writeHead(404).end();
    res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store", "Access-Control-Allow-Origin": req.headers.origin || "null" });
    res.end(JSON.stringify(read()));
  });
  const listen = () => {
    if (!stopped) server.listen(port, "127.0.0.1");
  };
  server.on("error", (error) => {
    if (error.code !== "EADDRINUSE") onError(error);
    clearTimeout(retry);
    retry = setTimeout(listen, retryMs);
  });
  listen();
  return {
    server,
    stop() {
      stopped = true;
      clearTimeout(retry);
      if (server.listening) server.close();
      server.closeAllConnections?.();
    },
  };
}

/** What the screen shows: the tasks now, and the ones that ended in the last hour. */
class Board {
  constructor() {
    this.tasks = [];
    this.ended = new Map();
    this.turns = [];
  }

  update(cards, turns, { now, staleMinutes, names }) {
    this.tasks = cards.map((card) => taskOf(card, now, staleMinutes, names));
    this.turns = turns;
    for (const task of this.tasks) {
      if (["running", "stalled"].includes(task.kind)) this.ended.delete(task.id);
      else this.ended.set(task.id, task);
    }
    for (const [id, task] of this.ended) if (now - task.updated > KEEP_ENDED_MS) this.ended.delete(id);
  }

  read(now = Date.now()) {
    const ids = new Set(this.tasks.map((t) => t.id));
    return { version: 1, now, turns: this.turns, tasks: [...this.tasks, ...[...this.ended.values()].filter((t) => !ids.has(t.id))] };
  }
}

module.exports = { PORT, KEEP_ENDED_MS, taskOf, readTurns, isAllowed, serve, Board };
