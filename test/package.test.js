"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const extension = fs.readFileSync(path.join(root, "extension.js"), "utf8");

test("the bell sits first above the panel, next to Clear Finished Tasks, with a dot while ends wait", () => {
  const title = pkg.contributes.menus["view/title"];
  const bell = title.filter((m) => /^agentProgress\.notifications/.test(m.command));
  assert.deepEqual(bell.map((m) => m.command).sort(), ["agentProgress.notifications", "agentProgress.notificationsUnread"]);
  for (const m of bell) assert.equal(m.group, "navigation@0");
  assert.equal(title.find((m) => m.command === "agentProgress.clearFinished").group, "navigation@1", "right after it");
  assert.match(bell.find((m) => m.command === "agentProgress.notifications").when, /!agentProgress\.unread/);
  assert.match(bell.find((m) => m.command === "agentProgress.notificationsUnread").when, /(^|[^!])agentProgress\.unread/);
  const icons = Object.fromEntries(pkg.contributes.commands.map((c) => [c.command, c.icon]));
  assert.equal(icons["agentProgress.notifications"], "$(bell)");
  assert.equal(icons["agentProgress.notificationsUnread"], "$(bell-dot)");
  for (const m of bell) assert.ok(extension.includes(`registerCommand("${m.command}"`), `${m.command} is registered`);
  assert.ok(extension.includes('"agentProgress.unread"'), "the extension sets the context key the menus read");
});

test("the window button comes after Clear Finished Tasks; Choose Layout is in the ... menu", () => {
  const title = pkg.contributes.menus["view/title"];
  const group = (cmd) => title.find((m) => m.command === cmd).group;
  assert.equal(group("agentProgress.openWindow"), "navigation@2");
  assert.ok(!group("agentProgress.chooseLayout").startsWith("navigation"), "not among the icons");
  for (const cmd of ["agentProgress.openWindow", "agentProgress.chooseLayout"]) {
    assert.ok(pkg.contributes.commands.some((c) => c.command === cmd), `${cmd} is declared`);
    assert.ok(extension.includes(`registerCommand("${cmd}"`), `${cmd} is registered`);
  }
  assert.ok(extension.includes('"workbench.action.moveEditorToNewWindow"'), "the tab goes to a window of its own");
});

test("four layouts, Sections by default, the same in the code", () => {
  const layout = pkg.contributes.configuration.properties["agentProgress.layout"];
  assert.equal(layout.default, "sections");
  assert.deepEqual(layout.enum, ["sections", "labels", "tree", "columns"]);
  assert.equal(layout.enumDescriptions.length, 4);
  assert.ok(extension.includes('const LAYOUTS = ["sections", "labels", "tree", "columns"]'));
  assert.ok(extension.includes('get("layout", "sections")'));
});

test("VS Code's own notifications are off unless asked for", () => {
  assert.equal(pkg.contributes.configuration.properties["agentProgress.notify"].default, false);
  assert.ok(extension.includes('config.get("notify", false)'), "the same default in the code");
});
