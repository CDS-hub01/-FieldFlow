import test from "node:test";
import assert from "node:assert/strict";
import { calculateBusinessIntelligence, calculateTechnicianDurations } from "../js/analytics/business-intelligence.js";

const baseData = () => ({
  payments: [
    { id: "pay-1", amount: 120000, paidAt: "2026-12-03" },
    { id: "pay-2", amount: 30000, paidAt: "2026-11-28" }
  ],
  inventoryItems: [
    { id: "part-a", onHand: 4, reorderLevel: 5, unitCost: 1000 },
    { id: "part-b", onHand: 10, reorderLevel: 3, unitCost: 500 }
  ],
  inventoryMovements: [
    { id: "move-1", itemId: "part-a", type: "receipt", quantity: 5, unitCost: 800, purchaseOrderId: "po-1", createdAt: "2026-12-04T10:00:00.000Z" },
    { id: "move-2", itemId: "part-a", type: "issue", quantity: 2, createdAt: "2026-12-05T10:00:00.000Z" },
    { id: "move-3", itemId: "part-b", type: "receipt", quantity: 8, unitCost: 450, createdAt: "2026-12-02T10:00:00.000Z" }
  ],
  jobs: [
    { id: "job-1", technicianId: "tech-1", status: "completed", createdAt: "2026-12-01T08:00:00.000Z", completedAt: "2026-12-01T14:30:00.000Z" },
    { id: "job-2", technicianId: "tech-1", status: "completed", createdAt: "2026-12-02T08:00:00.000Z", completedAt: "2026-12-02T11:30:00.000Z" }
  ],
  purchaseOrders: [
    { id: "po-2", status: "partially-received", lines: [{ quantity: 10, receivedQuantity: 4, unitCost: 2500 }] }
  ]
});

test("aggregates collected payments and purchase-order receipts by month", () => {
  const result = calculateBusinessIntelligence(baseData(), "2026-11-01", "2026-12-31");
  assert.equal(result.collected, 150000);
  assert.equal(result.procurementSpend, 4000);
  assert.deepEqual(result.months.map(({ key, collected, procurementSpend }) => ({ key, collected, procurementSpend })), [
    { key: "2026-11", collected: 30000, procurementSpend: 0 },
    { key: "2026-12", collected: 120000, procurementSpend: 4000 }
  ]);
});

test("calculates current stock value, low-stock exposure and issued units", () => {
  const result = calculateBusinessIntelligence(baseData(), "2026-12-01", "2026-12-31");
  assert.equal(result.stockValue, 9000);
  assert.equal(result.lowStockCount, 1);
  assert.equal(result.partsIssued, 2);
  assert.equal(result.issueCost, 2000);
});

test("measures completion duration only where both timestamps are valid", () => {
  const result = calculateBusinessIntelligence(baseData(), "2026-12-01", "2026-12-31");
  assert.equal(result.completedJobsMeasured, 2);
  assert.equal(result.averageCompletionHours, 5);
});

test("shows remaining purchase-order commitment without counting it as received spend", () => {
  const result = calculateBusinessIntelligence(baseData(), "2026-12-01", "2026-12-31");
  assert.equal(result.openPurchaseOrders, 1);
  assert.equal(result.openOrderValue, 15000);
});

test("returns an empty monthly trend for an invalid date range", () => {
  const result = calculateBusinessIntelligence(baseData(), "2026-12-31", "2026-12-01");
  assert.deepEqual(result.months, []);
  assert.equal(result.collected, 0);
  assert.equal(result.procurementSpend, 0);
});

test("calculates technician elapsed completion time from that technician's completed jobs", () => {
  const jobs = baseData().jobs;
  assert.equal(calculateTechnicianDurations(jobs, "tech-1"), 5);
  assert.equal(calculateTechnicianDurations(jobs, "tech-missing"), null);
});
