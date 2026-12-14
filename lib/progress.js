"use strict";
// Pure logic: turns progress files into what the status bar and the panel show.
// No VS Code API here, so it is tested with plain `node --test`.

const path = require("path");

/** "ended": over, without knowing how it went (a background command of an agent, seen from outside). */
const STATES = new Set(["running", "done", "failed", "ended"]);

function number(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function time(value) {
  if (typeof value !== "string") return null;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : ms;
}

/** A task id: it names a file in the progress folder. */
const ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;
/** A task lists at most this many parts of its own (`parts`). */
const MAX_PARTS = 50;

/** The fields a task and a part share, from a parsed object. */
function fieldsOf(raw, fallbackTitle, mtime) {
  return {
    title: typeof raw.title === "string" && raw.title.trim() ? raw.title.trim() : fallbackTitle,
    state: STATES.has(raw.state) ? raw.state : "running",
    done: number(raw.done),
    total: number(raw.total),
    percent: number(raw.percent),
    unit: typeof raw.unit === "string" ? raw.unit : "",
    detail: typeof raw.detail === "string" ? raw.detail : "",
    started: time(raw.started),
    updated: time(raw.updated) ?? mtime,
  };
}

/**
 * The `parts` a task lists itself: one script that knows how each of its workers is doing (four
 * test runners, say). Each is { title (or label), done, total, percent, unit, detail, state }.
 */
function partsOf(list, task) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((p) => p && typeof p === "object" && !Array.isArray(p))
    .slice(0, MAX_PARTS)
    .map((p, i) => {
      const label = typeof p.label === "string" && p.label.trim() ? p.label.trim() : `Part ${i + 1}`;
      const part = { id: `${task.id}#${i}`, ...fieldsOf(p, label, task.updated), kind: "", subs: [] };
      // A part says when it started and moved only if it knows better than its task.
      if (part.started === null) part.started = task.started;
      return part;
    });
}

/**
 * Reads one progress file. `id` is the file name without `.json`, `mtime` the file's
 * modification time (ms), used when the file has no `updated` field.
 * Returns null when the text is not a valid progress object.
 */
function parseTask(id, text, mtime) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const task = {
    id,
    ...fieldsOf(raw, id, mtime),
    eta: number(raw.eta_seconds),
    log: typeof raw.log === "string" ? raw.log.trim() : "",
    // Written without the task's help (an agent's command, seen by a hook): shown only once it
    // has lasted a while, so quick commands never flash by.
    auto: raw.auto === true,
    // false: the task says nothing while it runs, so silence does not mean it is stuck.
    heartbeat: raw.heartbeat !== false,
    // Another task's id: this one shows as a line inside that task's card, not as a card.
    parent: typeof raw.parent === "string" && ID.test(raw.parent) && raw.parent !== id ? raw.parent : "",
    // The title of a parent that has no file of its own (its card is made from its parts).
    parentTitle: typeof raw.parent_title === "string" ? raw.parent_title.trim().slice(0, 120) : "",
    // "agent": a subagent an AI agent started (Claude Code's Agent tool), seen by a hook.
    kind: raw.kind === "agent" ? "agent" : "",
    source: typeof raw.source === "string" ? raw.source.slice(0, 40) : "",
    // The agent's session it belongs to: the one that ran it (a hook's card), or the one whose
    // command launched it (a script, through CLAUDE_CODE_SESSION_ID). Its project folder's name.
    session: typeof raw.session === "string" ? raw.session.slice(0, 100) : "",
    project: typeof raw.project === "string" ? raw.project.slice(0, 80) : "",
    // An agent's command sent to the background (a hook's card).
    background: raw.background === true,
    command: typeof raw.command === "string" ? raw.command.slice(0, 300) : "",
    // Filled by the extension: { at, percent } readings of this task over time.
    samples: [],
  };
  task.parts = partsOf(raw.parts, task);
  return task;
}

/**
 * Where a card comes from: "agent", what an agent does itself, seen by a hook (its commands, its
 * subagents); "script", a task that reports its own progress, whoever launched it.
 */
function originOf(task) {
  if (task.origin) return task.origin;
  return task.auto ? "agent" : "script";
}

/** A script's start may be read a little before its command's: the hook writes a moment later. */
const LINK_SLACK_MS = 5000;
/** Commands started this close were sent together by the agent (several calls in one answer). */
const TOGETHER_MS = 2000;

