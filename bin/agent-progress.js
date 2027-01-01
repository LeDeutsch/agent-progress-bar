#!/usr/bin/env node
"use strict";
// agent-progress: shows a task in the Agent Progress Bar extension without writing JSON by hand.
// See `agent-progress --help`. Writes files in ~/.agent-progress (or $AGENT_PROGRESS_DIR) only.

const { spawn } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const cli = require("../lib/cli");
const hookLib = require("../lib/hook");
const { turnId, onTurn } = require("../lib/turns");
const { formatDuration } = require("../lib/progress");

const HELP = `agent-progress: show a task in the Agent Progress Bar extension.

Wrap a command (the card shows it running, its output is the log, done or failed at the end):
  agent-progress run [--title T] [--id ID] [--parse] [--unit U] [--log FILE] [--parent P] <command...>
    --parse    read progress from the output: the last "12/100", "12 of 100" or "45%"
  Options go before the command; from the command on, everything is the command's own
  ("agent-progress run --title Tests cargo test --release"). A "--" before it works too.

Report progress yourself:
  agent-progress set <id> [--title T] [--done N --total N | --percent P] [--unit U]
                          [--detail D] [--log FILE] [--eta SECONDS] [--state running|done|failed]
                          [--parent P]
  agent-progress done <id> [--detail D]
  agent-progress fail <id> [--detail D]
  agent-progress remove <id>

set keeps the fields it is not given, so "set build --done 42" is enough after the first call.
--parent P shows the task as a line inside the card of task P: work split across several
processes or agents, one id each ("set tests-1 --parent tests --title 'runner 1' --done 3
--total 12"). A parent with no file of its own gets a card made from its lines.
Files go in ~/.agent-progress (AGENT_PROGRESS_DIR to change it).

  agent-progress hook [claude|codex|copilot|gemini] [event]
                        reads an AI coding tool's hook event on stdin (set up by Connect)`;

function folder() {
  return process.env.AGENT_PROGRESS_DIR || path.join(os.homedir(), ".agent-progress");
}

function fileOf(id) {
  return path.join(folder(), `${id}.json`);
}

function read(id) {
  try {
    const data = JSON.parse(fs.readFileSync(fileOf(id), "utf8"));
    return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  } catch {
    return {};
  }
}

function pause(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/** Writes the progress file in one go: a temporary file, then a rename over the old one. */
function write(id, data) {
  writeFile(fileOf(id), data);
}

/** Writes a JSON file in one go, trying the rename again while Windows refuses it. */
function writeFile(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 1));
  for (let attempt = 0; ; attempt += 1) {
    try {
      fs.renameSync(tmp, file);
      return;
    } catch (error) {
      // Windows refuses the rename while the extension is reading the old file: try again.
      if (attempt >= 20 || !["EPERM", "EBUSY", "EACCES"].includes(error.code)) {
        fs.rmSync(tmp, { force: true });
        throw error;
      }
      pause(25);
    }
  }
}

function now() {
  return new Date().toISOString();
}

function needId(words) {
  const id = words[1];
  if (!id) throw new Error(`${words[0]} needs a task id`);
  if (!cli.isValidId(id)) throw new Error(`"${id}" is not a valid id: letters, digits, dot, dash, underscore`);
  return id;
}

/**
 * Launched by an agent's command: the agent's session, so the panel shows the task inside that
 * conversation, merged with the command that launched it. Claude Code gives every command it
 * runs CLAUDE_CODE_SESSION_ID, and the processes it starts keep it.
 */
function launchedBy() {
  const session = process.env.CLAUDE_CODE_SESSION_ID;
  if (!session || !/^[A-Za-z0-9_-]{1,100}$/.test(session)) return {};
  return { session, source: "Claude Code", project: path.basename(process.cwd()) };
}

function set(id, fields) {
  const data = { ...read(id), ...fields };
  if (fields.log) data.log = path.resolve(fields.log);
  if (!data.started) data.started = now();
  if (!data.state) data.state = "running";
  if (!data.session) Object.assign(data, launchedBy());
  data.updated = now();
  write(id, data);
}

