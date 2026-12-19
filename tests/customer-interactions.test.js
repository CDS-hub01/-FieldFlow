import test from "node:test";
import assert from "node:assert/strict";
import {
  addCustomerInteraction,
  deleteCustomerInteraction,
  sortCustomerInteractions,
  updateCustomerInteraction,
  validateInteraction
} from "../js/customers/customer-interactions.js";

const customer = () => ({ id: "customer-1", name: "Ada Okoro", interactions: [] });
const validDetails = {
  type: "call",
  subject: "Maintenance enquiry",
  details: "Customer asked about an annual maintenance visit.",
  occurredAt: "2026-12-10T10:30"
};

test("validates interaction type, subject, details and date", () => {
  assert.equal(validateInteraction(validDetails), "");
  assert.match(validateInteraction({ ...validDetails, type: "invalid" }), /valid interaction type/);
  assert.match(validateInteraction({ ...validDetails, subject: "" }), /subject/);
  assert.match(validateInteraction({ ...validDetails, details: "" }), /details/);
  assert.match(validateInteraction({ ...validDetails, occurredAt: "not-a-date" }), /date and time/);
});

test("adds an interaction with stable customer association and timestamps", () => {
  const record = customer();
  const result = addCustomerInteraction(record, validDetails, "2026-12-10T10:35:00.000Z");
  assert.equal(result.saved, true);
  assert.equal(record.interactions.length, 1);
  assert.equal(record.interactions[0].subject, validDetails.subject);
  assert.equal(record.interactions[0].createdAt, "2026-12-10T10:35:00.000Z");
});

test("sorts interactions newest first without mutating the original array", () => {
  const records = [
    { id: "old", occurredAt: "2026-12-01T10:00:00.000Z" },
    { id: "new", occurredAt: "2026-12-09T10:00:00.000Z" }
  ];
  assert.deepEqual(sortCustomerInteractions(records).map((item) => item.id), ["new", "old"]);
  assert.equal(records[0].id, "old");
});

test("updates an existing interaction and rejects missing IDs", () => {
  const record = customer();
  const added = addCustomerInteraction(record, validDetails);
  const updated = updateCustomerInteraction(record, added.interaction.id, { ...validDetails, type: "email", subject: "Updated subject" });
  assert.equal(updated.saved, true);
  assert.equal(record.interactions[0].type, "email");
  assert.equal(record.interactions[0].subject, "Updated subject");
  assert.equal(updateCustomerInteraction(record, "missing", validDetails).saved, false);
});

test("deletes only the selected interaction", () => {
  const record = customer();
  const first = addCustomerInteraction(record, validDetails);
  addCustomerInteraction(record, { ...validDetails, subject: "Second contact" });
  const result = deleteCustomerInteraction(record, first.interaction.id);
  assert.equal(result.deleted, true);
  assert.equal(record.interactions.length, 1);
  assert.equal(record.interactions[0].subject, "Second contact");
});
