import test from "node:test";
import assert from "node:assert/strict";
import { evaluateOperationalRules } from "../js/automation/operational-automation.js";

const now = new Date("2026-12-09T16:00:00.000Z");
const sample = () => ({
  jobs: [
    { id: "job-late", title: "Late repair", status: "scheduled", priority: "normal", technicianId: "tech-1", scheduledAt: "2026-12-09T12:00:00.000Z" },
    { id: "job-priority", title: "Urgent inspection", status: "new", priority: "urgent", technicianId: null, scheduledAt: "2026-12-10T09:00:00.000Z" },
    { id: "job-done", title: "Completed repair", status: "completed", priority: "high", technicianId: null, scheduledAt: "2026-12-08T09:00:00.000Z" }
  ],
  inventoryItems: [
    { id: "item-low", name: "Copper pipe", onHand: 2, reorderLevel: 5, unit: "lengths" },
    { id: "item-ok", name: "Filter", onHand: 8, reorderLevel: 4, unit: "pcs" }
  ],
  purchaseOrders: [
    { id: "po-old", number: "PO-001", status: "ordered", createdAt: "2026-12-01T10:00:00.000Z" },
    { id: "po-new", number: "PO-002", status: "partially-received", createdAt: "2026-12-08T10:00:00.000Z" },
    { id: "po-done", number: "PO-003", status: "received", createdAt: "2026-11-01T10:00:00.000Z" }
  ]
});

test("detects overdue jobs, unassigned priority jobs, low stock and stale orders", () => {
  const result = evaluateOperationalRules(sample(), now);
  assert.deepEqual(result.alerts.map((alert) => alert.id).sort(), [
    "low-stock:item-low",
    "overdue-job:job-late",
    "stale-order:po-old",
    "unassigned-job:job-priority"
  ]);
});

test("excludes completed jobs and fully received or recent purchase orders", () => {
  const result = evaluateOperationalRules(sample(), now);
  assert.equal(result.alerts.some((alert) => alert.id === "overdue-job:job-done"), false);
  assert.equal(result.alerts.some((alert) => alert.id === "stale-order:po-new"), false);
  assert.equal(result.alerts.some((alert) => alert.id === "stale-order:po-done"), false);
});

test("allows individual automation rules to be disabled", () => {
  const result = evaluateOperationalRules(sample(), now, {
    overdueJobs: false,
    unassignedPriorityJobs: true,
    lowStock: false,
    stalePurchaseOrders: false
  });
  assert.deepEqual(result.alerts.map((alert) => alert.id), ["unassigned-job:job-priority"]);
});

test("returns current operational counts independently of enabled alert rules", () => {
  const result = evaluateOperationalRules(sample(), now, {
    overdueJobs: false,
    unassignedPriorityJobs: false,
    lowStock: false,
    stalePurchaseOrders: false
  });
  assert.equal(result.metrics.overdueJobs, 1);
  assert.equal(result.metrics.priorityJobs, 1);
  assert.equal(result.metrics.lowStockItems, 1);
  assert.equal(result.metrics.staleOrders, 1);
  assert.equal(result.metrics.scheduledToday, 1);
});

test("handles empty workspace collections", () => {
  const result = evaluateOperationalRules({ jobs: [], inventoryItems: [], purchaseOrders: [] }, now);
  assert.deepEqual(result.alerts, []);
  assert.equal(result.metrics.scheduledToday, 0);
});