function run(options, args) {
  if (!args.length) throw new Error("run needs a command after --");
  const line = cli.commandLine(args);
  const id = options.id || cli.slug(options.title || line);
  if (!cli.isValidId(id)) throw new Error(`"${id}" is not a valid id: letters, digits, dot, dash, underscore`);
  const log = options.log ? path.resolve(options.log) : path.join(folder(), `${id}.log`);
  fs.mkdirSync(path.dirname(log), { recursive: true });
  const logStream = fs.createWriteStream(log);
  logStream.write(`$ ${line}\n`);

  const startedAt = Date.now();
  const data = { title: options.title || line, started: new Date(startedAt).toISOString(), state: "running", log, detail: "" };
  if (options.unit) data.unit = options.unit;
  if (options.parent) data.parent = options.parent;
  Object.assign(data, launchedBy());
  const save = () => {
    data.updated = now();
    try {
      write(id, data);
    } catch {
      // The command matters more than its progress card: keep going.
    }
  };
  save();

  let pending = "";
  let lastLine = "";
  const onOutput = (chunk, target) => {
    target.write(chunk);
    logStream.write(chunk);
    pending += chunk.toString("utf8");
    // Progress bars redraw with \r: each piece is a line of its own.
    const pieces = pending.split(/\r\n|\r|\n/);
    pending = pieces.pop();
    if (pending.length > 4096) pending = pending.slice(-4096);
    for (const piece of pieces) {
      const text = cli.cleanLine(piece);
      if (!text) continue;
      lastLine = text;
      if (options.parse) {
        const found = cli.progressFromLine(text);
        if (found) {
          delete data.done;
          delete data.total;
          delete data.percent;
          Object.assign(data, found);
        }
      }
    }
    data.detail = lastLine.slice(0, 160);
  };

  // Started by the extension's launcher with VS Code's runtime: that switch must not reach the
  // command, or an Electron app it starts would run as plain Node.
  const env = { ...process.env };
  if (env.AGENT_PROGRESS_ELECTRON === "1") {
    delete env.ELECTRON_RUN_AS_NODE;
    delete env.AGENT_PROGRESS_ELECTRON;
  }
  const child = spawn(line, { shell: true, env, stdio: ["inherit", "pipe", "pipe"] });
  child.stdout.on("data", (chunk) => onOutput(chunk, process.stdout));
  child.stderr.on("data", (chunk) => onOutput(chunk, process.stderr));
  // Rewritten every 2 s even when the command is silent: the card never looks stalled while it runs.
  const timer = setInterval(save, 2000);
  // Ctrl+C reaches the command too; wait for it to stop and report how it ended.
  process.on("SIGINT", () => {});

  let ended = false;
  const end = (code, detail) => {
    if (ended) return;
    ended = true;
    clearInterval(timer);
    data.state = code === 0 ? "done" : "failed";
    data.detail = detail;
    save();
    logStream.end(() => {
      process.exitCode = code;
    });
  };
  child.on("error", (error) => end(127, `could not start: ${error.message}`));
  child.on("close", (code, signal) => {
    const tail = cli.cleanLine(pending) || lastLine;
    // The last line of a successful command often says little ("0 passed" of cargo's doc tests):
    // the time it took says more, and Open log has the rest.
    if (code === 0) end(0, `finished in ${formatDuration((Date.now() - startedAt) / 1000)}`);
    else {
      const how = code === null ? `stopped (${signal})` : `exit code ${code}`;
      end(code === null ? 1 : code, tail ? `${how}: ${tail}`.slice(0, 160) : how);
    }
  });
}

/**
 * What Claude Code noted about one of its subagents, next to the session's transcript:
 * `<session>/subagents/agent-<id>.meta.json`, with the id of the Agent call that started it
 * (toolUseId) and its description. Null when it cannot be read (an older Claude Code, a file
 * not written yet). Only that small file is read, never a transcript.
 */
function agentMeta(event, agentId) {
  const id = String(agentId || "").replace(/[^A-Za-z0-9_-]/g, "");
  if (!id) return null;
  const files = [];
  const own = typeof event.agent_transcript_path === "string" ? event.agent_transcript_path : "";
  if (own && path.basename(own) === `agent-${id}.jsonl`) files.push(own.replace(/\.jsonl$/i, ".meta.json"));
  const transcript = typeof event.transcript_path === "string" ? event.transcript_path : "";
  if (transcript && /\.jsonl$/i.test(transcript)) {
    // The session's transcript, or (inside a subagent, in some versions) the subagent's own.
    if (path.basename(path.dirname(transcript)) === "subagents") files.push(path.join(path.dirname(transcript), `agent-${id}.meta.json`));
    else files.push(path.join(transcript.replace(/\.jsonl$/i, ""), "subagents", `agent-${id}.meta.json`));
  }
  for (const file of files) {
    try {
      const meta = JSON.parse(fs.readFileSync(file, "utf8"));
      if (meta && typeof meta.toolUseId === "string") {
        return { toolUseId: meta.toolUseId, description: typeof meta.description === "string" ? meta.description : "" };
      }
    } catch {
      // Not there (yet): the next file, or none.
    }
  }
  return null;
}

