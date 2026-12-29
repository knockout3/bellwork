const test = require("node:test");
const assert = require("node:assert/strict");
const model = require("../model.js");

test("tab list stays at the four workout sections", () => {
  assert.deepEqual(model.TABS, ["today", "workout", "progress", "plans"]);
});

test("parseTab reads hashes, aliases, and falls back to today", () => {
  assert.equal(model.parseTab(""), "today");
  assert.equal(model.parseTab("#"), "today");
  assert.equal(model.parseTab("#today"), "today");
  assert.equal(model.parseTab("workout"), "workout");
  assert.equal(model.parseTab("#progress"), "progress");
  assert.equal(model.parseTab("#plans"), "plans");
  assert.equal(model.parseTab("#TRAIN"), "workout");
  assert.equal(model.parseTab("#guides"), "plans");
  assert.equal(model.parseTab("#history"), "progress");
  assert.equal(model.parseTab("#charts"), "progress");
  assert.equal(model.parseTab("#programs"), "plans");
  assert.equal(model.parseTab("#workout/day1"), "workout");
  assert.equal(model.parseTab("#unknown"), "today");
  assert.equal(model.parseTab(null), "today");
});

test("tabHash writes the canonical section hash", () => {
  assert.equal(model.tabHash("today"), "#today");
  assert.equal(model.tabHash("#train"), "#workout");
  assert.equal(model.tabHash("guides"), "#plans");
  assert.equal(model.tabHash("nope"), "#today");
});

test("storage key is unchanged by tab routing", () => {
  assert.equal(model.STORAGE_KEY, "bellwork.v1");
});
