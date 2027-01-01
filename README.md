# Agent Progress Bar

When an AI agent starts something long in the background (a build, a big batch of files, model work...), you usually get no sign of life until it is over. This extension gives you one: a progress bar and the time left, in the VS Code status bar, with a panel of progress cards next to the terminal when you click it.

It works with any agent, and with any command or script too: put `agent-progress run` in front of a command, or have a script write a small JSON file. With Claude Code, Codex, GitHub Copilot and Gemini CLI, one click is enough: connect them, and every command they run that lasts shows up on its own. Work split across several runners, processes or subagents shows as one card, with a line for each. The extension reads the progress folder once a second.

![The Agent Progress panel next to the terminal: several tasks running, one stalled, one failed, two done](media/screenshot.png)

## Install

1. Download the `.vsix` file from the [latest release](https://github.com/LeDeutsch/agent-progress-bar/releases/latest).
2. In VS Code (or Cursor, Windsurf, VSCodium): **Extensions** view, `...` menu at the top, **Install from VSIX...**, then pick the file.

It is not on the VS Code Marketplace yet. To update, install the newer `.vsix` the same way.

From the source: Command Palette, **Developer: Install Extension from Location...**, then pick the folder. `npm run package` builds the `.vsix` (with the official `@vscode/vsce` tool).

## Getting started

Open the **Agent Progress** panel (next to the terminal, or click the status bar). While nothing runs, it shows these buttons:

- **Connect Claude Code** (in Claude's colors), the name of another tool found on your computer, or **Connect an agent** when there are several: see [Connect your agents](#connect-your-agents-their-commands-on-their-own). Once connected, the panel says **Claude Code connected** (or **2 agents connected**) instead; click it for the **Connections** page.
- **Add agent instructions**: adds a short section to the file your AI agent reads, or copies it. The list offers `CLAUDE.md` (Claude Code), `AGENTS.md` (Codex, Copilot, Cursor and most others), `.cursor/rules/agent-progress.mdc` (a Cursor rule applied in every chat), `.github/copilot-instructions.md` (GitHub Copilot), `GEMINI.md` (Gemini CLI) and your global `~/.claude/CLAUDE.md`. It tells the agent to run its long commands through `agent-progress`. Before anything is written, the change shows side by side with your file, and you click **Add** or **Cancel** (in the panel, or the check and cross above the preview; closing the preview cancels); the rest of the file is left as it is, and Ctrl+Z in the editor undoes it. Clicking it again updates the section instead of adding a second one.
- **How it works**: a short guide to show any command or script in the panel, without an AI agent.

## What you see

- In the status bar: `Voice packs 42% · 35 min left`, and `(+1)` when other tasks run too.
- Click it: the **Agent Progress** panel opens next to the terminal (you can drag it to a side bar). The split button at its top puts it **beside the terminal**, both side by side in the bottom panel; clicking it again puts it back in its own tab. One card per task, with the count (`2,440 / 5,808 takes`), the time left, a detail line and how long it has run. Several agents at once each get their own card: running tasks first, then stalled, failed and done.
- Work split in parts (tests spread over four runners, a job shared by several processes, an agent's subagents) is one card with a line per part: its own bar and count, or what it is doing right now, and how long it has run. The card's bar adds the parts up. Up to eight lines, then `+3 more`.

![Two cards: 3 agents, one done and two running, each with the command it runs; screen tests on four runners, each with its bar and count](media/parts.png)

- **Agents and scripts**. A card is either an agent's own work (a command it runs, its subagents) or a **script**, a task that reports its own progress. When an agent's command launches a script, the two are **one card**: the script's progress, with **launched by** and the conversation's name (`recorder-84`), and how long the command has run (`background, 10 min`). Hover the time for the command that launched it.
- **Layouts**, in the `...` menu above the panel (**Choose Layout**) or the setting `agentProgress.layout`:
  - **Sections** (the default): a heading per agent conversation, its cards under it, then the scripts you run yourself.
  - **Labels**: the cards side by side, each labeled **Agent** or **Script**, with who launched it.
  - **Tree**: one block per conversation, its tasks as lines and their parts under them. The most compact.
  - **Columns**: what the agents do on the left, the scripts on the right.
- **All / Agents / Scripts** above the cards filters them, and stays as you left it. A script an agent launched is under Scripts.
- **Open in New Window**, the button after **Clear Finished Tasks**: the tasks in a window of their own, to keep on a second screen like a dashboard.
- With more cards than room, the panel scrolls: widen it, or **Open in New Window**, to see them all. In **Sections**, the conversations sit side by side while they fit. Only a panel too short for a single card turns them into rows: one line per task with its name, what it is doing, the percentage, the time left and a thin bar, and its parts as small lines under it. Hover a row (or reach it with the keyboard) for its buttons and the rest of its story.
- **Open log** on a card opens the log the task writes, scrolled to the latest lines: what the agent is doing right now. **Remove** takes a finished, failed or stalled task off the list.
- The time left follows the speed of the last 3 minutes, so it adjusts when a task speeds up or slows down. Hover it to see where the estimate comes from.
- A task with no news for 10 minutes is shown as stalled (yellow).
- The **bell** at the top of the panel, next to **Clear Finished Tasks**, keeps the tasks that ended since the window opened, latest first: done, failed or ended, with their count or last word, and **Open log**. While some wait to be read, the bell gets a dot and the panel's tab a number. No pop-up in the corner of VS Code: turn `agentProgress.notify` on if you want those too.
- The colors follow your VS Code theme, light, dark or high contrast.

## Try it

In the extension's settings, click **Show demo tasks** (or run **Agent Progress: Show or Hide Demo Tasks** from the Command Palette). Five made-up tasks show in the panel and the status bar for a minute: a build with a count and the time left, a model training with a percentage, a stalled task, tests spread over four runners, which end after 20 seconds and ring the bell, and a command of a made-up agent, which launched the training and the tests. They live in memory only: nothing is written to the progress folder. Click again to hide them.

From the source folder, `npm run demo` does the same with real progress files for 90 seconds, plus a log, a task with no known progress and a failure.

## The `agent-progress` command

The easiest way to show a task: no JSON to write.

Wrap any command. Its card shows it running, **Open log** shows its output, and it turns done or failed by itself at the end:

```sh
agent-progress run --title "Tests" cargo test --release
agent-progress run --title "Voice packs" --parse --unit takes python make_voices.py
```

Options go before the command; from the command on, everything is passed to it as is (a `--` before the command works too). With `--parse`, the progress is read from the output: the last `12/100`, `12 of 100` or `45%` it prints. The output still shows in the terminal, and the command's exit code is passed on.

Or report progress yourself, one line per update (`set` keeps the fields it is not given):

```sh
agent-progress set build --title "Build" --done 0 --total 120 --unit files
agent-progress set build --done 42
agent-progress done build        # or: agent-progress fail build --detail "disk full"
```

Work split across several processes: give each one its own id and `--parent` with the id of the whole task. They show as lines in its card, and each process writes only its own file, so they never overwrite each other:

```sh
agent-progress set tests --title "Screen tests"      # the card (optional: without it, the card is named "tests")
agent-progress set tests-1 --parent tests --title "runner 1" --done 3 --total 12 --unit tests
agent-progress set tests-2 --parent tests --title "runner 2" --done 7 --total 12 --unit tests
```

`run` takes `--parent` too. `agent-progress --help` lists everything.

Where it is: the extension writes two small launchers in `~/.agent-progress/bin` at each start (`agent-progress` for bash and zsh, `agent-progress.cmd` for Windows). They run the command with VS Code's own runtime, so Node.js is not needed, and they follow the updates of the extension. That folder is on the PATH of every terminal VS Code opens (open a new one after installing); other programs, AI agents included, call the launcher by its full path, which is what the agent instructions do. To have a plain `agent-progress` everywhere, add `~/.agent-progress/bin` to your PATH, or run `npm link` in the extension's source folder (Node.js needed).

## Reporting progress

Write one JSON file per task in `~/.agent-progress/` (on Windows: `C:\Users\<you>\.agent-progress\`). The file name is the task id: `voice-packs.json`. Rewrite it as the task moves on.

```json
{
  "title": "Voice packs",
  "done": 2440,
  "total": 5808,
  "unit": "takes",
  "detail": "Eva done, Lucas 1,536 / 2,904",
  "started": "2026-11-15T10:12:00Z",
  "state": "running",
  "log": "C:/work/voices/make.log"
}
```

| Field | Needed | Meaning |
|---|---|---|
| `title` | no | What the task is. Default: the file name. |
| `done`, `total` | one of the two ways | Progress as a count. |
| `percent` | one of the two ways | Progress from 0 to 100, if you have no count. |
| `unit` | no | Shown after the count: `takes`, `files`, `tests`. |
| `detail` | no | One line about what is happening right now. |
| `started` | for the time left | When the task started (ISO 8601). Used for the time left until the extension has seen a few minutes of progress. |
| `eta_seconds` | no | Your own estimate of the time left, if you know better. |
| `state` | no | `running` (default), `done`, `failed`, or `ended` (over, without knowing how it went). |
| `log` | no | A log file the task writes, for the **Open log** button. Absolute, `~/...`, or relative to the progress folder. |
| `updated` | no | Last update (ISO 8601). Default: the file's modification time. |
| `heartbeat` | no | `false`: the task says nothing while it runs, so no news does not mean it is stuck. |
| `auto` | no | `true`: found without the task's help (an agent's hook). Shown once it has lasted a while, quick ones never. |
| `session` | no | The agent's session that launched the task: it then shows in that conversation, merged with the command that launched it. `agent-progress` fills it on its own under Claude Code (from `CLAUDE_CODE_SESSION_ID`, which every command Claude Code runs gets, and the processes it starts keep). A script that writes its file itself adds `"session": process.env.CLAUDE_CODE_SESSION_ID`. |
| `source`, `project` | no | The agent (`Claude Code`) and the project folder's name, shown when the conversation has no name. |
| `parts` | no | The task's parts, when one script follows several workers: a list of `{ "label", "done", "total", "percent", "unit", "detail", "state" }`, one line each in the card. |
| `parent` | no | The id of another task: this one shows as a line in that task's card instead of a card of its own. |
| `parent_title` | no | The title of a parent that has no file of its own (its card is made from its lines). |

Without `done`/`total` or `percent`, the bar just moves to show the task is alive; a task with parts and no progress of its own adds up the parts' counts. Without a file of its own, a parent's card is running while one of its lines runs, failed if one failed, done once all are.

One script that knows how each of its workers is doing writes `parts`:

```json
{
  "title": "Screen tests",
  "detail": "4 runners",
  "started": "2026-12-14T21:00:00Z",
  "parts": [
    { "label": "runner 1", "done": 12, "total": 12, "state": "done" },
    { "label": "runner 2", "done": 7, "total": 12, "detail": "editor.test.js" }
  ]
}
```

Several processes that each report for themselves write one file each, with `parent` (as `agent-progress set ... --parent` does above). Write the file in one go (write to a temporary file, then rename) so it is never read half-written; if it is, the extension keeps the previous value.

When the task ends, set `"state": "done"` (or `"failed"`). A finished task leaves the list after 2 minutes (a line at the bottom of its card empties meanwhile), or right away with **Remove** on its card or **Clear Finished Tasks** (the button at the top of the panel), which delete its file. Progress files with no update for a day are deleted by themselves, with the logs `agent-progress` wrote in the progress folder; logs elsewhere are never touched.

### Examples

Copy the `progress` function, then call it where the script knows how far it is, usually in its main loop. Nothing to install. If a write fails (the extension reading the file at that moment), the script goes on: the next update will do. `session` lets the agent's command that launches the script show with it, as one card; run by hand, it is left empty.

Python:

```python
import json, os, pathlib, time

FILE = pathlib.Path(os.environ.get("AGENT_PROGRESS_DIR") or pathlib.Path.home() / ".agent-progress") / "export.json"
STARTED = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())

def progress(**fields):
    try:
        FILE.parent.mkdir(parents=True, exist_ok=True)
        tmp = FILE.with_suffix(".tmp")
        tmp.write_text(json.dumps({"title": "Export images", "started": STARTED,
                                   "session": os.environ.get("CLAUDE_CODE_SESSION_ID"), **fields}))
        os.replace(tmp, FILE)
    except OSError:
        pass  # a missed update is fine: the next one comes

progress(done=0, total=len(images), unit="images")
for i, image in enumerate(images):
    ...  # the real work
    progress(done=i + 1, total=len(images), unit="images", detail=image)
progress(done=len(images), total=len(images), unit="images", state="done")
```

Node:

```js
const fs = require("fs"), os = require("os"), path = require("path");

const file = path.join(process.env.AGENT_PROGRESS_DIR || path.join(os.homedir(), ".agent-progress"), "export.json");
const started = new Date().toISOString();

function progress(fields) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(`${file}.tmp`, JSON.stringify({ title: "Export images", started, session: process.env.CLAUDE_CODE_SESSION_ID, ...fields }));
    fs.renameSync(`${file}.tmp`, file);
  } catch {
    // A missed update is fine: the next one comes.
  }
}

progress({ done: 0, total: images.length, unit: "images" });
images.forEach((image, i) => {
  // ... the real work
  progress({ done: i + 1, total: images.length, unit: "images", detail: image });
});
progress({ done: images.length, total: images.length, unit: "images", state: "done" });
```

The same examples are in **How it works**, the guide the **?** button above the panel opens.

### Telling an AI agent

Click **Add agent instructions** in the empty panel (or **Agent Progress: Add Agent Instructions** in the Command Palette). The section it adds, between `<!-- agent-progress:start -->` and `<!-- agent-progress:end -->`, tells the agent to run its long commands through the launcher, `~/.agent-progress/bin/agent-progress run --title "<what it does>" <command>` (or `agent-progress.cmd` from PowerShell), to report a script's progress with `set`, `done` and `fail`, and to give each part of work split across processes or agents its own id with `--parent`.

An agent can also write the JSON file itself, as described above.

## Connect your agents: their commands, on their own

![Three panels: 1, the empty panel with its one button, Connect an agent; 2, the Connections page, Claude Code connected with its account and today's commands, Codex and Gemini CLI waiting with a Connect button; 3, the agents' long commands showing up on their own](media/connect-agents.png)

Instructions only work when the agent remembers them. With **Claude Code**, **Codex**, **GitHub Copilot** (its CLI and VS Code's agent mode) and **Gemini CLI** you can skip that: connect them, and every command they run that lasts shows up on its own. Connecting adds hooks to the tool's own settings: small calls the tool makes before and after each command it runs. As with the instructions, the change shows side by side first and nothing is written before **Connect**.

The empty panel shows one button, whatever the number of agents: **Connect Claude Code** (or the name of the one tool found), or **Connect an agent** when several are waiting, which opens the **Connections** page. Only the tools on your computer are listed (found by their folder: `~/.claude`, `~/.codex`, `~/.copilot` or VS Code's Copilot extension, `~/.gemini`). The Command Palette has **Agent Progress: Connect an Agent** and **Disconnect an Agent** too.

| Tool | Where the hooks go | Good to know |
|---|---|---|
| Claude Code | `~/.claude/settings.json` | Picked up right away. Its subagents show too. Background commands end at the end of Claude's turn. |
| Codex | `~/.codex/hooks.json` | Codex asks you to trust a new hook once: run `/hooks` in Codex. |
| GitHub Copilot | `~/.copilot/hooks/agent-progress.json`, a file of the extension's own | Read by Copilot CLI and by VS Code's agent mode (Copilot sessions). Disconnect deletes the file. |
| Gemini CLI | `~/.gemini/settings.json` | Gemini waits for its hooks: about 0.1 s per command. |

From then on:

- A command an agent runs gets a card once it has lasted 20 seconds (`agentProgress.commandsShowAfterSeconds`); quicker ones never show. The title is the description the agent gave the command, or its first line.
- A command in the foreground turns done or failed when it ends, with how long it took or the first line of the error.
- A command in Claude Code's **background** runs until Claude Code no longer lists it at the end of its turn. Claude Code does not say how a background command ended, so its card says **ended** (grey) instead of done or failed. Commands run through `agent-progress run` already have their own card and get no second one.
- Claude Code's **subagents** (its Agent tool) show as one card per session, `3 agents`, with a line per subagent: what it is doing (the long command it runs) and how long it has run. The card counts how many are over (`1 / 3 done`) and gives no time left: agents working side by side say nothing of when the others will be through. When a subagent stops, only what it ran ends; the others' commands keep running. To find a subagent's line, the hook reads the small note Claude Code keeps next to its transcript (`subagents/agent-<id>.meta.json`: the id of the call that started it and its description), never the transcript itself.
- Connected with an earlier version, Claude Code's hooks only watch its commands: the empty panel offers **Update Claude Code's hooks**, and the Connections page an **Update** button. As with Connect, the change shows side by side first.

The hooks only watch: they never change a command, never answer a permission prompt, and always end well (a Copilot hook that failed would deny the command, so each one ends with `exit 0`). Claude Code and Codex do not wait for them (`"async": true`). If the extension is uninstalled, they stay quiet.

Not supported for now: **Cursor** (its hook before a command must answer "allow", which could let a command run without your own approval: a hook that only watches must never do that), **Windsurf** (its hooks moved to Devin, in another format) and **Cline** (its hooks became TypeScript plugins, and did not run on Windows). For them, **Add agent instructions** still works.

The account button at the top of the panel opens the **Connections** page (click it again, or the arrow, to go back to the tasks). One row per tool on your computer: Claude Code's shows the account it is signed in with (its name and the address, masked: `al•••@example.com`); each connected tool shows how many commands it ran today and how many lasted long enough to show, the last one, where its hooks are (click to open the file), and what is left to do in the tool itself. **Disconnect** takes the hooks out, shown side by side first like Connect. A row lays itself out for the room it has: in a narrow panel, one short line with **Show more** for the rest; in a wide one, all the details on one line.

To add Claude Code's hooks by hand (if your settings file has comments, the extension leaves it alone), put this in the `hooks` of `~/.claude/settings.json`, once for each of `PreToolUse`, `PostToolUse`, `PostToolUseFailure` (with `"matcher": "Bash|PowerShell|Agent"`), `PreToolUse` again (with `"matcher": "AskUserQuestion|ExitPlanMode"`) and `Stop`, `SubagentStop`, `SessionEnd`, `UserPromptSubmit`, `PermissionRequest`, `Notification`, `StopFailure`, `PostToolBatch`, `Interrupt` (without a matcher). The last ones only serve the companion screen below. For the other tools, the extension's own `agent-progress hook codex`, `hook copilot <event>` and `hook gemini` read their events the same way.

```json
{ "matcher": "Bash|PowerShell|Agent", "hooks": [{ "type": "command", "command": "\"$HOME/.agent-progress/bin/agent-progress\" hook", "async": true, "timeout": 30 }] }
```

## On a Corsair Xeneon Edge

The iCUE widget in `widget/` shows the tasks on the Xeneon Edge, so VS Code can stay out of sight: each agent conversation (**working**, **your turn** when it asks something, **done**, **stopped** after Esc), then the running tasks with their bar and time left. What ends lights up, and stays until you tap it (or 30 minutes, a setting of the widget). In English or French, after iCUE's language. The conversations' turns come from Claude Code's hooks (Claude Code 2.1.335 or later); the other agents' long commands show as tasks.

1. Turn on `agentProgress.screen` in the extension's settings.
2. Double-click `AgentProgress.icuewidget` (from the release, or `npm run widget`), accept its one permission (`localhost`, port 47615), and add it to the Xeneon Edge in iCUE. It needs iCUE 5.54 or later.
3. Connected to Claude Code with an earlier version? Click **Update Claude Code's hooks** in the empty panel: the new ones tell when it is done or waits for you.

To try it, run **Agent Progress: Show or Hide Demo Tasks**. The widget shows something only while VS Code is open. One limit: after you allow a long command, the conversation stays on **your turn** until that command ends (no event tells that you allowed it). If the widget says VS Code is not connected while the setting is on, look in VS Code's **Output** view, **Agent Progress**: every request the extension turned away is written there.

## Settings

Click the gear at the top of the **Agent Progress** panel, or press `Ctrl+,` (`Cmd+,` on macOS) and type `agent progress`. Changes apply right away.

| Setting | Default | |
|---|---|---|
| `agentProgress.folder` | `~/.agent-progress` | Folder watched for progress files. |
| `agentProgress.staleMinutes` | `10` | No update for this long: shown as stalled. |
| `agentProgress.keepFinishedMinutes` | `2` | How long a finished task stays in the list. |
| `agentProgress.deleteFilesAfterHours` | `24` | Progress files with no update for this long are deleted. `0`: never. |
| `agentProgress.layout` | `sections` | How the panel lays out the tasks: `sections`, `labels`, `tree` or `columns`. Also **Choose Layout** in the `...` menu above the panel. |
| `agentProgress.screen` | `false` | Serve the tasks to the companion screen's widget (Xeneon Edge), on `localhost:47615`, to this computer only. |
| `agentProgress.notify` | `false` | Also a VS Code notification (bottom right) when a task finishes or fails. The bell keeps them either way. |
| `agentProgress.commandsShowAfterSeconds` | `20` | With an agent connected, a command shows once it has lasted this long. |
| `agentProgress.demoSeconds` | `60` | How long the demo tasks stay. Its description holds the **Show demo tasks** link. |

## Privacy

The extension reads the progress folder and the log files the tasks point to. It writes only its two launchers in `~/.agent-progress/bin`, deletes finished task files when you ask it to (and at once the cards of quick agent commands, which never show), edits an agent's instruction file only when you pick it in **Add agent instructions**, and an agent's settings only when you click **Connect** or **Disconnect**. The agents' hook writes one small file per command (and per Claude Code subagent) in the progress folder, with its description and the start of the command line; for a subagent's commands, it reads the note Claude Code keeps about that subagent (`subagents/agent-<id>.meta.json`, next to the session's transcript), never a transcript. For the Connections page, it reads the name and address of the account Claude Code is signed in with from Claude Code's own `~/.claude.json`, and shows the address masked; it remembers how many commands each agent ran today, and the filter above the cards, in VS Code's storage for the extension. To name the conversations, it reads the small note Claude Code keeps for each one running (`~/.claude/sessions/<pid>.json`): only its name and its folder. It keeps, per Claude Code conversation, whether it is working, waiting, done or stopped (`~/.agent-progress/turns`), never what you or Claude wrote. It never connects to the network and collects nothing. With `agentProgress.screen` on (off by default), it answers on `localhost:47615`, to programs of this computer only: the titles, details and progress of the tasks, no command line and no log. Ordinary web pages are refused.

## License

MIT, see [LICENSE](LICENSE).