/**
 * Which of the session's commands launched a script: the latest one started before it. Of two
 * the agent sent together, the one in the background: an agent that sends a background command
 * with a foreground one is starting a long job and waiting on it (seen with Claude Code: the
 * wait started 0.8 s after the job, the job's script 35 ms after the wait). Nothing in the
 * command's environment tells them apart: Claude Code gives the session only.
 */
function byLaunch(a, b) {
  if (Math.abs(a.started - b.started) <= TOGETHER_MS && a.background !== b.background) return a.background ? -1 : 1;
  return b.started - a.started;
}

/**
 * A script launched by an agent's command, and that command, are one piece of work: the script's
 * card takes the command in (`launch`: its title, whether it runs in the background, since when)
 * and the command's own card goes. They go together when the script names the agent's session
 * and starts while that command runs (byLaunch picks the command). Returns the cards left.
 */
function link(cards) {
  const commands = cards.filter((c) => originOf(c) === "agent" && c.kind !== "agent" && !(c.parts || []).length && c.session && c.started !== null);
  const taken = new Set();
  for (const card of cards) {
    if (originOf(card) !== "script" || !card.session || card.started === null) continue;
    const [command] = commands
      .filter((c) => c.session === card.session && c.started <= card.started + LINK_SLACK_MS && (c.state === "running" || c.updated >= card.started - LINK_SLACK_MS))
      .sort(byLaunch);
    if (!command) continue;
    card.launch = { id: command.id, title: command.title, command: command.command, background: command.background, started: command.started };
    if (!card.source) card.source = command.source;
    if (!card.project) card.project = command.project;
    taken.add(command.id);
  }
  return cards.filter((c) => !taken.has(c.id));
}

/**
 * Who a card belongs to, for the panel: the agent's conversation (its name when the agent gives
 * one: `names[session]` = { name, project }), or the user's own scripts. { key, title, subtitle,
 * by, name }: `by` is "launched by" (a script an agent launched), "in" (an agent's own work) or
 * "run by you".
 */
function whoOf(card, names = {}) {
  const origin = originOf(card);
  if (!card.session) {
    if (origin === "script") return { key: "you", title: "Run by you", subtitle: "", by: "run by you", name: "" };
    const title = card.source || "Agent";
    return { key: `tool:${title}`, title, subtitle: "", by: "in", name: title };
  }
  const known = names[card.session] || {};
  const project = known.project || card.project || "";
  const title = known.name || project || card.source || "Agent";
  const subtitle = [card.source, project !== title ? project : ""].filter(Boolean).join(" · ");
  return { key: `session:${card.session}`, title, subtitle, by: origin === "script" ? "launched by" : "in", name: title };
}

/** A task's own progress from 0 to 100 (its percent, or its count), or null. */
function ownPercent(task) {
  if (task.percent !== null) return task.percent;
  if (task.done !== null && task.total !== null && task.total > 0) return (100 * task.done) / task.total;
  return null;
}

/**
 * A task's progress from its parts, when it has none of its own and every part knows its own:
 * the counts added up when they all have one (4 runners of 12 tests: 48 tests), else the mean.
 */
function partsPercent(task) {
  const parts = task.parts || [];
  if (!parts.length) return null;
  const percents = parts.map((p) => (p.state === "done" ? 100 : ownPercent(p)));
  if (percents.some((value) => value === null)) return null;
  if (parts.every((p) => p.total !== null && p.total > 0 && (p.state === "done" || p.done !== null))) {
    const total = parts.reduce((sum, p) => sum + p.total, 0);
    const done = parts.reduce((sum, p) => sum + (p.state === "done" ? p.total : Math.min(p.done, p.total)), 0);
    return (100 * done) / total;
  }
  return percents.reduce((sum, value) => sum + value, 0) / percents.length;
}

/** Progress from 0 to 100, or null when unknown. */
function percentOf(task) {
  if (task.state === "done") return 100;
  let value = ownPercent(task);
  if (value === null) value = partsPercent(task);
  return value === null ? null : Math.min(100, Math.max(0, value));
}

/** The time left is estimated from the speed over this last stretch, when there is one. */
const RECENT_MS = 3 * 60000;
/** Readings older than this are dropped. */
const KEEP_MS = 2 * RECENT_MS;

/**
 * Adds a reading of `task` to its earlier ones (one per file update) and returns the list,
 * without readings that are too old to matter.
 */
