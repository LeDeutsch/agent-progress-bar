"use strict";
// The panel's page. No VS Code API here, so a preview script can render it in a plain browser.
// The page receives { summary, tasks: [view, ...] } messages and updates each card in place, so
// the bars slide smoothly and their animations do not restart every second. Its buttons post
// { cmd: "log" | "remove", id } for a card, { cmd: "connect", agent } or { cmd: "setup" | "guide" |
// "connections" } from the empty panel, { cmd: "tasks" } or { cmd: "connect" | "disconnect" |
// "agent-settings", agent } from the Connections page, { cmd: "notifications-clear" } or
// { cmd: "notification-log", key } from the bell's list; it posts { cmd: "ready" } once loaded.
// A card lists its parts (runners, subagents) one line each. The panel scrolls when the cards do
// not all fit; they turn into rows only when it is too short for a single card (fit()).

/** A plain four-point sparkle for Claude Code's button and mark (not Anthropic's logo). */
const SPARK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 0c.6 4.4 3.6 7.4 8 8-4.4.6-7.4 3.6-8 8-.6-4.4-3.6-7.4-8-8 4.4-.6 7.4-3.6 8-8z"/></svg>';

function panelHtml(nonce) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}';">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style nonce="${nonce}">
  :root {
    --fg: var(--vscode-foreground, #cccccc);
    --muted: var(--vscode-descriptionForeground, #9d9d9d);
    --run: var(--vscode-charts-blue, #3794ff);
    --ok: var(--vscode-charts-green, #89d185);
    --bad: var(--vscode-charts-red, #f14c4c);
    --warn: var(--vscode-charts-yellow, #cca700);
    --track: color-mix(in srgb, var(--fg) 13%, transparent);
    --card: color-mix(in srgb, var(--fg) 4%, transparent);
    --line: var(--vscode-contrastBorder, color-mix(in srgb, var(--fg) 10%, transparent));
    /* The theme's own purple and cyan: an agent's work, a script. */
    --agent-fg: var(--vscode-charts-purple, #b180d7);
    --script-fg: var(--vscode-terminal-ansiCyan, #29b8db);
  }
  [hidden] { display: none !important; }
  body { margin: 0; padding: 10px 14px; font-family: var(--vscode-font-family); font-size: var(--vscode-font-size, 13px); color: var(--fg); }
  .summary { margin: 0 2px; color: var(--muted); font-size: .92em; }
  .tasks { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(260px, 100%), 1fr)); gap: 10px; }
  /* Above the cards: the filter (All, Agents, Scripts) and what runs. */
  .topline { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 12px; margin: 0 0 10px; }
  .seg { display: inline-flex; border: 1px solid var(--line); border-radius: 5px; overflow: hidden; }
  .seg button { padding: 2px 11px; border: none; background: none; color: var(--muted); font: inherit; font-size: .92em; line-height: 1.6; cursor: pointer; }
  .seg button + button { border-left: 1px solid var(--line); }
  .seg button:hover { color: var(--fg); }
  .seg button[aria-pressed="true"] { background: color-mix(in srgb, var(--run) 22%, transparent); color: var(--fg); }
  .seg button:focus-visible { outline: 1px solid var(--vscode-focusBorder, var(--run)); outline-offset: -1px; }
  .none { margin: 18px 0 0; color: var(--muted); text-align: center; }
  /* Where a card comes from: an agent's own work, or a script; who launched it. */
  .icon { display: inline-flex; flex: none; }
  .icon svg { width: 13px; height: 13px; }
  .chip { flex: none; display: inline-flex; align-items: center; gap: 5px; padding: 0 7px 0 5px; border-radius: 9px; font-size: .85em; line-height: 1.6; white-space: nowrap; }
  .chip.agent { color: var(--agent-fg); background: color-mix(in srgb, var(--agent-fg) 16%, transparent); }
  .chip.script { color: var(--script-fg); background: color-mix(in srgb, var(--script-fg) 16%, transparent); }
  .by { display: none; align-items: center; gap: 5px; min-width: 0; overflow: hidden; white-space: nowrap; }
  .by b { overflow: hidden; text-overflow: ellipsis; font-weight: 600; color: var(--fg); }
  .meta.detail { display: none; }
  /* Who launched it keeps its name: the time goes to the next line rather than cut it. */
  .meta.second { flex-wrap: wrap; column-gap: 12px; row-gap: 0; }
  .meta.second > .when { margin-left: auto; }
  body:is(.layout-labels, .layout-columns):not(.rows) .meta.second > .by { display: inline-flex; }
  body:is(.layout-labels, .layout-columns):not(.rows) .meta.second > .note { display: none; }
  body:is(.layout-labels, .layout-columns):not(.rows) .meta.detail:not(.blank) { display: flex; }
  body.layout-columns .chip, body.rows .chip { display: none; }
  .stalled .dnote { color: var(--warn); }
  /* Sections: a heading per agent conversation (then the user's own scripts), its cards under it. */
  .groups { display: flex; flex-direction: column; gap: 14px; }
  .group-head { display: flex; align-items: center; gap: 8px; min-width: 0; margin: 0 2px 8px; color: var(--muted); }
  .group-head::after { content: ""; flex: 1 1 24px; min-width: 24px; height: 1px; background: var(--line); }
  .group-head .icon { color: var(--fg); }
  .group-name { flex: none; max-width: 60%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--fg); font-weight: 600; }
  .group-sub { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: .85em; letter-spacing: .04em; text-transform: uppercase; }
  body.rows .group-head { margin-bottom: 2px; }
  /* As cards, the conversations follow one another: side by side while they fit, then on the
     next line; a conversation with more cards than room wraps its own. */
  /* A section is as wide as its cards (--cards, set by the page), never wider than the panel. */
  body:not(.rows) .groups { flex-direction: row; flex-wrap: wrap; align-items: flex-start; gap: 14px 24px; }
  body:not(.rows) .group { flex: 0 1 calc(var(--cards, 1) * 280px + (var(--cards, 1) - 1) * 10px); min-width: 0; max-width: 100%; }
  @media (max-width: 560px) { body:not(.rows) .group { flex-basis: 100%; } }
  /* Columns: the agents' own work on the left, the scripts on the right; stacked when narrow. */
  .cols { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr); gap: 16px; align-items: start; }
  .col { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
  .col-head { display: flex; align-items: center; gap: 7px; margin: 0 2px; font-weight: 600; }
  .col-count { color: var(--muted); font-weight: 400; }
  .col .tasks { grid-template-columns: repeat(auto-fill, minmax(min(240px, 100%), 1fr)); }
  .link-line { display: flex; align-items: center; gap: 6px; min-width: 0; padding: 5px 10px; border: 1px dashed color-mix(in srgb, var(--fg) 22%, transparent); border-radius: 6px; color: var(--muted); font-size: .92em; }
  .link-line span:last-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .link-line b { color: var(--fg); font-weight: 600; }
  .col-none { margin: 0 2px; color: var(--muted); font-size: .92em; }
  @media (max-width: 560px) { .cols { grid-template-columns: minmax(0, 1fr); } }
  /* Tree: a block per conversation, a line per task, its parts under it. */
  .tree { display: flex; flex-direction: column; gap: 10px; }
  .tgroup { padding: 8px 12px 6px; border: 1px solid var(--line); border-radius: 6px; background: var(--card); }
  .thead { display: flex; align-items: center; gap: 8px; min-width: 0; padding: 2px 0 6px; }
  .thead b { flex: none; max-width: 55%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
  .tsub { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--muted); font-size: .92em; }
  .tright { margin-left: auto; flex: none; color: var(--muted); font-size: .92em; }
  .tbody { display: grid; grid-template-columns: 10px minmax(0, 1fr) minmax(48px, 110px) auto auto; column-gap: 10px; }
  .tblock { --c: var(--run); grid-column: 1 / -1; display: grid; grid-template-columns: subgrid; border-top: 1px solid var(--line); transition: opacity .4s ease; }
  .tblock.stalled { --c: var(--warn); }
  .tblock.done { --c: var(--ok); }
  .tblock.failed { --c: var(--bad); }
  .tblock.ended { --c: var(--muted); }
  .tblock.leaving { opacity: 0; }
  .trow, .tpart { grid-column: 1 / -1; display: grid; grid-template-columns: subgrid; align-items: center; min-height: 26px; }
  .tparts { grid-column: 1 / -1; display: grid; grid-template-columns: subgrid; padding-bottom: 4px; }
  .tdot { width: 8px; height: 8px; border-radius: 50%; background: var(--c); }
  .tblock.running > .trow .tdot { animation: pulse 1.6s ease-in-out infinite; }
  .tname { display: flex; align-items: center; gap: 7px; min-width: 0; }
  .tname .icon { color: var(--muted); }
  .tname .icon.agent { color: var(--agent-fg); }
  .tname .icon.script { color: var(--script-fg); }
  .tt { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tname small { flex: 0 10000 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--muted); font-size: .9em; }
  .mini { height: 4px; overflow: hidden; border-radius: 2px; background: var(--track); }
  .mini > i { display: block; width: 0; height: 100%; border-radius: 2px; background: var(--c); transition: width .6s ease; }
  .tnum { text-align: right; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .tblock:not(.running) > .trow .tnum { color: var(--c); font-weight: 400; }
  .twhen { min-width: 64px; text-align: right; color: var(--muted); font-size: .92em; white-space: nowrap; }
  .tactions { grid-column: 4 / 6; grid-row: 1; justify-self: end; display: flex; gap: 4px; opacity: 0; pointer-events: none; }
  .tactions button { padding: 0 8px; border: 1px solid var(--vscode-button-border, var(--line)); border-radius: 4px; background: var(--vscode-button-secondaryBackground, transparent); color: var(--vscode-button-secondaryForeground, var(--fg)); font: inherit; font-size: .85em; line-height: 1.5; cursor: pointer; }
  .trow:is(:hover, :focus-within) .tactions:not([hidden]) { opacity: 1; pointer-events: auto; }
  .trow:is(:hover, :focus-within):has(.tactions:not([hidden])) :is(.tnum, .twhen) { visibility: hidden; }
  .tpart { --c: var(--run); min-height: 22px; font-size: .92em; }
  .tpart.done { --c: var(--ok); }
  .tpart.failed { --c: var(--bad); }
  .tpart.ended { --c: var(--muted); }
  .tpart .tname { padding-left: 14px; }
  .tpart .tnum { color: var(--muted); font-weight: 400; }
  .tpart .pdot { flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--c); }
  /* Each piece in its own column, whether its neighbors show or not. */
  :is(.trow, .tpart) > :nth-child(1) { grid-column: 1; grid-row: 1; }
  :is(.trow, .tpart) > .tname { grid-column: 2; grid-row: 1; }
  :is(.trow, .tpart) > .mini { grid-column: 3; grid-row: 1; }
  :is(.trow, .tpart) > .tnum { grid-column: 4; grid-row: 1; }
  :is(.trow, .tpart) > .twhen { grid-column: 5; grid-row: 1; }
  .tmore { grid-column: 2 / -1; padding-left: 14px; color: var(--muted); font-size: .92em; }
  @media (max-width: 480px) {
    .tbody { grid-template-columns: 10px minmax(0, 1fr) auto auto; }
    .tbody .mini { display: none; }
    .tname small, .tsub { display: none; }
    :is(.trow, .tpart) > .tnum { grid-column: 3; }
    :is(.trow, .tpart) > .twhen { grid-column: 4; }
    .tactions { grid-column: 3 / 5; }
  }
  .task.leaving { opacity: 0; transform: scale(.97); transition: opacity .4s ease, transform .4s ease; }
  /* A finished card's countdown: the line empties until the card leaves the list. */
  .expire { position: absolute; left: 0; right: 0; bottom: 0; height: 3px; background: var(--track); }
  .expire > i { display: block; height: 100%; background: var(--c); opacity: .75; transition: width 1s linear; }
  .task { --c: var(--run); position: relative; overflow: hidden; display: flex; flex-direction: column; min-width: 0; padding: 12px 14px 10px; border: 1px solid var(--line); border-radius: 6px; background: var(--card); }
  .task.stalled { --c: var(--warn); }
  .task.done { --c: var(--ok); }
  .task.failed { --c: var(--bad); }
  .task.ended { --c: var(--muted); }
  .head { display: flex; align-items: center; gap: 8px; }
  .dot { flex: none; width: 8px; height: 8px; border-radius: 50%; background: var(--c); }
  .running .dot { animation: pulse 1.6s ease-in-out infinite; }
  .title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
  .pct { font-size: 1.15em; font-weight: 600; font-variant-numeric: tabular-nums; }
  .done .pct, .failed .pct, .ended .pct, .stalled .pct { color: var(--c); }
  .done .pct, .failed .pct, .ended .pct { font-size: 1em; }
  .bar { position: relative; height: 6px; margin: 10px 0 8px; overflow: hidden; border-radius: 3px; background: var(--track); }
  .fill { position: absolute; top: 0; bottom: 0; left: 0; width: 0; overflow: hidden; border-radius: 3px; background: var(--c); transition: width .6s ease; }
  .running .fill::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, transparent, rgba(255, 255, 255, .28), transparent); animation: sheen 2.2s linear infinite; }
  .unknown .fill { width: 30%; transition: none; animation: slide 1.4s ease-in-out infinite; }
  .unknown .fill::after { display: none; }
  .meta { display: flex; justify-content: space-between; gap: 12px; color: var(--muted); font-size: .92em; line-height: 1.6; }
  .meta > span:first-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .meta > span:last-child { flex: none; text-align: right; }
  .meta.second { align-items: baseline; }
  .meta.second > .note { white-space: normal; overflow-wrap: anywhere; }
  .left { color: var(--fg); font-weight: 600; }
  .stalled .note { color: var(--warn); }
  /* The parts of a task (runners, subagents): one line each under the count, lined up. */
  .parts { display: grid; grid-template-columns: auto fit-content(50%) minmax(36px, 1fr) auto; column-gap: 8px; row-gap: 5px; margin: 2px 0 8px; font-size: .92em; }
  .part { --pc: var(--run); grid-column: 1 / -1; display: grid; grid-template-columns: subgrid; align-items: center; min-width: 0; }
  .part.done { --pc: var(--ok); }
  .part.failed { --pc: var(--bad); }
  .part.ended { --pc: var(--muted); }
  .pdot { width: 6px; height: 6px; border-radius: 50%; background: var(--pc); }
  .plabel { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pmid { min-width: 0; display: flex; align-items: center; }
  .pbar { flex: 1; height: 4px; overflow: hidden; border-radius: 2px; background: var(--track); }
  .pbar > i { display: block; width: 0; height: 100%; border-radius: 2px; background: var(--pc); transition: width .6s ease; }
  .pnote { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--muted); }
  .part:not(.nobar) .pnote, .part.nobar .pbar { display: none; }
  .pright { color: var(--muted); font-variant-numeric: tabular-nums; text-align: right; white-space: nowrap; }
  .pmore { grid-column: 2 / -1; color: var(--muted); }
  .actions { display: flex; justify-content: flex-end; gap: 6px; margin-top: auto; padding-top: 8px; }
  .actions button { padding: 2px 10px; border: 1px solid var(--vscode-button-border, var(--line)); border-radius: 4px; background: var(--vscode-button-secondaryBackground, transparent); color: var(--vscode-button-secondaryForeground, var(--fg)); font: inherit; font-size: .9em; line-height: 1.6; cursor: pointer; }
  .actions button:hover { background: var(--vscode-button-secondaryHoverBackground, var(--track)); }
  .actions button:focus-visible { outline: 1px solid var(--vscode-focusBorder, var(--run)); outline-offset: 1px; }
  .empty { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; min-height: calc(100vh - 20px); color: var(--muted); text-align: center; }
  .empty p { margin: 0; }
  .empty .actions { justify-content: center; flex-wrap: wrap; margin: 2px 0 0; padding: 0; }
  .empty .actions button { padding: 4px 14px; font-size: 1em; }
  .empty .links { display: flex; flex-wrap: wrap; justify-content: center; gap: 2px 16px; }
  /* The extension's logo (icon.png), drawn with the theme's colors. */
  .logo { width: 44px; height: 44px; }
  .logo .l-bg { fill: color-mix(in srgb, var(--fg) 6%, transparent); stroke: var(--line); }
  .logo .l-dim { fill: color-mix(in srgb, var(--fg) 40%, transparent); }
  .logo .l-track { fill: color-mix(in srgb, var(--fg) 14%, transparent); }
  .logo .l-fill { fill: var(--run); }
  .actions button.primary { border-color: var(--vscode-button-border, transparent); background: var(--vscode-button-background, #0e639c); color: var(--vscode-button-foreground, #ffffff); }
  .actions button.primary:hover { background: var(--vscode-button-hoverBackground, #1177bb); }
  /* Claude Code's button in Claude's own colors: its terracotta, rounded, a plain sparkle. */
  .actions button.claude { display: inline-flex; align-items: center; gap: 7px; border: 1px solid var(--vscode-contrastBorder, transparent); border-radius: 8px; background: #D97757; color: #fff; font-weight: 600; }
  .actions button.claude:hover { background: #C6613F; }
  .claude svg, .mark svg { flex: none; width: 12px; height: 12px; fill: currentColor; }
  /* Help and status read as links: they are not actions on a par with the buttons. */
  .linkish { padding: 1px 2px; border: none; background: none; color: var(--vscode-textLink-foreground, var(--run)); font: inherit; font-size: .92em; cursor: pointer; }
  .linkish:hover { text-decoration: underline; }
  .linkish:focus-visible, .back:focus-visible { outline: 1px solid var(--vscode-focusBorder, var(--run)); outline-offset: 1px; }
  .linkish.connected { display: inline-flex; align-items: center; gap: 6px; color: var(--muted); }
  .linkish.connected::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: var(--ok); }
  /* Connections: one row per tool the panel is connected to (Claude Code for now). */
  .page { display: flex; flex-direction: column; gap: 10px; }
  .back { align-self: flex-start; display: inline-flex; align-items: center; gap: 6px; padding: 2px 4px 2px 0; border: none; background: none; color: var(--muted); font: inherit; font-size: .85em; letter-spacing: .04em; text-transform: uppercase; cursor: pointer; }
  .back:hover { color: var(--fg); }
  .back::before { content: "\\2039"; font-size: 1.6em; line-height: .6; }
  /* The name beside the mark and the button; the details under them, the whole width. */
  .conn { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; grid-template-areas: "mark name action" ". lines lines" ". more more"; align-items: center; gap: 2px 12px; padding: 12px; border: 1px solid var(--line); border-radius: 6px; background: var(--card); }
  .mark { grid-area: mark; display: grid; place-items: center; width: 26px; height: 26px; border-radius: 7px; background: #D97757; color: #fff; }
  .mark svg { width: 13px; height: 13px; }
  .mark.letters { background: color-mix(in srgb, var(--run) 75%, #000); font-size: .78em; font-weight: 700; letter-spacing: .02em; }
  .conn.off .mark { background: var(--track); color: var(--muted); }
  .conn-text { display: contents; }
  .conn-name { grid-area: name; min-width: 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 10px; }
  .conn-lines { grid-area: lines; min-width: 0; line-height: 1.6; }
  .conn .more { grid-area: more; justify-self: start; }
  .conn-name b { font-weight: 600; }
  .conn-who { color: var(--muted); font-size: .92em; overflow-wrap: anywhere; }
  .conn-line { color: var(--muted); font-size: .92em; }
  .conn-line > span + span::before { content: " \\00b7  "; white-space: pre; }
  .conn-line > span { display: inline-block; max-width: 100%; }
  .conn-line .linkish { padding: 0; font-size: 1em; }
  .conn-line.todo { color: var(--warn); }
  #connection-list { display: flex; flex-direction: column; gap: 8px; }
  .conn .actions { grid-area: action; margin: 0; padding: 0; }
  .conn .actions button { padding: 2px 10px; font-size: .92em; }
  /* Disconnect is a quiet way out, not a call to action: small, plain, red only on hover. */
  .conn .actions button.quiet { border-color: transparent; background: none; color: var(--muted); }
  .conn .actions button.quiet:hover { border-color: color-mix(in srgb, var(--bad) 45%, transparent); background: color-mix(in srgb, var(--bad) 10%, transparent); color: var(--bad); }
  .conn .more { display: none; }
  /* Narrow: one line each, cut with "...", and only the first one until "Show more". */
  @media (max-width: 400px) {
    .conn { gap: 4px 10px; padding: 10px; }
    .conn-who, .conn-line { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .conn-line > span { display: inline; }
    .conn:not(.open) .conn-line:not(:first-child) { display: none; }
    .conn.open .conn-line { white-space: normal; }
    .conn.open .conn-line > span { display: inline-block; max-width: 100%; }
    .conn .more { display: inline; padding: 0; font-size: .92em; }
  }
  @media (min-width: 760px) {
    .conn-lines { display: flex; flex-wrap: wrap; }
    .conn-line + .conn-line::before { content: " \\00b7  "; white-space: pre; }
  }
  /* Notifications: the tasks that ended in this window, latest first, one line each. */
  .page-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  #notification-list { display: flex; flex-direction: column; }
  .end { --c: var(--run); display: grid; grid-template-columns: auto minmax(0, 1fr) auto; grid-template-areas: "dot title when" ". detail log"; align-items: center; gap: 2px 10px; padding: 8px 4px; border-bottom: 1px solid var(--line); }
  .end.done { --c: var(--ok); }
  .end.failed { --c: var(--bad); }
  .end.ended { --c: var(--muted); }
  .end .dot { grid-area: dot; }
  .end-title { grid-area: title; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
  .end-when { grid-area: when; color: var(--muted); font-size: .92em; white-space: nowrap; }
  .end-detail { grid-area: detail; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--muted); font-size: .92em; }
  .end-state { color: var(--c); }
  .end .linkish { grid-area: log; justify-self: end; padding: 0; }
  .none { margin: 18px 0 0; color: var(--muted); text-align: center; }
  .confirm { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 16px; margin-bottom: 12px; padding: 10px 14px; border: 1px solid var(--vscode-focusBorder, var(--run)); border-radius: 6px; background: var(--card); }
  .confirm p { margin: 0; font-weight: 600; }
  .confirm .actions { margin: 0; padding: 0; }
  .confirm .actions button { padding: 4px 14px; font-size: 1em; }
  .confirm.alone { flex-direction: column; justify-content: center; min-height: calc(100vh - 20px); margin: 0; padding: 0; border: none; background: none; }
  /* Rows: one line per task, when the cards would not fit the panel (beside the terminal, a short
     panel, many tasks). Each row is a subgrid, so names, numbers and buttons line up. */
  body.rows .summary { margin-bottom: 6px; }
  body.rows .tasks { grid-template-columns: auto minmax(0, max-content) minmax(0, 1fr) auto auto; column-gap: 10px; row-gap: 0; }
  body.rows .task { grid-column: 1 / -1; display: grid; grid-template-columns: subgrid; align-items: center; row-gap: 5px; padding: 6px 8px 7px; border: none; border-bottom: 1px solid var(--line); border-radius: 0; background: none; }
  body.rows .task:is(:hover, :focus-within) { background: var(--card); }
  body.rows .head, body.rows .meta { display: contents; }
  body.rows .dot { grid-column: 1; grid-row: 1; }
  body.rows .title { grid-column: 2; grid-row: 1; }
  body.rows .meta.second > .note { grid-column: 3; grid-row: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--muted); font-size: .92em; }
  body.rows .pct { grid-column: 4; grid-row: 1; font-size: 1em; text-align: right; }
  body.rows .meta > .left { grid-column: 5; grid-row: 1; font-size: .92em; }
  body.rows .count, body.rows .when, body.rows .expire, body.rows .meta.detail { display: none; }
  /* As rows, the parts stay: small lines under the bar, so the runners and the subagents show. */
  body.rows .parts:not([hidden]) { grid-column: 2 / -1; grid-row: 3; margin: 3px 0 1px; row-gap: 2px; font-size: .88em; }
  body.rows .bar { grid-column: 1 / -1; grid-row: 2; height: 3px; margin: 0; }
  body.rows .actions { grid-column: 4 / 6; grid-row: 1; justify-self: end; gap: 4px; margin: 0; padding: 0; opacity: 0; pointer-events: none; }
  body.rows .actions button { padding: 0 8px; font-size: .85em; line-height: 1.5; }
  body.rows .task:is(:hover, :focus-within) .actions { opacity: 1; pointer-events: auto; }
  body.rows .task:is(:hover, :focus-within):has(.actions:not([hidden])) :is(.pct, .left) { visibility: hidden; }
  @media (max-width: 380px) { body.rows .meta.second > .note { display: none; } }
  @keyframes pulse { 50% { opacity: .3; } }
  @keyframes sheen { from { transform: translateX(-100%); } to { transform: translateX(100%); } }
  @keyframes slide { from { left: -30%; } to { left: 100%; } }
  @media (prefers-reduced-motion: reduce) { *, *::after { animation: none !important; transition: none !important; } }
</style>
</head>
<body>
<div class="confirm" id="confirm" hidden>
  <p id="confirm-question"></p>
  <div class="actions">
    <button type="button" class="primary" data-cmd="confirm" id="confirm-ok" title="Writes these lines in the file. Ctrl+Z in the editor undoes it.">Add</button>
    <button type="button" data-cmd="cancel" title="Closes the preview. Nothing is written.">Cancel</button>
  </div>
</div>
<div class="topline" id="topline" hidden>
  <div class="seg" id="filter" role="group" aria-label="Show">
    <button type="button" data-filter="all" title="Every task">All</button>
    <button type="button" data-filter="agents" title="What the agents do themselves: their commands, their subagents">Agents</button>
    <button type="button" data-filter="scripts" title="The tasks that report their own progress, launched by an agent or by you">Scripts</button>
  </div>
  <p class="summary" id="summary"></p>
</div>
<div id="tasks"></div>
<p class="none" id="filtered-none" hidden></p>
<div class="empty" id="empty">
  <svg class="logo" viewBox="0 0 48 48" aria-hidden="true"><rect class="l-bg" x="1" y="1" width="46" height="46" rx="11"/><rect class="l-dim" x="11" y="13" width="20" height="4" rx="2"/><rect class="l-track" x="11" y="21.5" width="26" height="5" rx="2.5"/><rect class="l-fill" x="11" y="21.5" width="17" height="5" rx="2.5"/><rect class="l-dim" x="11" y="31" width="12" height="4" rx="2"/></svg>
  <p>No task running.</p>
  <div class="actions">
    <button type="button" id="agent-connect" hidden></button>
    <button type="button" data-cmd="setup" id="setup" title="Adds a short section to CLAUDE.md, AGENTS.md or another file your AI agent reads, so it shows its long tasks here">Add agent instructions</button>
  </div>
  <div class="links">
    <button type="button" class="linkish" data-cmd="guide" title="Opens a short guide: show any command or script here, with or without an AI agent">How it works</button>
    <button type="button" class="linkish connected" data-cmd="connections" id="agents-connected" hidden title="The commands your agents run show here once they last. Opens the connections."></button>
  </div>
</div>
<section class="page" id="connections" hidden>
  <button type="button" class="back" data-cmd="tasks" title="Back to the tasks">Connections</button>
  <div id="connection-list"></div>
</section>
<section class="page" id="notifications" hidden>
  <div class="page-head">
    <button type="button" class="back" data-cmd="tasks" title="Back to the tasks">Notifications</button>
    <button type="button" class="linkish" data-cmd="notifications-clear" id="notifications-clear" title="Empties this list. The tasks stay in the panel until they leave it.">Clear</button>
  </div>
  <div id="notification-list"></div>
  <p class="none" id="notifications-none">No task ended yet.</p>
</section>
<script nonce="${nonce}">
  const host = typeof acquireVsCodeApi === "function" ? acquireVsCodeApi() : { postMessage() {} };
  const box = document.getElementById("tasks");
  const summary = document.getElementById("summary");
  const topline = document.getElementById("topline");
  const filterBox = document.getElementById("filter");
  const filteredNone = document.getElementById("filtered-none");
  const empty = document.getElementById("empty");
  const confirmBox = document.getElementById("confirm");
  const confirmQuestion = document.getElementById("confirm-question");
  const confirmOk = document.getElementById("confirm-ok");
  const agentConnect = document.getElementById("agent-connect");
  const agentsConnected = document.getElementById("agents-connected");
  const setupButton = document.getElementById("setup");
  const connections = document.getElementById("connections");
  const connectionList = document.getElementById("connection-list");
  const notifications = document.getElementById("notifications");
  const notificationList = document.getElementById("notification-list");
  const notificationsNone = document.getElementById("notifications-none");
  const notificationsClear = document.getElementById("notifications-clear");
  const SPARK = ${JSON.stringify(SPARK)};
  const cards = new Map();

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function button(label, cmd, hint, className = "") {
    const node = el("button", className, label);
    node.type = "button";
    node.dataset.cmd = cmd;
    node.title = hint;
    return node;
  }

  /** Rows opened with "Show more" (narrow panel), kept while the page refreshes. */
  const openRows = new Set();
  let shownConnections = "";

  /**
   * The Connections page: one row per tool, its account, what it did today, where its hooks are.
   * Rebuilt only when something changed, and the focused button keeps the focus.
   */
  function renderConnections(items) {
    const key = JSON.stringify(items);
    if (key === shownConnections) return;
    shownConnections = key;
    const focused = document.activeElement && connectionList.contains(document.activeElement) ? document.activeElement : null;
    const focusKey = focused ? [focused.closest(".conn")?.dataset.id, focused.dataset.cmd || focused.dataset.local].join("|") : "";
    connectionList.replaceChildren(
      ...items.map((c) => {
        const row = el("div", c.state === "connected" || c.state === "outdated" ? "conn" : "conn off");
        row.dataset.id = c.id;
        row.classList.toggle("open", openRows.has(c.id));
        // Claude Code's sparkle, or the tool's letters: never a brand's logo.
        const mark = el("span", c.mark === "spark" ? "mark" : "mark letters", c.mark === "spark" ? undefined : c.mark);
        if (c.mark === "spark") mark.innerHTML = SPARK;
        const name = el("div", "conn-name");
        name.append(el("b", "", c.name));
        if (c.who) name.append(el("span", "conn-who", c.who));
        const lines = el("div", "conn-lines");
        for (const parts of c.lines) {
          const line = el("div", "conn-line");
          for (const part of parts) line.append(el("span", "", part));
          lines.append(line);
        }
        if (c.hooks) {
          const where = el("div", "conn-line");
          const hooks = el("span", "", "Hooks in ");
          hooks.append(button(c.hooksLabel, "agent-settings", "Opens the file", "linkish"));
          where.append(hooks);
          if (c.shell) where.append(el("span", "", c.shell));
          lines.append(where);
        } else if (c.shell && lines.lastElementChild) {
          // Not connected: the shell joins the only line, so nothing hides behind "Show more".
          lines.lastElementChild.append(el("span", "", c.shell));
        }
        if (c.todo) {
          const todo = el("div", "conn-line todo");
          todo.append(el("span", "", c.todo));
          lines.append(todo);
        }
        const text = el("div", "conn-text");
        text.append(name, lines);
        // A narrow panel shows the first line only: the rest on demand.
        if (lines.children.length > 1) {
          const more = el("button", "linkish more", openRows.has(c.id) ? "Show less" : "Show more");
          more.type = "button";
          more.dataset.local = "more";
          text.append(more);
        }
        const action = el("div", "actions");
        if (c.state === "outdated") {
          action.append(button("Update", "connect", "Brings the hooks in " + c.hooksLabel + " up to date, shown side by side before anything is written", "primary"));
        }
        if (c.state === "connected" || c.state === "outdated") {
          action.append(button("Disconnect", "disconnect", "Takes the hooks out of " + c.hooksLabel + ", shown side by side before anything is written", "quiet"));
        } else if (c.state === "available") {
          const claude = c.mark === "spark";
          const connect = button("Connect", "connect", "Adds hooks to " + c.hooksLabel + ", shown side by side before anything is written", claude ? "claude" : "primary");
          if (claude) connect.insertAdjacentHTML("afterbegin", SPARK);
          action.append(connect);
        }
        row.append(mark, text, action);
        return row;
      }),
    );
    if (focusKey) {
      for (const node of connectionList.querySelectorAll("button")) {
        if ([node.closest(".conn")?.dataset.id, node.dataset.cmd || node.dataset.local].join("|") === focusKey) node.focus();
      }
    }
  }
  let shownNotifications = "";

  /** The bell's list: one line per task that ended, latest first. Rebuilt only when it changed. */
  function renderNotifications(items) {
    const key = JSON.stringify(items);
    if (key === shownNotifications) return;
    shownNotifications = key;
    notificationsNone.hidden = items.length > 0;
    notificationsClear.hidden = items.length === 0;
    notificationList.replaceChildren(
      ...items.map((n) => {
        const row = el("div", "end " + n.kind);
        row.dataset.key = n.key;
        row.title = n.hint;
        const title = el("span", "end-title", n.title);
        const detail = el("span", "end-detail");
        detail.append(el("span", "end-state", n.kind));
        if (n.detail) detail.append(" \\u00b7 " + n.detail);
        row.append(el("span", "dot"), title, el("span", "end-when", n.when), detail);
        if (n.hasLog) row.append(button("Open log", "notification-log", "Opens the log this task wrote, in an editor", "linkish"));
        return row;
      }),
    );
  }

  const PART =
    '<span class="pdot"></span><span class="plabel"></span>' +
    '<span class="pmid"><span class="pbar"><i></i></span><span class="pnote"></span></span><span class="pright"></span>';

  /**
   * A card's parts, updated in place (the bars slide instead of starting over), with a "+3 more"
   * line for the ones that do not fit.
   */
  function renderParts(card, parts, more) {
    const box = card.querySelector(".parts");
    box.hidden = parts.length === 0;
    card.dataset.parts = String(parts.length + (more ? 1 : 0));
    const rows = [...box.querySelectorAll(".part")];
    while (rows.length > parts.length) rows.pop().remove();
    parts.forEach((p, i) => {
      let row = rows[i];
      if (!row) {
        row = el("div", "part");
        row.innerHTML = PART;
        box.insertBefore(row, box.querySelector(".pmore"));
        rows.push(row);
      }
      row.className = "part " + p.kind + (p.percent === null ? " nobar" : "");
      row.title = p.hint;
      row.querySelector(".plabel").textContent = p.title;
      row.querySelector(".pbar > i").style.width = (p.percent === null ? 0 : p.percent) + "%";
      row.querySelector(".pnote").textContent = p.note || "";
      row.querySelector(".pright").textContent = p.right || "";
    });
    let line = box.querySelector(".pmore");
    if (!more) {
      if (line) line.remove();
      return;
    }
    if (!line) line = box.appendChild(el("div", "pmore"));
    line.textContent = "+" + more + " more";
  }

  /** An agent's work, a script, a link between them: small line icons drawn with the text color. */
  const ICONS = {
    agent: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2.5" y="5" width="11" height="8.5" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="6" cy="9.2" r="1.1" fill="currentColor"/><circle cx="10" cy="9.2" r="1.1" fill="currentColor"/><path d="M8 5V2.8" stroke="currentColor" stroke-width="1.3"/><circle cx="8" cy="2.2" r="1" fill="currentColor"/></svg>',
    script: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.8" y="2.8" width="12.4" height="10.4" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M4.6 6.2l2.2 1.9-2.2 1.9M8.4 10.4h3" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    link: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6.6 9.4l2.8-2.8M7.4 4.6l1-1a2.6 2.6 0 013.7 3.7l-1 1M8.6 11.4l-1 1a2.6 2.6 0 01-3.7-3.7l1-1" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
  };

  function icon(name) {
    const node = el("span", "icon");
    node.innerHTML = ICONS[name];
    return node;
  }

  /** "launched by recorder-84", "in recorder-84", "run by you", with the matching icon. */
  function whoLine(node, who) {
    node.replaceChildren();
    if (!who || !who.by) return;
    node.append(icon(who.by === "run by you" ? "script" : "agent"), who.by + (who.name ? " " : ""));
    if (who.name) node.append(el("b", "", who.name));
  }

  const CARD =
    '<div class="head"><span class="dot"></span><span class="title"></span><span class="chip"></span><span class="pct"></span></div>' +
    '<div class="bar"><div class="fill"></div></div>' +
    '<div class="meta first"><span class="count"></span><span class="left"></span></div>' +
    '<div class="parts" hidden></div>' +
    '<div class="meta detail"><span class="dnote"></span></div>' +
    '<div class="meta second"><span class="note"></span><span class="by"></span><span class="when"></span></div>' +
    '<div class="actions">' +
    '<button type="button" data-cmd="log" title="Opens the log this task writes, in an editor">Open log</button>' +
    '<button type="button" data-cmd="remove" title="Takes the task off the list and deletes its progress file">Remove</button>' +
    '</div>' +
    '<div class="expire"><i></i></div>';

  function text(card, selector, value, hint) {
    const el = card.querySelector(selector);
    el.textContent = value || "";
    el.title = hint || "";
  }

  /** The whole story of a task in one tooltip: rows and the tree show it on hover. */
  function story(t) {
    const parts = t.parts || [];
    const partLines = parts.map((p) => "  " + p.title + ": " + ([p.note, p.right].filter(Boolean).join(", ") || p.kind));
    if (t.moreParts) partLines.push("  +" + t.moreParts + " more");
    const who = t.who && t.who.by ? t.who.by + (t.who.name ? " " + t.who.name : "") : "";
    return [t.title, t.count, t.left, ...partLines, t.note, who, t.when].filter(Boolean).join("\\n");
  }

  function update(card, t) {
    const known = t.percent !== null;
    card.dataset.id = t.id;
    card.className = "task " + t.kind + (t.kind === "running" && !known ? " unknown" : "");
    text(card, ".title", t.title, t.title);
    text(card, ".pct", t.state !== "running" ? t.state : known ? t.percent + "%" : "");
    const chip = card.querySelector(".chip");
    const origin = t.origin === "agent" ? "agent" : "script";
    if (chip.dataset.origin !== origin) {
      chip.dataset.origin = origin;
      chip.className = "chip " + origin;
      chip.replaceChildren(icon(origin), origin === "agent" ? "Agent" : "Script");
      chip.title = origin === "agent" ? "Something an agent does itself: a command it runs, its subagents" : "A task that reports its own progress";
    }
    // Set through the style object: the page's security policy blocks inline style attributes.
    card.querySelector(".fill").style.width = t.kind === "running" && !known ? "" : (known ? t.percent : 100) + "%";
    text(card, ".count", t.count);
    text(card, ".left", t.left, t.left ? t.leftHint : "");
    text(card, ".note", t.note, t.note);
    text(card, ".dnote", t.note, t.note);
    card.querySelector(".meta.detail").classList.toggle("blank", !t.note);
    whoLine(card.querySelector(".by"), t.who);
    text(card, ".when", t.when, t.whenHint);
    card.querySelector(".first").hidden = !t.count && !t.left;
    card.querySelector(".second").hidden = !t.note && !t.when && !(t.who && t.who.by);
    card.querySelector('[data-cmd="log"]').hidden = !t.hasLog;
    card.querySelector('[data-cmd="remove"]').hidden = !t.removable;
    card.querySelector(".actions").hidden = !t.hasLog && !t.removable;
    const expire = card.querySelector(".expire");
    expire.hidden = t.leavesIn === null || !t.keepFor;
    expire.title = expire.hidden ? "" : t.whenHint;
    if (!expire.hidden) expire.firstChild.style.width = (100 * t.leavesIn) / t.keepFor + "%";
    renderParts(card, t.parts || [], t.moreParts || 0);
    card.title = story(t);
  }

  /** Puts the nodes first in the container, in that order, moving only what is out of place. */
  function place(container, nodes) {
    nodes.forEach((node, i) => {
      if (container.children[i] !== node) container.insertBefore(node, container.children[i] || null);
    });
  }

  /** The groups of the sections and the tree: the agents' conversations in order, the user's own scripts last. */
  function groupsOf(tasks) {
    const groups = new Map();
    for (const t of tasks) {
      const who = t.who || { key: "you", title: "Run by you", subtitle: "" };
      if (!groups.has(who.key)) groups.set(who.key, { who, tasks: [] });
      groups.get(who.key).tasks.push(t);
    }
    return [...groups.values()].sort((a, b) => (a.who.key === "you") - (b.who.key === "you"));
  }

  function groupHead(who) {
    const head = el("div", "group-head");
    head.append(icon(who.key === "you" ? "script" : "agent"), el("span", "group-name", who.title));
    if (who.subtitle) head.append(el("span", "group-sub", who.subtitle));
    head.title = [who.title, who.subtitle].filter(Boolean).join(" · ");
    return head;
  }

  /** The layout drawn last, and what each one keeps from one message to the next. */
  let drawn = "";
  const sections = new Map();
  const columns = {};
  const blocks = new Map();
  const treeGroups = new Map();

  function cardFor(t) {
    let card = cards.get(t.id);
    if (!card) {
      card = document.createElement("div");
      card.innerHTML = CARD;
      cards.set(t.id, card);
    }
    update(card, t);
    return card;
  }

  /** Sections: a heading per conversation, its cards under it. */
  function drawSections(tasks) {
    const order = [];
    for (const { who, tasks: own } of groupsOf(tasks)) {
      let section = sections.get(who.key);
      if (!section) {
        section = el("section", "group");
        section.dataset.key = who.key;
        section.append(groupHead(who), el("div", "tasks"));
        sections.set(who.key, section);
      } else {
        section.firstChild.replaceWith(groupHead(who));
      }
      place(section.lastChild, own.map(cardFor));
      section.style.setProperty("--cards", String(own.length));
      order.push(section);
    }
    place(box, order);
  }

  /** Columns: what the agents do on the left, the scripts on the right. */
  function drawColumns(tasks) {
    for (const side of ["agent", "script"]) {
      if (columns[side]) continue;
      const col = el("div", "col");
      const head = el("div", "col-head");
      head.append(icon(side), side === "agent" ? "Agents" : "Scripts", el("span", "col-count"));
      col.append(head, el("div", "tasks"), el("div", "col-links"), el("p", "col-none", side === "agent" ? "No agent at work." : "No script running."));
      columns[side] = col;
    }
    for (const side of ["agent", "script"]) {
      const own = tasks.filter((t) => (t.origin === "agent") === (side === "agent"));
      const col = columns[side];
      col.querySelector(".col-count").textContent = String(own.length);
      place(col.querySelector(".tasks"), own.map(cardFor));
      col.querySelector(".col-none").hidden = own.length > 0;
    }
    // The agent's side points to the scripts its commands launched.
    const links = columns.agent.querySelector(".col-links");
    links.replaceChildren(
      ...tasks
        .filter((t) => t.origin !== "agent" && t.launched && t.who && t.who.name)
        .map((t) => {
          const line = el("div", "link-line");
          const words = el("span");
          words.append(el("b", "", t.who.name), " runs a script: " + t.title);
          line.append(icon("link"), words);
          line.title = t.whenHint || "";
          return line;
        }),
    );
    columns.agent.querySelector(".col-none").hidden = columns.agent.querySelector(".tasks").children.length > 0 || links.children.length > 0;
    place(box, [columns.agent, columns.script]);
  }

  const BLOCK =
    '<div class="trow"><span class="tdot"></span><span class="tname"><span class="icon"></span><span class="tt"></span><small></small></span>' +
    '<span class="mini"><i></i></span><span class="tnum"></span><span class="twhen"></span>' +
    '<span class="tactions"><button type="button" data-cmd="log" title="Opens the log this task writes, in an editor">Open log</button>' +
    '<button type="button" data-cmd="remove" title="Takes the task off the list and deletes its progress file">Remove</button></span></div>' +
    '<div class="tparts"></div>';

  /** A task as a line of the tree, its parts as lines under it. */
  function blockFor(t) {
    let block = blocks.get(t.id);
    if (!block) {
      block = el("div", "tblock");
      block.innerHTML = BLOCK;
      blocks.set(t.id, block);
    }
    const known = t.percent !== null;
    block.dataset.id = t.id;
    block.className = "tblock " + t.kind + (t.kind === "running" && !known ? " unknown" : "");
    const origin = t.origin === "agent" ? "agent" : "script";
    const kindIcon = block.querySelector(".tname .icon");
    if (kindIcon.dataset.origin !== origin) {
      kindIcon.dataset.origin = origin;
      kindIcon.innerHTML = ICONS[origin];
      kindIcon.className = "icon " + origin;
    }
    block.querySelector(".tt").textContent = t.title;
    block.querySelector(".tname small").textContent = t.count || t.note || "";
    block.querySelector(".mini").hidden = !known;
    block.querySelector(".mini > i").style.width = (known ? t.percent : 0) + "%";
    block.querySelector(".tnum").textContent = t.state !== "running" ? t.state : known ? t.percent + "%" : "";
    // A narrow last column: "6 min" for "running for 6 min" (the tooltip says it all).
    block.querySelector(".twhen").textContent = t.left || (t.when || "").replace(/^running for /, "");
    block.querySelector(".twhen").title = t.left ? t.leftHint : t.whenHint;
    block.querySelector('[data-cmd="log"]').hidden = !t.hasLog;
    block.querySelector('[data-cmd="remove"]').hidden = !t.removable;
    block.querySelector(".tactions").hidden = !t.hasLog && !t.removable;
    block.querySelector(".trow").title = story(t);
    const sub = block.querySelector(".tparts");
    sub.replaceChildren(
      ...(t.parts || []).map((p) => {
        const line = el("div", "tpart " + p.kind);
        const name = el("span", "tname");
        name.append(el("span", "pdot"), el("span", "tt", p.title));
        if (p.note) name.append(el("small", "", p.note));
        const mini = el("span", "mini");
        const fill = el("i");
        fill.style.width = (p.percent === null ? 0 : p.percent) + "%";
        mini.append(fill);
        mini.hidden = p.percent === null;
        line.append(el("span"), name, mini, el("span", "tnum", p.right || ""), el("span", "twhen", p.kind === "running" ? "" : p.kind));
        line.title = p.hint;
        return line;
      }),
    );
    if (t.moreParts) sub.append(el("div", "tmore", "+" + t.moreParts + " more"));
    return block;
  }

  /** Tree: one block per conversation, its tasks as lines, their parts under them. */
  function drawTree(tasks) {
    const order = [];
    for (const { who, tasks: own } of groupsOf(tasks)) {
      let group = treeGroups.get(who.key);
      if (!group) {
        group = el("section", "tgroup");
        group.append(el("div", "thead"), el("div", "tbody"));
        treeGroups.set(who.key, group);
      }
      const head = group.firstChild;
      head.replaceChildren(icon(who.key === "you" ? "script" : "agent"), el("b", "", who.title));
      if (who.subtitle) head.append(el("span", "tsub", who.subtitle));
      const running = own.filter((t) => t.state === "running").length;
      head.append(el("span", "tright", running ? running + " running" : own.length + (own.length === 1 ? " task" : " tasks")));
      place(group.lastChild, own.map(blockFor));
      order.push(group);
    }
    place(box, order);
  }

  /** Draws the tasks in the chosen layout; a new layout starts from an empty box. */
  function draw(layout, tasks) {
    if (layout !== drawn) {
      box.replaceChildren();
      for (const map of [sections, blocks, treeGroups]) map.clear();
      for (const side of Object.keys(columns)) delete columns[side];
      if (layout === "tree") cards.clear();
      drawn = layout;
      document.body.classList.remove("layout-labels", "layout-sections", "layout-tree", "layout-columns");
      document.body.classList.add("layout-" + layout);
      box.className = { labels: "tasks", sections: "groups", tree: "tree", columns: "cols" }[layout];
    }
    if (layout === "sections") drawSections(tasks);
    else if (layout === "columns") drawColumns(tasks);
    else if (layout === "tree") drawTree(tasks);
    else place(box, tasks.map(cardFor));
  }

  /** A card or a line whose task left the list fades out, then goes; a section or a group left empty goes too. */
  function leave(current) {
    const seen = new Set(current.map((t) => t.id));
    for (const map of [cards, blocks]) {
      for (const [id, node] of map) {
        if (seen.has(id) || node.classList.contains("leaving")) continue;
        if (!node.isConnected) {
          map.delete(id);
          continue;
        }
        node.classList.add("leaving");
        setTimeout(() => {
          if (!node.classList.contains("leaving")) return;
          node.remove();
          if (map.get(id) === node) map.delete(id);
          prune();
          updateEmpty();
          fit();
        }, 420);
      }
    }
  }

  function prune() {
    for (const [key, section] of sections) {
      if (!section.lastChild.children.length) {
        section.remove();
        sections.delete(key);
      }
    }
    for (const [key, group] of treeGroups) {
      if (!group.lastChild.children.length) {
        group.remove();
        treeGroups.delete(key);
      }
    }
  }

  /**
   * Cards, and the panel scrolls when there are more than fit; rows (one line per task) only when
   * the panel is too short to show even one card whole: the filter's line, the first heading and
   * the tallest card. Measured with the cards, whatever is on screen, so the choice never flips
   * back and forth. The tree is lines already.
   */
  function fit() {
    const body = document.body;
    body.classList.remove("rows");
    const shown = [...box.querySelectorAll(".task:not(.leaving)")];
    if (drawn === "tree" || !shown.length || box.hidden) return;
    const top = Math.min(...shown.map((card) => card.getBoundingClientRect().top)) + window.scrollY;
    const tallest = Math.max(...shown.map((card) => card.getBoundingClientRect().height));
    body.classList.toggle("rows", top + tallest > window.innerHeight + 1);
  }
  window.addEventListener("resize", fit);

  /** Shows "No task running." once no card is left, the last ones having faded out. */
  let lastMessage = { tasks: [], total: 0, confirm: null, page: "tasks", filter: "all" };
  function updateEmpty() {
    const { tasks, total, confirm, page, filter } = lastMessage;
    const onTasks = page === "tasks" && !confirm;
    empty.hidden = !onTasks || total > 0 || box.children.length > 0;
    topline.hidden = !onTasks || total === 0;
    filteredNone.hidden = !onTasks || total === 0 || tasks.length > 0 || box.querySelector(".leaving") !== null;
    filteredNone.textContent = filter === "agents" ? "No agent at work right now." : "No script right now.";
  }

  document.body.addEventListener("click", (event) => {
    const local = event.target.closest("button[data-local]");
    if (local) {
      const row = local.closest(".conn");
      const open = row.classList.toggle("open");
      if (open) openRows.add(row.dataset.id);
      else openRows.delete(row.dataset.id);
      local.textContent = open ? "Show less" : "Show more";
      shownConnections = "";
      return;
    }
    const pick = event.target.closest("button[data-filter]");
    if (pick) return host.postMessage({ cmd: "filter", value: pick.dataset.filter });
    const button = event.target.closest("button[data-cmd]");
    if (!button) return;
    const card = button.closest(".task, .tblock");
    if (card) return host.postMessage({ cmd: button.dataset.cmd, id: card.dataset.id });
    const end = button.closest(".end");
    if (end) return host.postMessage({ cmd: button.dataset.cmd, key: end.dataset.key });
    // A Connections row, or the empty panel's button, says which agent.
    const row = button.closest(".conn");
    host.postMessage({ cmd: button.dataset.cmd, agent: row ? row.dataset.id : button.dataset.agent || "" });
  });

  window.addEventListener("message", (event) => {
    const tasks = event.data.tasks || [];
    const total = typeof event.data.total === "number" ? event.data.total : tasks.length;
    const layout = ["labels", "sections", "tree", "columns"].includes(event.data.layout) ? event.data.layout : "labels";
    const filter = event.data.filter || "all";
    const confirm = event.data.confirm;
    confirmBox.hidden = !confirm;
    if (confirm) {
      confirmQuestion.textContent = confirm.question;
      confirmOk.textContent = confirm.ok;
    }
    confirmBox.classList.toggle("alone", Boolean(confirm) && total === 0);
    // Claude Code there and not connected: connecting is the main way in, the instructions second;
    // without Claude Code, the instructions are the way in.
    // One button whatever the number of agents: the one found and not connected, by its name, or
    // "Connect an agent" (the Connections page) when there are several.
    const connect = event.data.connectButton || null;
    agentConnect.hidden = !connect;
    if (connect) {
      const claude = connect.agent === "claude";
      agentConnect.className = claude ? "claude" : "primary";
      agentConnect.dataset.cmd = connect.cmd;
      agentConnect.dataset.agent = connect.agent;
      agentConnect.title = connect.cmd === "connect" ? "Adds hooks to its settings, shown before anything is written: the commands it runs show here once they last" : "Opens the connections: the agents on this computer";
      agentConnect.textContent = connect.label;
      if (claude) agentConnect.insertAdjacentHTML("afterbegin", SPARK);
    }
    agentsConnected.hidden = !event.data.connectedText;
    agentsConnected.textContent = event.data.connectedText || "";
    setupButton.classList.toggle("primary", !connect && !(event.data.agents || []).length);
    // The Connections page or the bell's list takes the place of the tasks until its back arrow
    // (a question waiting wins).
    const page = ["connections", "notifications"].includes(event.data.page) && !confirm ? event.data.page : "tasks";
    connections.hidden = page !== "connections";
    notifications.hidden = page !== "notifications";
    box.hidden = page !== "tasks";
    if (page === "connections") renderConnections(event.data.connections || []);
    if (page === "notifications") renderNotifications(event.data.notifications || []);
    summary.textContent = event.data.summary || "";
    filterBox.hidden = layout === "columns";
    for (const b of filterBox.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.filter === filter));
    lastMessage = { tasks, total, confirm, page, filter };
    draw(layout, tasks);
    leave(tasks);
    prune();
    updateEmpty();
    fit();
  });

  host.postMessage({ cmd: "ready" });
</script>
</body>
</html>`;
}

module.exports = { panelHtml, SPARK };
