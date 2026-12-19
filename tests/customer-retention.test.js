import test from "node:test";
import assert from "node:assert/strict";
import { getCustomerRetentionInsights } from "../js/customers/customer-retention.js";

const now = new Date("2026-12-13T12:00:00.000Z");
const appData = {
  customers: [
    { id: "repeat", name: "Repeat Customer", accountStatus: "active" },
    { id: "inactive", name: "Inactive Customer", accountStatus: "active" },
    { id: "new", name: "New Customer", accountStatus: "active" },
    { id: "archived", name: "Archived Customer", accountStatus: "archived" }
  ],
  jobs: [
    { id: "j1", customerId: "repeat", status: "completed", completedAt: "2026-09-01T10:00:00.000Z" },
    { id: "j2", customerId: "repeat", status: "completed", completedAt: "2026-10-01T10:00:00.000Z" },
    { id: "j3", customerId: "inactive", status: "completed", completedAt: "2026-07-01T10:00:00.000Z" },
    { id: "j4", customerId: "new", status: "scheduled", scheduledAt: "2026-12-14T10:00:00.000Z" }
  ]
};

test("counts repeat customers from completed jobs only", () => {
  const result = getCustomerRetentionInsights(appData, now);
  assert.equal(result.repeatCustomers, 1);
});

test("flags customers with no recent completed service as inactive", () => {
  const result = getCustomerRetentionInsights(appData, now);
  assert.equal(result.inactiveCustomers, 2);
  assert.equal(result.rows.find((row) => row.customer.id === "new").inactive, true);
});

test("identifies repeat-service opportunities at the configured threshold", () => {
  const result = getCustomerRetentionInsights(appData, now);
  assert.equal(result.repeatOpportunities, 1);
  assert.equal(result.rows.find((row) => row.customer.id === "repeat").repeatOpportunity, true);
});

test("excludes archived customers from retention metrics", () => {
  const result = getCustomerRetentionInsights(appData, now);
  assert.equal(result.total, 3);
  assert.equal(result.rows.some((row) => row.customer.id === "archived"), false);
});

test("does not treat scheduled jobs as completed service", () => {
  const result = getCustomerRetentionInsights(appData, now);
  const newCustomer = result.rows.find((row) => row.customer.id === "new");
  assert.equal(newCustomer.completedJobCount, 0);
  assert.equal(newCustomer.latestService, null);
});