function addSample(samples, task, now) {
  const percent = percentOf(task);
  const kept = samples.filter((s) => now - s.at <= KEEP_MS);
  if (percent === null || task.state !== "running") return kept;
  const last = kept[kept.length - 1];
  if (last && last.at === task.updated) return kept;
  if (last && percent < last.percent) return [{ at: task.updated, percent }]; // restarted
  return [...kept, { at: task.updated, percent }];
}

/** Percent per second over the last few minutes, or null when there is too little to tell. */
function recentPace(samples, now) {
  const recent = samples.filter((s) => now - s.at <= RECENT_MS);
  if (recent.length < 2) return null;
  const first = recent[0];
  const last = recent[recent.length - 1];
  const span = (last.at - first.at) / 1000;
  if (span < 20 || last.percent <= first.percent) return null;
  return (last.percent - first.percent) / span;
}

/**
 * Seconds left and where the estimate comes from ("task", "recent", "start"), or seconds null
 * when it cannot be told. An `eta_seconds` given by the writer wins (counted down since the last
 * update); then the speed over the last few minutes, which follows a task that speeds up or slows
 * down; then the pace since the start.
 */
function estimate(task, now) {
  if (task.state !== "running") return { seconds: 0, source: "" };
  // Agents that work side by side: how many are over says nothing of when the others will be.
  if (task.noEstimate) return { seconds: null, source: "" };
  if (task.eta !== null && task.eta !== undefined) return { seconds: Math.max(0, task.eta - (now - task.updated) / 1000), source: "task" };
  const percent = percentOf(task);
  if (percent === null) return { seconds: null, source: "" };
  const pace = recentPace(task.samples || [], now);
  if (pace !== null) {
    const fromLast = (100 - percent) / pace - (now - task.updated) / 1000;
    return { seconds: Math.max(0, fromLast), source: "recent" };
  }
  if (task.started === null || percent <= 0) return { seconds: null, source: "" };
  const elapsed = (now - task.started) / 1000;
  if (elapsed <= 0) return { seconds: null, source: "" };
  return { seconds: (elapsed * (100 - percent)) / percent, source: "start" };
}

/** Seconds left, or null when it cannot be told. */
function remainingSeconds(task, now) {
  return estimate(task, now).seconds;
}