/** A turn with no news for this long is forgotten (its conversation closed without a word). */
const TURN_DAYS = 2;

/** A file's text, or "" when it is not there. */
function textOf(file) {
  try {
    return fs.readFileSync(file, "utf8");
  } catch {
    return "";
  }
}

/**
 * Keeps where a Claude Code conversation is (lib/turns.js) in `turns/<session>.json`. The hooks
 * run side by side (the end of a batch and the end of the answer come together): when another
 * event wrote the file while this one was working it out, it is worked out again from what that
 * one wrote, so a late "working" never covers a "done".
 */
function turn(event) {
  const id = turnId(event.session_id);
  if (!id) return;
  const dir = path.join(folder(), "turns");
  const file = path.join(dir, `${id}.json`);
  const now = new Date();
  try {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const text = textOf(file);
      let before = null;
      try {
        before = text ? JSON.parse(text) : null;
      } catch {
        // Half-written by another event: read as new.
      }
      const after = onTurn(event, now, before);
      if (after === undefined) return;
      if (textOf(file) !== text) continue;
      if (after === null) return fs.rmSync(file, { force: true });
      writeFile(file, after);
      break;
    }
    if (event.hook_event_name !== "UserPromptSubmit") return;
    for (const name of fs.readdirSync(dir)) {
      const other = path.join(dir, name);
      if (Date.now() - fs.statSync(other).mtimeMs > TURN_DAYS * 86400000) fs.rmSync(other, { force: true });
    }
  } catch {
    // Locked: the next event will do.
  }
}

/**
 * An AI coding tool's hook event on stdin: `agent-progress hook [claude|codex|copilot|gemini]
 * [event]` (lib/hook.js says what it writes; the event name is given when the tool leaves it out
 * of the event). Never fails and never says anything the tool would act on: whatever happens,
 * the tool goes on as if the hook were not there.
 */
function hook(tool, eventName) {
  let event;
  try {
    // PowerShell puts a byte order mark before the text it passes on: JSON does not allow it.
    event = JSON.parse(fs.readFileSync(0, "utf8").replace(/^﻿/, ""));
  } catch {
    return;
  }
  const agent = hookLib.AGENTS[tool];
  if (!agent) return;
  if (tool === "claude") turn(event);
  // An event that no card follows (a turn's start or end, a batch, a question): no need to read them.
  if (!hookLib.normalize(tool, event, eventName)) return;
  const existing = [];
  try {
    for (const name of fs.readdirSync(folder())) {
      if (!name.startsWith(agent.prefix) || !name.endsWith(".json")) continue;
      const id = name.slice(0, -".json".length);
      const data = read(id);
      if (Object.keys(data).length) existing.push({ id, data });
    }
  } catch {
    // No folder yet.
  }
  const options = { agentMeta: (agentId) => agentMeta(event, agentId) };
  for (const change of hookLib.onEvent(event, new Date(), existing, formatDuration, tool, eventName, options)) {
    try {
      if (change.onlyIfNew) {
        fs.mkdirSync(folder(), { recursive: true });
        // Written only if the end of the command did not come first (both hooks run at once).
        fs.writeFileSync(fileOf(change.id), JSON.stringify(change.data, null, 1), { flag: "wx" });
      } else {
        write(change.id, { ...read(change.id), ...change.data });
      }
    } catch {
      // Already there, or locked: the next event will do.
    }
  }
}

function main(argv) {
  const { options, words, command } = cli.parseArgs(argv);
  const action = words[0];
  if (options.help || !action) {
    console.log(HELP);
    return;
  }
  const fields = cli.fieldsOf(options);
  switch (action) {
    case "run":
      return run(options, command);
    case "set":
      return set(needId(words), fields);
    case "done":
      return set(needId(words), { ...fields, state: "done" });
    case "fail":
      return set(needId(words), { ...fields, state: "failed" });
    case "remove":
      return fs.rmSync(fileOf(needId(words)), { force: true });
    default:
      throw new Error(`unknown action "${action}" (run, set, done, fail, remove, hook)`);
  }
}

if (process.argv[2] === "hook") {
  // Claude Code's hooks were set up before the tool was named: no name is Claude Code.
  const tool = process.argv[3] || "claude";
  try {
    hook(tool, process.argv[4]);
  } catch {
    // Never in the tool's way.
  }
  // Gemini CLI reads the hook's answer as JSON: the empty one changes nothing.
  if (tool === "gemini") process.stdout.write("{}");
  process.exitCode = 0;
} else {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(`agent-progress: ${error.message}`);
    process.exitCode = 2;
  }
}
