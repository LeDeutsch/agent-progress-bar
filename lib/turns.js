"use strict";
// Claude Code's turns: is each conversation working, waiting for the user, done answering, or
// stopped (Esc)?
// The cards (lib/hook.js) follow commands; a turn is the whole answer. One small file per
// conversation in `<progress folder>/turns`, shown on a companion screen (lib/screen.js).
// Pure functions, tested with `node --test`; bin/agent-progress.js writes the files.

/** Tools that are a question to the user by themselves. */
const QUESTIONS = ["AskUserQuestion", "ExitPlanMode"];
/** Notifications that mean the user is expected. */
const WAITING = ["permission_prompt", "elicitation_dialog", "elicitation_url_dialog", "agent_needs_input"];
/** Another tool starting this long after the question: it was answered (calls sent together start at once). */
const MOVED_ON_MS = 5000;

/** The file name of a conversation, or null. */
function turnId(session) {
  return typeof session === "string" && /^[A-Za-z0-9_-]{1,100}$/.test(session) ? session : null;
}

/**
 * The conversation's turn after one event of Claude Code. `before` is what its file holds (or
 * null). Returns the new content, null to delete the file, undefined when nothing changes.
 * What the user typed and what Claude answered are never kept.
 */
function onTurn(event, now, before) {
  if (!event || !turnId(event.session_id)) return undefined;
  const at = now.toISOString();
  const name = event.hook_event_name;
  const project = typeof event.cwd === "string" ? event.cwd.replace(/[\\/]+$/, "").split(/[\\/]/).pop().slice(0, 80) : "";
  const base = { session: event.session_id, source: "Claude Code", project: project || before?.project || "" };
  const set = (state, more = {}) => ({ ...base, state, started: before?.started || at, updated: at, ...more });

  if (name === "UserPromptSubmit") return set("working", { started: at });
  if (name === "SessionEnd") return null;
  // A subagent's questions reach the user too, but its end is not the end of the turn.
  if (name === "PermissionRequest") return set("waiting", { tool: event.tool_name || "" });
  if (name === "Notification") {
    if (!WAITING.includes(event.notification_type) || before?.state === "waiting" || before?.state === "done") return undefined;
    return set("waiting", { tool: "" });
  }
  if (name === "PreToolUse") {
    if (QUESTIONS.includes(event.tool_name)) return set("waiting", { tool: event.tool_name });
    if (before?.state === "waiting" && now - Date.parse(before.updated) > MOVED_ON_MS) return set("working");
    return undefined;
  }
  if (name === "PostToolUse" || name === "PostToolUseFailure") {
    if (before?.state === "waiting" && (!before.tool || before.tool === event.tool_name)) return set("working");
    return undefined;
  }
  // All the calls of a batch resolved: whatever was asked got its answer, allowed or refused (a
  // refused call has no PostToolUse, but it ends its batch).
  if (name === "PostToolBatch") return before?.state === "waiting" ? set("working") : undefined;
  // Esc (or Ctrl+C, or a stop from a client) ended the answer: no Stop comes after it.
  if (name === "Interrupt") return before?.state === "working" || before?.state === "waiting" ? set("stopped", { background: 0 }) : undefined;
  if (name === "Stop") {
    const list = Array.isArray(event.background_tasks) ? event.background_tasks : [];
    const running = list.filter((t) => t && (typeof t.status !== "string" || /run|pend|start|progress/i.test(t.status)));
    return set("done", { background: running.length });
  }
  if (name === "StopFailure") return set("failed");
  return undefined;
}

module.exports = { turnId, onTurn };