/** "8 s", "45 s", "12 min", "1 h 05 min". */
function formatDuration(seconds) {
  if (seconds === null || seconds === undefined) return "";
  if (seconds < 10) return `${Math.max(1, Math.round(seconds))} s`;
  const rounded = Math.round(seconds / 5) * 5;
  if (rounded < 60) return `${rounded} s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return `${hours} h ${String(minutes % 60).padStart(2, "0")} min`;
}

/** A running task that has not been updated for a while: maybe stuck. */
function isStale(task, now, staleMinutes) {
  return task.state === "running" && task.heartbeat && now - task.updated > staleMinutes * 60000;
}

/**
 * Whether the list shows the task. A task found automatically shows once it has lasted
 * `showAfterSeconds`; a quick one never shows at all.
 */
function isShown(task, now, showAfterSeconds) {
  if (!task.auto || task.started === null) return true;
  const end = task.state === "running" ? now : task.updated;
  return (end - task.started) / 1000 >= showAfterSeconds;
}

/** "4 agents", "1 agent". */
function agentsTitle(count) {
  return `${count} ${count === 1 ? "agent" : "agents"}`;
}

/**
 * Whether a part still belongs in its card: it runs, it ended a moment ago, it ended while the
 * parts that run now were already running, or it belongs to this run of its parent. The parts
 * of an earlier batch (agents that ended long before these started, a runner of yesterday's
 * run) are left out.
 */
function inBatch(part, running, parent, now, keepMs) {
  if (part.state === "running" || now - part.updated <= keepMs) return true;
  if (running.length && part.updated >= Math.min(...running.map((p) => p.started ?? p.updated))) return true;
  return Boolean(parent && parent.started !== null && part.updated >= parent.started);
}

/**
 * Tasks with a `parent` go inside their parent's card, as its parts (after the parts it lists
 * itself). A task whose parent is itself a part shows as what that part is doing now (a command
 * a subagent runs); deeper ones are left out. A parent with no file of its own gets a card made
 * from its parts: running while one of them runs, and titled "4 agents" when they are an agent's
 * subagents. Returns the cards as new objects (the tasks given are left as they are), each with
 * `files`: the ids of the progress files it shows, its own and its parts'.
 */
function nest(tasks, now, keepFinishedMinutes = KEEP_FINISHED_MINUTES) {
  const keepMs = keepFinishedMinutes * 60000;
  const byId = new Map(tasks.map((t) => [t.id, t]));
  // The ids from a task up to its card; null when parents loop (then it is a card of its own).
  const chain = (task) => {
    const ids = [task.id];
    for (let t = task; t && t.parent && ids.length < 4; t = byId.get(t.parent)) {
      if (ids.includes(t.parent)) return null;
      ids.push(t.parent);
    }
    return ids;
  };
  const own = new Map();
  const partsOfCard = new Map();
  const subsOfPart = new Map();
  const add = (map, key, task) => map.set(key, [...(map.get(key) || []), task]);
  for (const task of tasks) {
    const ids = chain(task);
    const depth = ids ? ids.length - 1 : 0;
    if (depth === 0) own.set(task.id, task);
    else if (depth === 1) add(partsOfCard, ids[1], task);
    else if (depth === 2) add(subsOfPart, ids[1], task);
  }

  const cards = [];
  for (const id of new Set([...own.keys(), ...partsOfCard.keys()])) {
    const parent = own.get(id) || null;
    const children = (partsOfCard.get(id) || [])
      .map((child) => {
        const subs = subsOfPart.get(child.id) || [];
        return { ...child, parts: [], subs, files: [child.id, ...subs.map((s) => s.id)] };
      })
      .sort((a, b) => (a.started ?? a.updated) - (b.started ?? b.updated) || a.id.localeCompare(b.id, "en", { numeric: true }));
    const running = children.filter((p) => p.state === "running");
    const kept = children.filter((p) => inBatch(p, running, parent, now, keepMs));
    const files = children.flatMap((p) => p.files);
    const lastMove = Math.max(...kept.map((p) => Math.max(p.updated, ...p.subs.map((s) => s.updated))));
    if (parent) {
      const card = { ...parent, parts: [...parent.parts, ...kept], files: [parent.id, ...files] };
      // Parts that move keep a running card from looking stuck.
      if (card.state === "running" && kept.length) card.updated = Math.max(card.updated, lastMove);
      cards.push(card);
      continue;
    }
    if (!kept.length) continue;
    const over = kept.filter((p) => p.state !== "running");
    let state = "done";
    if (running.length) state = "running";
    else if (over.some((p) => p.state === "failed")) state = "failed";
    else if (over.every((p) => p.state === "ended")) state = "ended";
    const starts = kept.map((p) => p.started).filter((s) => s !== null);
    // Subagents: "3 agents", and how many are over. Other parts: their own progress, added up.
    const agents = kept.filter((p) => p.kind === "agent");
    cards.push({
      id,
      title: agents.length ? agentsTitle(agents.length) : kept.find((p) => p.parentTitle)?.parentTitle || id,
      state,
      done: agents.length ? agents.filter((p) => p.state !== "running").length : null,
      total: agents.length ? agents.length : null,
      percent: null,
      unit: agents.length ? "done" : "",
      // Who runs them is said by the panel (its heading, or "in ..." under the card).
      detail: "",
      started: starts.length ? Math.min(...starts) : null,
      updated: lastMove,
      eta: null,
      log: "",
      auto: false,
      heartbeat: kept.some((p) => p.heartbeat),
      parent: "",
      parentTitle: "",
      kind: "",
      source: kept[0].source,
      session: kept[0].session,
      project: kept[0].project,
      background: false,
      command: "",
      // Made of an agent's subagents or commands: the agent's work; else a script's parts.
      origin: kept.every((p) => originOf(p) === "agent") ? "agent" : "script",
      samples: [],
      parts: kept,
      files,
      noEstimate: agents.length > 0,
    });
  }
  return cards;
}

/** The parts shown in a card; the others are counted in a "+3 more" line. */
const SHOWN_PARTS = 8;

/**
 * What a card shows for one part: a bar when its progress is known, else what it is doing (the
 * command a subagent runs, or its detail); on the right, its count, its percentage or its time.
 */
function partView(part, now) {
  // A bar only for a part that counts its progress: a subagent shows what it is doing instead.
  const own = ownPercent(part);
  const percent = own === null ? null : part.state === "done" ? 100 : own;
  let count = "";
  if (part.done !== null && part.total !== null) count = `${part.done.toLocaleString("en-US")} / ${part.total.toLocaleString("en-US")}`;
  const end = part.state === "running" ? now : part.updated;
  const took = part.started !== null ? formatDuration(Math.max(0, (end - part.started) / 1000)) : "";
  const doing = (part.subs || []).filter((s) => s.state === "running").sort((a, b) => (b.started ?? b.updated) - (a.started ?? a.updated))[0];
  const note = doing ? doing.title : part.detail;
  const right = count || (percent !== null && part.state === "running" ? `${Math.floor(percent)}%` : "") || took;
  const when = part.state === "running" ? (took ? `running for ${took}` : "") : `${part.state}${took ? `, took ${took}` : ""}`;
  return {
    id: part.id,
    title: part.title,
    kind: part.state,
    percent: percent === null ? null : Math.floor(Math.min(100, Math.max(0, percent))),
    note,
    right,
    hint: [part.title, count && part.unit ? `${count} ${part.unit}` : count, note, when].filter(Boolean).join("\n"),
  };
}

/** "running", "stalled", "done", "failed" or "ended": what the panel colors a task by. */
function kindOf(task, now, staleMinutes) {
  if (task.state === "running") return isStale(task, now, staleMinutes) ? "stalled" : "running";
  return task.state;
}

function clock(ms) {
  return new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

/** How long a finished task stays in the list, unless the setting says otherwise. */
const KEEP_FINISHED_MINUTES = 2;

/**
 * What the panel shows for one task. A finished task also says how long it stays in the list:
 * `leavesIn` of `keepFor` seconds, drawn as a line that empties.
 */
function view(task, now, staleMinutes, keepFinishedMinutes = KEEP_FINISHED_MINUTES) {
  const percent = percentOf(task);
  const kind = kindOf(task, now, staleMinutes);
  const { seconds: left, source } = estimate(task, now);
  const ago = formatDuration(Math.max(0, (now - task.updated) / 1000));
  let count = "";
  // Its own count, else its parts' added up when each one counts (4 runners of 12: 34 / 48).
  const parts = task.parts || [];
  let counted = task.done !== null && task.total !== null ? { done: task.done, total: task.total, unit: task.unit } : null;
  if (!counted && parts.length && parts.every((part) => part.total !== null && (part.done !== null || part.state === "done"))) {
    counted = {
      done: parts.reduce((sum, part) => sum + (part.state === "done" ? part.total : Math.min(part.done, part.total)), 0),
      total: parts.reduce((sum, part) => sum + part.total, 0),
      unit: task.unit || parts.find((part) => part.unit)?.unit || "",
    };
  }
  if (counted) {
    count = `${counted.done.toLocaleString("en-US")} / ${counted.total.toLocaleString("en-US")}`;
    if (counted.unit) count += ` ${counted.unit}`;
  }
  let when = "";
  let whenHint = "";
  // In an agent's background: since its command started ("background, 10 min").
  const launch = task.launch || null;
  const inBackground = launch ? launch.background : task.background && originOf(task) === "agent";
  const since = launch && launch.started !== null ? Math.min(launch.started, task.started ?? launch.started) : task.started;
  if (kind === "running" && since !== null) {
    const length = formatDuration(Math.max(0, (now - since) / 1000));
    when = inBackground ? `background, ${length}` : `running for ${length}`;
    whenHint = `Started at ${clock(since)}`;
  }
  const launchHint = launch ? [`Launched by the command "${launch.title}"`, launch.command && launch.command !== launch.title ? launch.command.split(/\r?\n/)[0] : ""].filter(Boolean).join("\n") : "";
  // "in the background" says the same as "background, 10 min".
  const detail = inBackground && task.detail === "in the background" ? "" : task.detail;
  let leavesIn = null;
  let keepFor = null;
  if (kind === "done" || kind === "failed" || kind === "ended") {
    when = `${ago} ago`;
    const hints = [];
    if (task.started !== null) hints.push(`Took ${formatDuration(Math.max(0, (task.updated - task.started) / 1000))}`);
    keepFor = Math.max(0, keepFinishedMinutes * 60);
    leavesIn = Math.min(keepFor, Math.max(0, keepFor - (now - task.updated) / 1000));
    hints.push(`Leaves the list in ${formatDuration(leavesIn)}`);
    whenHint = hints.join(". ");
  }
  return {
    id: task.id,
    title: task.title,
    state: task.state,
    kind,
    stale: kind === "stalled",
    percent: percent === null ? null : Math.floor(percent),
    count,
    // A stalled task's time left means nothing: the panel says "no news" instead.
    left: kind === "running" && left !== null ? `${formatDuration(left)} left` : "",
    leftHint: LEFT_HINTS[source] || "",
    detail,
    note: kind === "stalled" ? `no news for ${ago}` : detail,
    when,
    whenHint: [whenHint, launchHint].filter(Boolean).join("\n"),
    origin: originOf(task),
    launched: Boolean(launch),
    updatedAgo: ago,
    hasLog: task.log !== "",
    // A running task would come back on its next update: only the others can be removed.
    removable: kind !== "running",
    leavesIn,
    keepFor,
    parts: (task.parts || []).slice(0, SHOWN_PARTS).map((part) => partView(part, now)),
    moreParts: Math.max(0, (task.parts || []).length - SHOWN_PARTS),
  };
}

/** A progress file with no update for `hours`: its task is long over (or its writer is gone). */
function isOld(task, now, hours) {
  return hours > 0 && now - task.updated > hours * 3600000;
}

/** True when `file` is inside `folder` (not the folder itself, not next to it). */
function isInside(folder, file) {
  const rel = path.relative(path.resolve(folder), path.resolve(file));
  return rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel);
}

const LEFT_HINTS = {
  task: "Estimated by the task",
  recent: "From the speed over the last 3 minutes",
  start: "From the pace since the start",
};

const ORDER = { running: 0, stalled: 1, failed: 2, done: 3, ended: 3 };

/** Panel order: moving tasks (oldest first), then stalled, failed, and done (latest first). */
function panelOrder(tasks, now, staleMinutes) {
  return [...tasks].sort((a, b) => {
    const ka = ORDER[kindOf(a, now, staleMinutes)];
    const kb = ORDER[kindOf(b, now, staleMinutes)];
    if (ka !== kb) return ka - kb;
    if (ka >= ORDER.failed) return b.updated - a.updated;
    return (a.started ?? a.updated) - (b.started ?? b.updated);
  });
}

/** "2 running · 1 done" above the list, or "" when there is only one task. */
function summaryText(tasks, now, staleMinutes) {
  if (tasks.length < 2) return "";
  const counts = { running: 0, stalled: 0, failed: 0, done: 0, ended: 0 };
  for (const task of tasks) counts[kindOf(task, now, staleMinutes)] += 1;
  return Object.entries(counts)
    .filter(([, n]) => n > 0)
    .map(([kind, n]) => `${n} ${kind}`)
    .join(" · ");
}

/**
 * The status bar text, or "" to hide it. Tasks that are moving come first, oldest first; a
 * stalled task only shows when nothing else runs.
 */
function statusText(tasks, now, staleMinutes = 10) {
  const running = tasks.filter((t) => t.state === "running").sort((a, b) => (a.started ?? a.updated) - (b.started ?? b.updated));
  const others = running.length > 1 ? ` (+${running.length - 1})` : "";
  const moving = running.filter((t) => !isStale(t, now, staleMinutes));
  if (moving.length) {
    const first = moving[0];
    const percent = percentOf(first);
    const left = remainingSeconds(first, now);
    let text = `$(sync~spin) ${first.title}`;
    if (percent !== null) text += ` ${Math.floor(percent)}%`;
    if (left !== null) text += ` · ${formatDuration(left)} left`;
    return text + others;
  }
  if (running.length) {
    const first = running[0];
    return `$(warning) ${first.title}: no news for ${formatDuration((now - first.updated) / 1000)}${others}`;
  }
  const failed = tasks.find((t) => t.state === "failed");
  if (failed) return `$(error) ${failed.title} failed`;
  const done = tasks.find((t) => t.state === "done");
  if (done) return `$(check) ${done.title} done`;
  const ended = tasks.find((t) => t.state === "ended");
  if (ended) return `$(circle-outline) ${ended.title} ended`;
  return "";
}

module.exports = {
  ID,
  parseTask,
  originOf,
  link,
  whoOf,
  LINK_SLACK_MS,
  ownPercent,
  percentOf,
  nest,
  partView,
  SHOWN_PARTS,
  addSample,
  recentPace,
  estimate,
  remainingSeconds,
  formatDuration,
  isStale,
  isShown,
  kindOf,
  KEEP_FINISHED_MINUTES,
  view,
  isOld,
  isInside,
  panelOrder,
  summaryText,
  statusText,
};
