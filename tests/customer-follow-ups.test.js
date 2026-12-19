import test from "node:test";
import assert from "node:assert/strict";
import {
  createFollowUp,
  getFollowUpMetrics,
  getFollowUpState,
  setFollowUpStatus,
  updateFollowUp,
  validateFollowUp
} from "../js/customers/follow-ups.js";

const makeData = () => ({
  customers: [{ id: "customer-1", name: "Ada Okoro", accountStatus: "active" }],
  followUps: []
});
const validDetails = {
  customerId: "customer-1",
  title: "Confirm maintenance visit",
  notes: "Ask whether the morning appointment works.",
  priority: "high",
  dueAt: "2026-12-11T10:30"
};

test("validates customer, title, priority, date and notes", () => {
  const data = makeData();
  assert.equal(validateFollowUp(validDetails, data.customers), "");
  assert.match(validateFollowUp({ ...validDetails, customerId: "missing" }, data.customers), /existing customer/);
  assert.match(validateFollowUp({ ...validDetails, title: "No" }, data.customers), /title/);
  assert.match(validateFollowUp({ ...validDetails, priority: "critical" }, data.customers), /priority/);
  assert.match(validateFollowUp({ ...validDetails, dueAt: "invalid" }, data.customers), /date and time/);
  assert.match(validateFollowUp({ ...validDetails, notes: "x".repeat(1001) }, data.customers), /1,000/);
});

test("creates a pending follow-up linked to an existing customer", () => {
  const data = makeData();
  const result = createFollowUp(data, validDetails, "2026-12-10T10:00:00.000Z");
  assert.equal(result.saved, true);
  assert.equal(result.followUp.customerId, "customer-1");
  assert.equal(result.followUp.status, "pending");
  assert.equal(result.followUp.createdAt, "2026-12-10T10:00:00.000Z");
});

test("updates and reschedules an existing follow-up without changing its ID", () => {
  const data = makeData();
  const created = createFollowUp(data, validDetails);
  const result = updateFollowUp(data, created.followUp.id, { ...validDetails, title: "Rescheduled service call", dueAt: "2026-12-12T11:00" });
  assert.equal(result.saved, true);
  assert.equal(result.followUp.id, created.followUp.id);
  assert.equal(result.followUp.title, "Rescheduled service call");
  assert.equal(updateFollowUp(data, "missing", validDetails).saved, false);
});

test("supports completed and cancelled states and records completion time", () => {
  const data = makeData();
  const created = createFollowUp(data, validDetails);
  const completed = setFollowUpStatus(data, created.followUp.id, "completed", "2026-12-10T12:00:00.000Z");
  assert.equal(completed.followUp.status, "completed");
  assert.equal(completed.followUp.completedAt, "2026-12-10T12:00:00.000Z");
  const reopened = setFollowUpStatus(data, created.followUp.id, "pending");
  assert.equal(reopened.followUp.completedAt, "");
  assert.equal(setFollowUpStatus(data, created.followUp.id, "invalid").saved, false);
});

test("calculates overdue, due-today, upcoming and completed metrics", () => {
  const now = new Date("2026-12-10T12:00:00.000Z");
  const records = [
    { status: "pending", dueAt: "2026-12-10T09:00:00.000Z" },
    { status: "pending", dueAt: "2026-12-10T16:00:00.000Z" },
    { status: "pending", dueAt: "2026-12-09T09:00:00.000Z" },
    { status: "pending", dueAt: "2026-12-12T09:00:00.000Z" },
    { status: "completed", dueAt: "2026-12-09T09:00:00.000Z" }
  ];
  assert.equal(getFollowUpState(records[2], now), "overdue");
  assert.deepEqual(getFollowUpMetrics(records, now), { dueToday: 1, overdue: 2, upcoming: 1, completed: 1 });
});
