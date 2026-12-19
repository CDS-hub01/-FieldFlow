import { demoData } from "../data/demo-data.js";

const STORAGE_KEY = "fieldflow.app-state";
const THEME_KEY = "fieldflow.theme";

const readStoredValue = (key) => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const writeStoredValue = (key, value) => {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
};

const cloneDemoData = () => JSON.parse(JSON.stringify(demoData));

const isValidRecordCollection = (value, keys) => (
  Array.isArray(value)
  && value.every((record) => record && typeof record === "object" && keys.every((key) => typeof record[key] === "string"))
);

const isValidAppData = (value) => (
  value
  && [3, 4, 5, 6, 7, 8, 9, 10, demoData.schemaVersion].includes(value.schemaVersion)
  && isValidRecordCollection(value.jobs, ["id", "title", "status", "priority"])
  && isValidRecordCollection(value.technicians, ["id", "name", "specialty"])
  && isValidRecordCollection(value.customers, ["id", "name"])
  && (value.schemaVersion === 3 || (
    Array.isArray(value.invoices)
    && Array.isArray(value.payments)
    && value.invoices.every((invoice) => (
      invoice
      && typeof invoice.id === "string"
      && typeof invoice.jobId === "string"
      && typeof invoice.customerId === "string"
      && typeof invoice.issueDate === "string"
      && typeof invoice.dueDate === "string"
      && Number.isSafeInteger(invoice.total)
      && invoice.total > 0
      && Array.isArray(invoice.lineItems)
      && invoice.lineItems.every((item) => item && typeof item.description === "string" && Number.isInteger(item.quantity) && Number.isSafeInteger(item.unitPrice))
    ))
    && value.payments.every((payment) => (
      payment
      && typeof payment.id === "string"
      && typeof payment.invoiceId === "string"
      && Number.isSafeInteger(payment.amount)
      && payment.amount > 0
      && typeof payment.paidAt === "string"
    ))
  ))
  && (value.schemaVersion < 6 || (
    Array.isArray(value.inventoryItems)
    && Array.isArray(value.inventoryMovements)
    && value.inventoryItems.every((item) => (
      item && typeof item.id === "string" && typeof item.sku === "string"
      && typeof item.name === "string" && typeof item.category === "string"
      && typeof item.unit === "string" && Number.isSafeInteger(item.onHand) && item.onHand >= 0
      && Number.isSafeInteger(item.reorderLevel) && item.reorderLevel >= 0
      && Number.isSafeInteger(item.unitCost) && item.unitCost >= 0
    ))
    && value.inventoryMovements.every((movement) => (
      movement && typeof movement.id === "string" && typeof movement.itemId === "string"
      && ["receipt", "issue", "adjustment"].includes(movement.type)
      && Number.isSafeInteger(movement.quantity) && movement.quantity >= 0
      && Number.isSafeInteger(movement.balanceAfter) && movement.balanceAfter >= 0
      && typeof movement.reason === "string" && typeof movement.createdAt === "string"
    ))
  ))
  && (value.schemaVersion < 7 || (
    Array.isArray(value.suppliers)
    && Array.isArray(value.purchaseOrders)
    && value.suppliers.every((supplier) => supplier && typeof supplier.id === "string" && typeof supplier.name === "string")
    && value.purchaseOrders.every((order) => (
      order && typeof order.id === "string" && typeof order.number === "string"
      && typeof order.supplierId === "string"
      && ["ordered", "partially-received", "received"].includes(order.status)
      && Array.isArray(order.lines)
      && order.lines.every((line) => line && typeof line.itemId === "string" && typeof line.name === "string"
        && Number.isSafeInteger(line.quantity) && line.quantity > 0
        && Number.isSafeInteger(line.receivedQuantity) && line.receivedQuantity >= 0 && line.receivedQuantity <= line.quantity
        && Number.isSafeInteger(line.unitCost) && line.unitCost >= 0)
    ))
  ))
  && (value.schemaVersion < 8 || (
    value.customers.every((customer) => (
      customer
      && typeof customer.address === "object" && customer.address !== null
      && ["street", "city", "state", "postalCode", "country"].every((key) => typeof customer.address[key] === "string")
      && Array.isArray(customer.serviceLocations)
      && customer.serviceLocations.every((location) => location && typeof location.id === "string"
        && typeof location.label === "string" && typeof location.street === "string"
        && typeof location.city === "string" && typeof location.state === "string"
        && typeof location.postalCode === "string" && typeof location.country === "string"
        && typeof location.isDefault === "boolean")
      && Array.isArray(customer.notes)
      && customer.notes.every((note) => note && typeof note.id === "string"
        && typeof note.text === "string" && typeof note.createdAt === "string")
      && ["active", "inactive", "archived"].includes(customer.accountStatus)
    ))
  ))
  && (value.schemaVersion < 9 || value.customers.every((customer) => (
    Array.isArray(customer.interactions)
    && customer.interactions.every((interaction) => interaction
      && typeof interaction.id === "string"
      && ["call", "email", "meeting", "visit", "message", "other"].includes(interaction.type)
      && typeof interaction.subject === "string"
      && typeof interaction.details === "string"
      && typeof interaction.occurredAt === "string"
      && typeof interaction.createdAt === "string")
  )))
  && (value.schemaVersion < 10 || (
    Array.isArray(value.followUps)
    && value.followUps.every((item) => item
      && typeof item.id === "string"
      && typeof item.customerId === "string"
      && value.customers.some((customer) => customer.id === item.customerId)
      && typeof item.title === "string"
      && typeof item.notes === "string"
      && ["low", "normal", "high", "urgent"].includes(item.priority)
      && typeof item.dueAt === "string"
      && ["pending", "completed", "cancelled"].includes(item.status)
      && typeof item.createdAt === "string"
      && typeof item.updatedAt === "string"
      && typeof item.completedAt === "string")
  ))
  && (value.schemaVersion < 11 || (
    Array.isArray(value.customerFeedback)
    && value.customerFeedback.every((item) => item
      && typeof item.id === "string"
      && typeof item.customerId === "string"
      && value.customers.some((customer) => customer.id === item.customerId)
      && (!item.jobId || value.jobs.some((job) => job.id === item.jobId && job.customerId === item.customerId))
      && Number.isInteger(item.rating) && item.rating >= 1 && item.rating <= 5
      && ["service_quality", "communication", "timeliness", "value", "overall"].includes(item.category)
      && typeof item.comment === "string"
      && typeof item.createdAt === "string"
      && typeof item.updatedAt === "string")
  ))
);

