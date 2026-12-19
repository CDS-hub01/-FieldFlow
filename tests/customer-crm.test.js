import test from "node:test";
import assert from "node:assert/strict";
import { migrateAppData } from "../js/state/storage.js";
import { createPerson } from "../js/state/people.js";
import { filterCustomerCRMRecords, getCustomerCRMProfile, getCustomerCRMRecords } from "../js/customers/customer-directory.js";

const legacyV7 = {
  schemaVersion: 7,
  customers: [{ id: "customer-legacy", name: "Legacy Customer", email: "legacy@example.com", phone: "+234 800 000 0000", createdAt: "2026-01-01" }],
  jobs: [{ id: "job-1", customerId: "customer-legacy", title: "Existing job" }],
  invoices: [{ id: "invoice-1", customerId: "customer-legacy", total: 4000 }]
};

const sample = {
  customers: [
    { id: "c1", name: "Ada Okoro", email: "ada@example.com", phone: "08010000001", createdAt: "2026-01-01", address: { street: "1 Main Road", city: "Port Harcourt", state: "Rivers", postalCode: "", country: "Nigeria" }, serviceLocations: [], notes: [], accountStatus: "active" },
    { id: "c2", name: "Bola James", email: "bola@example.com", phone: "08010000002", createdAt: "2026-01-02", address: { street: "", city: "", state: "", postalCode: "", country: "Nigeria" }, serviceLocations: [], notes: [], accountStatus: "inactive" },
    { id: "c3", name: "Chidi Nwosu", email: "", phone: "", createdAt: "2026-01-03", address: { street: "", city: "", state: "", postalCode: "", country: "Nigeria" }, serviceLocations: [], notes: [], accountStatus: "archived" }
  ],
  jobs: [{ id: "J-1", customerId: "c1", title: "AC repair", status: "completed", completedAt: "2026-02-01" }, { id: "J-2", customerId: "c1", title: "Cold room service", status: "scheduled", scheduledAt: "2026-03-01" }],
  invoices: [{ id: "INV-1", number: "INV-001", customerId: "c1", total: 50000, issueDate: "2026-02-02" }]
};

test("schema 7 migration adds profile and interaction defaults without changing existing relationships", () => {
  const migrated = migrateAppData(legacyV7);
  assert.equal(migrated.schemaVersion, 11);
  assert.equal(migrated.customers[0].id, "customer-legacy");
  assert.equal(migrated.customers[0].accountStatus, "active");
  assert.deepEqual(migrated.customers[0].serviceLocations, []);
  assert.deepEqual(migrated.customers[0].notes, []);
  assert.deepEqual(migrated.customers[0].interactions, []);
  assert.deepEqual(migrated.followUps, []);
  assert.equal(migrated.jobs[0].customerId, "customer-legacy");
  assert.equal(migrated.invoices[0].customerId, "customer-legacy");
  assert.equal(legacyV7.schemaVersion, 7);
});

test("new customer records receive all required Phase 18.2 defaults", () => {
  const data = { customers: [], technicians: [] };
  const customer = createPerson(data, "customer", { name: "New Customer", email: "", phone: "" });
  assert.equal(customer.accountStatus, "active");
  assert.deepEqual(customer.serviceLocations, []);
  assert.deepEqual(customer.notes, []);
  assert.equal(customer.address.country, "Nigeria");
});

test("CRM filtering supports account status segments", () => {
  const records = getCustomerCRMRecords(sample);
  assert.deepEqual(filterCustomerCRMRecords(records, "", "active").map((item) => item.id), ["c1"]);
  assert.deepEqual(filterCustomerCRMRecords(records, "", "inactive").map((item) => item.id), ["c2"]);
  assert.deepEqual(filterCustomerCRMRecords(records, "", "archived").map((item) => item.id), ["c3"]);
});

test("customer profile continues to resolve existing jobs and invoices", () => {
  const profile = getCustomerCRMProfile(sample, "c1");
  assert.equal(profile.jobs.length, 2);
  assert.equal(profile.invoices.length, 1);
  assert.equal(profile.customer.address.city, "Port Harcourt");
});

test("customer summaries remain derived and do not mutate source collections", () => {
  const before = JSON.stringify(sample);
  const records = getCustomerCRMRecords(sample);
  assert.equal(records.find((item) => item.id === "c1").jobCount, 2);
  assert.equal(JSON.stringify(sample), before);
});


test("demo inventory movements do not contain customer-profile fields", async () => {
  const { demoData } = await import("../js/data/demo-data.js");
  const movement = demoData.inventoryMovements.find((record) => record.id === "movement-demo-003");
  assert.ok(movement);
  assert.equal("address" in movement, false);
  assert.equal("serviceLocations" in movement, false);
  assert.equal("notes" in movement, false);
  assert.equal("accountStatus" in movement, false);
});
