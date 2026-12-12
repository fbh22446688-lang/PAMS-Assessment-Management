const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const migration = fs.readFileSync(
  path.join(__dirname, "..", "database", "migrations", "001_initial.sql"),
  "utf8"
);

test("SQLite migration defines core PAMS business tables", () => {
  for (const table of [
    "employees", "users", "permissions", "companies", "declarations",
    "declaration_items", "assessments", "assessment_items", "violations",
    "payments", "audit_events"
  ]) {
    assert.match(migration, new RegExp("CREATE TABLE IF NOT EXISTS " + table + "\\b"));
  }
});

test("SQLite migration includes P2P and messaging foundations", () => {
  for (const table of [
    "devices", "change_journal", "peer_acknowledgements",
    "conversations", "messages", "attachment_manifests"
  ]) {
    assert.match(migration, new RegExp("CREATE TABLE IF NOT EXISTS " + table + "\\b"));
  }
});

test("financial values avoid floating point and audit events are append-only", () => {
  assert.match(migration, /amount_minor INTEGER/);
  assert.match(migration, /audit_events_no_update/);
  assert.match(migration, /audit_events_no_delete/);
  assert.match(migration, /RAISE\(ABORT, 'audit_events are append-only'\)/);
});
