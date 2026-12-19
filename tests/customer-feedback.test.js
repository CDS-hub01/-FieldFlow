import test from "node:test";
import assert from "node:assert/strict";
import {
  createCustomerFeedback,
  deleteCustomerFeedback,
  getCustomerFeedbackMetrics,
  updateCustomerFeedback,
  validateCustomerFeedback
} from "../js/customers/customer-feedback.js";
import { migrateAppData } from "../js/state/storage.js";

const data = () => ({
  customers: [{ id: "c1", name: "Ada Okoro" }, { id: "c2", name: "Bola James" }],
  jobs: [{ id: "J-1", customerId: "c1", status: "completed" }, { id: "J-2", customerId: "c1", status: "scheduled" }],
  customerFeedback: []
});
const details = { customerId: "c1", rating: 5, category: "service_quality", jobId: "J-1", comment: "Excellent service." };

test("validates customer, rating, category, comment length and completed-job ownership", () => {
  const appData = data();
  assert.equal(validateCustomerFeedback(details, appData), "");
  assert.match(validateCustomerFeedback({ ...details, customerId: "missing" }, appData), /existing customer/);
  assert.match(validateCustomerFeedback({ ...details, rating: 6 }, appData), /rating from 1 to 5/);
  assert.match(validateCustomerFeedback({ ...details, category: "invalid" }, appData), /category/);
  assert.match(validateCustomerFeedback({ ...details, jobId: "J-2" }, appData), /completed job/);
  assert.match(validateCustomerFeedback({ ...details, comment: "x".repeat(1201) }, appData), /1,200/);
});

test("creates feedback linked to customer and optional completed job", () => {
  const appData = data();
  const result = createCustomerFeedback(appData, details, "2026-12-13T10:00:00.000Z");
  assert.equal(result.saved, true);
  assert.equal(result.feedback.customerId, "c1");
  assert.equal(result.feedback.jobId, "J-1");
  assert.equal(result.feedback.rating, 5);
  assert.equal(result.feedback.createdAt, "2026-12-13T10:00:00.000Z");
});

test("updates feedback without changing its ID", () => {
  const appData = data();
  const created = createCustomerFeedback(appData, details);
  const updated = updateCustomerFeedback(appData, created.feedback.id, { ...details, rating: 3, category: "communication" });
  assert.equal(updated.saved, true);
  assert.equal(updated.feedback.id, created.feedback.id);
  assert.equal(updated.feedback.rating, 3);
  assert.equal(updated.feedback.category, "communication");
  assert.equal(updateCustomerFeedback(appData, "missing", details).saved, false);
});

test("deletes only the selected feedback record", () => {
  const appData = data();
  const first = createCustomerFeedback(appData, details);
  createCustomerFeedback(appData, { ...details, comment: "Another comment." });
  const result = deleteCustomerFeedback(appData, first.feedback.id);
  assert.equal(result.deleted, true);
  assert.equal(appData.customerFeedback.length, 1);
});

test("calculates average, positive and low-rating feedback metrics", () => {
  assert.deepEqual(getCustomerFeedbackMetrics([
    { rating: 5 }, { rating: 4 }, { rating: 2 }, { rating: 1 }
  ]), { count: 4, averageRating: 3, positive: 2, needsAttention: 2 });
  assert.deepEqual(getCustomerFeedbackMetrics([]), { count: 0, averageRating: 0, positive: 0, needsAttention: 0 });
});

test("schema 10 migrates to 11 without replacing existing customer or follow-up records", () => {
  const appData = data();
  appData.schemaVersion = 10;
  appData.followUps = [{ id: "f1", customerId: "c1", title: "Call", notes: "", priority: "normal", dueAt: "2026-12-14T09:00:00.000Z", status: "pending", createdAt: "2026-12-13T09:00:00.000Z", updatedAt: "2026-12-13T09:00:00.000Z", completedAt: "" }];
  const migrated = migrateAppData(appData);
  assert.equal(migrated.schemaVersion, 11);
  assert.deepEqual(migrated.customerFeedback, []);
  assert.equal(migrated.customers[0].id, "c1");
  assert.equal(migrated.followUps[0].id, "f1");
});
