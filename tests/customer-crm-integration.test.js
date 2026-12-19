import test from "node:test";
import assert from "node:assert/strict";
import { demoData } from "../js/data/demo-data.js";
import { getCustomerCRMRecords, getCustomerCRMProfile } from "../js/customers/customer-directory.js";
import { getCustomerRetentionInsights } from "../js/customers/customer-retention.js";
import { createFollowUp } from "../js/customers/follow-ups.js";
import { createCustomerFeedback } from "../js/customers/customer-feedback.js";
import { addCustomerInteraction } from "../js/customers/customer-interactions.js";

const makeWorkspace = () => structuredClone(demoData);

test("CRM customer summaries retain valid job and invoice relationships", () => {
  const data = makeWorkspace();
  const summaries = getCustomerCRMRecords(data);
  assert.equal(summaries.length, data.customers.length);
  for (const customer of data.customers) {
    assert.ok(data.jobs.filter((job) => job.customerId === customer.id).every((job) => summaries.some((item) => item.id === job.customerId)));
    assert.ok(data.invoices.filter((invoice) => invoice.customerId === customer.id).every((invoice) => summaries.some((item) => item.id === invoice.customerId)));
  }
});

test("customer profile resolves the same customer's jobs and invoices only", () => {
  const data = makeWorkspace();
  const customer = data.customers[0];
  const profile = getCustomerCRMProfile(data, customer.id);
  assert.equal(profile.customer.id, customer.id);
  assert.ok(profile.jobs.every((job) => job.customerId === customer.id));
  assert.ok(profile.invoices.every((invoice) => invoice.customerId === customer.id));
  assert.equal(getCustomerCRMProfile(data, "missing-customer"), null);
});

test("follow-up, feedback and interaction records attach to the selected customer", () => {
  const data = makeWorkspace();
  const customer = data.customers[0];
  const followUp = createFollowUp(data, {
    customerId: customer.id,
    title: "Confirm next service",
    notes: "",
    priority: "normal",
    dueAt: "2026-12-20T10:00"
  });
  const feedback = createCustomerFeedback(data, {
    customerId: customer.id,
    jobId: "",
    rating: 5,
    category: "overall",
    comment: "Excellent service."
  });
  const interaction = addCustomerInteraction(customer, {
    type: "call",
    subject: "Service check-in",
    details: "Discussed next service date.",
    occurredAt: "2026-12-13T10:00"
  });
  assert.equal(followUp.saved, true);
  assert.equal(feedback.saved, true);
  assert.equal(interaction.saved, true);
  assert.equal(data.followUps[0].customerId, customer.id);
  assert.equal(data.customerFeedback[0].customerId, customer.id);
  assert.equal(customer.interactions[0].subject, "Service check-in");
});

test("feedback linked to a job cannot cross customer ownership", () => {
  const data = makeWorkspace();
  const [first, second] = data.customers;
  const completedJob = data.jobs.find((job) => job.status === "completed" && job.customerId === first.id);
  if (!completedJob) return;
  const result = createCustomerFeedback(data, {
    customerId: second.id,
    jobId: completedJob.id,
    rating: 4,
    category: "service_quality",
    comment: "Wrong customer association."
  });
  assert.equal(result.saved, false);
});

test("retention indicators consume the same job relationships used by customer profiles", () => {
  const data = makeWorkspace();
  const insights = getCustomerRetentionInsights(data, new Date("2026-12-13T12:00:00.000Z"));
  assert.equal(insights.total, data.customers.filter((customer) => customer.accountStatus !== "archived").length);
  for (const row of insights.rows) {
    const linkedCompletedJobs = data.jobs.filter((job) => job.customerId === row.customer.id && job.status === "completed");
    assert.equal(row.completedJobCount, linkedCompletedJobs.length);
  }
});
