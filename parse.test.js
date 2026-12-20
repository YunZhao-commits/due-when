const test = require("node:test");
const assert = require("node:assert/strict");
const { parseDue, icsFor } = require("./parse.js");

const now = new Date("2026-12-20T04:00:00Z");

test("beijing clock time", () => {
  const r = parseDue("截止 2026年12月31日 23:59 北京时间", { now });
  assert.equal(r.ok, true);
  assert.equal(r.utc, "2026-12-31T15:59:00Z");
  assert.equal(r.shanghai, "2026-12-31 23:59");
  assert.equal(r.zoneAssumed, false);
});

test("date only uses end of day and says so", () => {
  const r = parseDue("2026-12-31", { now, timeZone: "Asia/Shanghai" });
  assert.equal(r.ok, true);
  assert.equal(r.dateOnly, true);
  assert.equal(r.zoneAssumed, true);
  assert.equal(r.shanghai, "2026-12-31 23:59");
});

test("english month and gmt", () => {
  const r = parseDue("11:59 PM GMT on December 31, 2026", { now });
  assert.equal(r.utc, "2026-12-31T23:59:00Z");
  assert.equal(r.zoneAssumed, false);
});

test("day first slash date", () => {
  const r = parseDue("31/12/2026 18:00", { now, timeZone: "Asia/Shanghai" });
  assert.equal(r.shanghai, "2026-12-31 18:00");
});

test("missing year rolls forward", () => {
  const r = parseDue("1月5日 12:00 北京时间", { now });
  assert.equal(r.yearAssumed, true);
  assert.equal(r.shanghai, "2027-01-05 12:00");
});

test("rejects nonsense", () => {
  assert.equal(parseDue("尽快", { now }).ok, false);
  assert.equal(parseDue("2026年2月31日", { now }).ok, false);
});

test("ics contains utc stamp", () => {
  const r = parseDue("2026-12-31 23:59 北京时间", { now });
  const ics = icsFor(r, "报名截止");
  assert.match(ics, /DTSTART:20261231T155900Z/);
  assert.match(ics, /SUMMARY:报名截止/);
});