export const migrateAppData = (storedData) => {
  let migratedData = storedData;

  // Version 3 predates billing, so add empty billing collections without replacing existing records.
  if (migratedData.schemaVersion === 3) {
    migratedData = { ...migratedData, schemaVersion: 4, invoices: [], payments: [] };
  }

  // Version 5 adds derived profile views and therefore needs no new stored fields.
  if (migratedData.schemaVersion === 4) {
    migratedData = { ...migratedData, schemaVersion: 5 };
  }

  // Version 6 introduces inventory without replacing existing jobs, people or billing records.
  if (migratedData.schemaVersion === 5) {
    migratedData = { ...migratedData, schemaVersion: 6, inventoryItems: [], inventoryMovements: [] };
  }

  // Version 7 adds supplier and purchase-order collections without changing existing stock.
  if (migratedData.schemaVersion === 6) {
    migratedData = { ...migratedData, schemaVersion: 7, suppliers: [], purchaseOrders: [] };
  }

  // Version 8 adds customer profile fields while preserving all existing customer/job/invoice IDs.
  if (migratedData.schemaVersion === 7) {
    migratedData = {
      ...migratedData,
      schemaVersion: 8,
      customers: migratedData.customers.map((customer) => ({
        ...customer,
        address: customer.address && typeof customer.address === "object"
          ? { street: "", city: "", state: "", postalCode: "", country: "Nigeria", ...customer.address }
          : { street: "", city: "", state: "", postalCode: "", country: "Nigeria" },
        serviceLocations: Array.isArray(customer.serviceLocations) ? customer.serviceLocations : [],
        notes: Array.isArray(customer.notes) ? customer.notes : [],
        accountStatus: ["active", "inactive", "archived"].includes(customer.accountStatus) ? customer.accountStatus : "active"
      }))
    };
  }

  // Version 9 adds customer interaction histories without changing existing customer or job links.
  if (migratedData.schemaVersion === 8) {
    migratedData = {
      ...migratedData,
      schemaVersion: 9,
      customers: migratedData.customers.map((customer) => ({
        ...customer,
        interactions: Array.isArray(customer.interactions) ? customer.interactions : []
      }))
    };
  }

  // Version 10 introduces customer-linked follow-ups as a separate collection.
  if (migratedData.schemaVersion === 9) {
    migratedData = { ...migratedData, schemaVersion: 10, followUps: [] };
  }

  // Version 11 adds customer feedback as an independent collection, preserving existing CRM history.
  if (migratedData.schemaVersion === 10) {
    migratedData = { ...migratedData, schemaVersion: 11, customerFeedback: [] };
  }

  return migratedData;
};

export const loadAppData = () => {
  const storedValue = readStoredValue(STORAGE_KEY);

  if (storedValue) {
    try {
      const parsedValue = JSON.parse(storedValue);
      if (isValidAppData(parsedValue)) {
        const migratedData = migrateAppData(parsedValue);
        if (migratedData !== parsedValue) saveAppData(migratedData);
        return migratedData;
      }
    } catch {
      // Invalid browser data should never prevent the dashboard from opening.
    }
  }

  const freshData = cloneDemoData();
  saveAppData(freshData);
  return freshData;
};

export const saveAppData = (appData) => writeStoredValue(STORAGE_KEY, JSON.stringify(appData));

export const loadTheme = () => {
  const storedTheme = readStoredValue(THEME_KEY);
  return storedTheme === "dark" || storedTheme === "light" ? storedTheme : "light";
};

export const saveTheme = (theme) => writeStoredValue(THEME_KEY, theme);
