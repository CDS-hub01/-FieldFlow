import test from "node:test";
import assert from "node:assert/strict";

let generatedId = 0;
const storedValues = new Map();
globalThis.window = {
  crypto: { randomUUID: () => `procurement-test-${++generatedId}` },
  localStorage: {
    getItem: (key) => storedValues.get(key) ?? null,
    setItem: (key, value) => { storedValues.set(key, value); return value; }
  }
};

const { applyPurchaseOrderReceipt, getProcurementMetrics, getReorderRecommendations } = await import("../js/inventory/procurement.js");
const { demoData } = await import("../js/data/demo-data.js");
const { loadAppData } = await import("../js/state/storage.js");
const clone = (value) => JSON.parse(JSON.stringify(value));

const createProcurementData = () => ({
  inventoryItems: [
    { id: "part-a", sku: "A-1", name: "Copper pipe", unit: "lengths", onHand: 4, reorderLevel: 8, unitCost: 100, updatedAt: "" },
    { id: "part-b", sku: "B-1", name: "Filter", unit: "pcs", onHand: 1, reorderLevel: 5, unitCost: 50, updatedAt: "" }
  ],
  inventoryMovements: [],
  suppliers: [{ id: "supplier-a", name: "Test Supplier" }],
  purchaseOrders: [{
    id: "po-a", number: "PO-2026-0001", supplierId: "supplier-a", status: "ordered",
    lines: [{ itemId: "part-a", sku: "A-1", name: "Copper pipe", unit: "lengths", quantity: 10, receivedQuantity: 0, unitCost: 200 }]
  }]
});

test("rejects over-delivery without changing stock or order quantities", () => {
  const appData = createProcurementData();
  const result = applyPurchaseOrderReceipt(appData, "po-a", [{ itemId: "part-a", quantity: 11 }], "2026-12-09T10:00:00.000Z");
  assert.equal(result.success, false);
  assert.equal(appData.inventoryItems[0].onHand, 4);
  assert.equal(appData.purchaseOrders[0].lines[0].receivedQuantity, 0);
  assert.equal(appData.inventoryMovements.length, 0);
});

test("posts partial and full receipts to stock and the linked movement ledger", () => {
  const appData = createProcurementData();
  const first = applyPurchaseOrderReceipt(appData, "po-a", [{ itemId: "part-a", quantity: 3 }], "2026-12-09T10:00:00.000Z");
  assert.equal(first.status, "partially-received");
  assert.equal(appData.inventoryItems[0].onHand, 7);
  assert.equal(appData.inventoryItems[0].unitCost, 143);
  assert.equal(appData.inventoryMovements[0].purchaseOrderId, "po-a");
  assert.equal(appData.inventoryMovements[0].unitCost, 200);

  const second = applyPurchaseOrderReceipt(appData, "po-a", [{ itemId: "part-a", quantity: 7 }], "2026-12-09T11:00:00.000Z");
  assert.equal(second.status, "received");
  assert.equal(appData.inventoryItems[0].onHand, 14);
  assert.equal(appData.purchaseOrders[0].lines[0].receivedQuantity, 10);
  assert.equal(appData.inventoryMovements.length, 2);
});

test("rejects duplicate item receipts in one submission", () => {
  const appData = createProcurementData();
  const result = applyPurchaseOrderReceipt(appData, "po-a", [
    { itemId: "part-a", quantity: 1 },
    { itemId: "part-a", quantity: 1 }
  ]);
  assert.equal(result.success, false);
  assert.equal(appData.inventoryItems[0].onHand, 4);
  assert.equal(appData.inventoryMovements.length, 0);
});

test("calculates reorder recommendations and current-month procurement metrics", () => {
  const appData = createProcurementData();
  applyPurchaseOrderReceipt(appData, "po-a", [{ itemId: "part-a", quantity: 3 }], "2026-12-09T10:00:00.000Z");
  const recommendations = getReorderRecommendations(appData.inventoryItems);
  assert.equal(recommendations.length, 2);
  assert.equal(recommendations.find((item) => item.id === "part-b").recommendedQuantity, 9);
  const metrics = getProcurementMetrics(appData, new Date("2026-12-09T12:00:00.000Z"));
  assert.equal(metrics.monthlySpend, 600);
  assert.equal(metrics.receivedUnits, 3);
  assert.equal(metrics.openOrders, 1);
  assert.equal(metrics.reorderCount, 2);
});

test("migrates legacy schemas through version 11 without losing jobs", () => {
  for (const version of [3, 5, 6, 8, 9]) {
    const oldData = clone(demoData);
    oldData.schemaVersion = version;
    if (version < 4) { delete oldData.invoices; delete oldData.payments; }
    if (version < 6) { delete oldData.inventoryItems; delete oldData.inventoryMovements; }
    if (version < 7) { delete oldData.suppliers; delete oldData.purchaseOrders; }
    if (version < 9) oldData.customers.forEach((customer) => { delete customer.interactions; });
    if (version < 10) delete oldData.followUps;
    storedValues.set("fieldflow.app-state", JSON.stringify(oldData));
    const migrated = loadAppData();
    assert.equal(migrated.schemaVersion, 11);
    assert.ok(migrated.customers.every((customer) => Array.isArray(customer.serviceLocations) && Array.isArray(customer.notes) && Array.isArray(customer.interactions) && customer.address && customer.accountStatus === "active"));
    assert.deepEqual(migrated.followUps, []);
    assert.equal(migrated.jobs.length, oldData.jobs.length);
    assert.ok(Array.isArray(migrated.suppliers));
    assert.ok(Array.isArray(migrated.purchaseOrders));
    if (version === 3) assert.deepEqual(migrated.invoices, []);
    if (version === 5) assert.deepEqual(migrated.inventoryItems, []);
    if (version === 6) assert.equal(migrated.inventoryItems.length, oldData.inventoryItems.length);
  }
});
