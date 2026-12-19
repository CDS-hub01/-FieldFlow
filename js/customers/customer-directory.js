import { renderCustomerRetention } from "./customer-retention.js";
import { renderCustomerInteractions } from "./customer-interactions.js";
import { renderCustomerFollowUps } from "./follow-ups.js";
import { renderCustomerFeedback } from "./customer-feedback.js";

const formatDate = (value) => {
  if (!value) return "Not recorded";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Not recorded" : new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", year: "numeric" }).format(date);
};

const formatCurrency = (amount) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(Number.isFinite(amount) ? amount : 0);

export const getCustomerCRMRecords = (appData) => (appData.customers || []).map((customer) => {
  const jobs = (appData.jobs || []).filter((job) => job.customerId === customer.id);
  const invoices = (appData.invoices || []).filter((invoice) => invoice.customerId === customer.id);
  const latestJob = jobs.slice().sort((a, b) => new Date(b.completedAt || b.scheduledAt || b.createdAt || 0) - new Date(a.completedAt || a.scheduledAt || a.createdAt || 0))[0] || null;
  const lifetimeInvoiced = invoices.reduce((total, invoice) => total + (Number.isSafeInteger(invoice.total) ? invoice.total : 0), 0);
  return {
    ...customer,
    jobCount: jobs.length,
    completedJobCount: jobs.filter((job) => job.status === "completed").length,
    invoiceCount: invoices.length,
    lifetimeInvoiced,
    latestJobAt: latestJob?.completedAt || latestJob?.scheduledAt || latestJob?.createdAt || "",
    latestJobTitle: latestJob?.title || ""
  };
});

export const filterCustomerCRMRecords = (records, query = "", filter = "all") => {
  const normalized = query.trim().toLowerCase();
  return records.filter((customer) => {
    const matchesQuery = !normalized || [customer.name, customer.email, customer.phone].some((value) => String(value || "").toLowerCase().includes(normalized));
    const matchesFilter = filter === "repeat" ? customer.jobCount > 1
      : filter === "new" ? customer.jobCount === 1
        : filter === "no-service" ? customer.jobCount === 0
          : ["active", "inactive", "archived"].includes(filter) ? (customer.accountStatus || "active") === filter : true;
    return matchesQuery && matchesFilter;
  }).sort((a, b) => new Date(b.latestJobAt || b.createdAt || 0) - new Date(a.latestJobAt || a.createdAt || 0) || a.name.localeCompare(b.name));
};

export const getCustomerCRMProfile = (appData, customerId) => {
  const customer = (appData.customers || []).find((record) => record.id === customerId);
  if (!customer) return null;
  const jobs = (appData.jobs || []).filter((job) => job.customerId === customerId)
    .sort((a, b) => new Date(b.completedAt || b.scheduledAt || b.createdAt || 0) - new Date(a.completedAt || a.scheduledAt || a.createdAt || 0));
  const invoices = (appData.invoices || []).filter((invoice) => invoice.customerId === customerId)
    .sort((a, b) => new Date(b.issueDate || 0) - new Date(a.issueDate || 0));
  return { customer, jobs, invoices };
};

const createElement = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

const makeField = (labelText, name, value = "", required = false) => {
  const label = createElement("label", "crm-edit-field");
  label.append(createElement("span", "", labelText));
  const input = createElement("input", "");
  input.name = name;
  input.value = value || "";
  input.maxLength = name === "street" ? 160 : 100;
  input.required = required;
  input.autocomplete = "off";
  label.append(input);
  return label;
};

const makeProfileSection = (title, className = "crm-profile-block") => {
  const section = createElement("section", className);
  section.append(createElement("h4", "", title));
  return section;
};

export const initializeCustomerCRM = (appData, saveAppData = () => true, activityCenter = null) => {
  const metricsElement = document.querySelector('[data-crm="metrics"]');
  const listElement = document.querySelector('[data-crm="customer-list"]');
  const profileElement = document.querySelector('[data-crm="profile"]');
  const searchInput = document.getElementById("crm-customer-search");
  const filterInput = document.getElementById("crm-customer-filter");
  let selectedCustomerId = "";
  let retentionElement = document.querySelector('[data-crm="retention"]');
  if (!retentionElement) {
    retentionElement = createElement("div", "crm-retention-host");
    retentionElement.dataset.crm = "retention";
    metricsElement.insertAdjacentElement("afterend", retentionElement);
  }

  const renderMetrics = (records) => {
    const repeat = records.filter((customer) => customer.jobCount > 1).length;
    const noService = records.filter((customer) => customer.jobCount === 0).length;
    const completed = records.reduce((sum, customer) => sum + customer.completedJobCount, 0);
    metricsElement.replaceChildren();
    [
      ["Total customers", records.length, "Customer records in this workspace"],
      ["Repeat customers", repeat, "Customers with more than one job"],
      ["Without service", noService, "Customers with no linked jobs"],
      ["Completed services", completed, "Completed jobs across customers"]
    ].forEach(([label, value, detail]) => {
      const card = createElement("article", "crm-metric");
      card.append(createElement("span", "report-metric-label", label), createElement("strong", "", String(value)), createElement("small", "", detail));
      metricsElement.append(card);
    });
  };

  let profileFeedback = "";

  const renderProfile = () => {
    const profile = getCustomerCRMProfile(appData, selectedCustomerId);
    profileElement.replaceChildren();
    if (!profile) {
      const empty = createElement("div", "crm-profile-empty");
      empty.append(createElement("span", "crm-profile-empty-icon", "◎"), createElement("h3", "", "Select a customer"), createElement("p", "", "Choose a customer from the directory to review their contact details, service history and invoice records."));
      profileElement.append(empty);
      return;
    }
    const { customer, jobs, invoices } = profile;
    const header = createElement("div", "crm-profile-header");
    const initials = customer.name.split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase();
    const avatar = createElement("span", "crm-avatar", initials);
    const identity = createElement("div");
    identity.append(createElement("h3", "", customer.name), createElement("p", "", `${jobs.length} linked service ${jobs.length === 1 ? "job" : "jobs"}`));
    header.append(avatar, identity);
    profileElement.append(header);

    const editor = createElement("form", "crm-profile-editor");
    editor.noValidate = false;
    const editorHeading = createElement("div", "crm-editor-heading");
    editorHeading.append(createElement("h4", "", "Customer details"), createElement("span", "crm-status-pill", customer.accountStatus || "active"));
    editor.append(editorHeading);
    const contactGrid = createElement("div", "crm-edit-grid");
    contactGrid.append(
      makeField("Full name", "name", customer.name, true),
      makeField("Email", "email", customer.email),
      makeField("Phone", "phone", customer.phone)
    );
    const address = customer.address || {};
    contactGrid.append(
      makeField("Street address", "street", address.street),
      makeField("City", "city", address.city),
      makeField("State / region", "state", address.state),
      makeField("Postal code", "postalCode", address.postalCode),
      makeField("Country", "country", address.country || "Nigeria")
    );
    editor.append(contactGrid);
    const statusLabel = createElement("label", "crm-edit-field");
    statusLabel.append(createElement("span", "", "Account status"));
    const statusSelect = createElement("select", "");
    statusSelect.name = "accountStatus";
    [["active","Active"],["inactive","Inactive"],["archived","Archived"]].forEach(([value,label]) => {
      const option = createElement("option", "", label); option.value = value; option.selected = (customer.accountStatus || "active") === value; statusSelect.append(option);
    });
    statusLabel.append(statusSelect);
    editor.append(statusLabel);
    const saveDetails = createElement("button", "button button-primary", "Save customer details");
    saveDetails.type = "submit";
    editor.append(saveDetails);
    if (profileFeedback) editor.append(createElement("p", "crm-form-feedback", profileFeedback));
    editor.addEventListener("submit", (event) => {
      event.preventDefault();
      const formData = new FormData(editor);
      const details = Object.fromEntries(formData.entries());
      const name = String(details.name || "").trim();
      const email = String(details.email || "").trim();
      const phone = String(details.phone || "").trim();
      if (!name || name.length > 80 || (email && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) || (phone && !/^[+\\d()\\s.-]{7,24}$/.test(phone))) {
        profileFeedback = "Check the name, email and phone fields. Enter a valid name and contact format.";
        renderProfile();
        return;
      }
      const previous = { ...customer, address: { ...(customer.address || {}) } };
      Object.assign(customer, { name, email, phone, accountStatus: details.accountStatus,
        address: { street: String(details.street || "").trim(), city: String(details.city || "").trim(),
          state: String(details.state || "").trim(), postalCode: String(details.postalCode || "").trim(),
          country: String(details.country || "").trim() || "Nigeria" } });
      if (!saveAppData(appData)) {
        Object.assign(customer, previous);
        profileFeedback = "Could not save changes in this browser. Your previous details have been restored.";
      } else {
        profileFeedback = "Customer details saved.";
        activityCenter?.record({ title: "Customer profile updated", description: `${customer.name}'s profile details were updated.`, kind: "people" });
      }
      render();
    });
    profileElement.append(editor);

    const locationsSection = makeProfileSection("Service locations");
    const locations = Array.isArray(customer.serviceLocations) ? customer.serviceLocations : [];
    if (!locations.length) locationsSection.append(createElement("p", "crm-empty-list", "No additional service locations have been added."));
    locations.forEach((location) => {
      const item = createElement("div", "crm-history-item");
      item.append(createElement("strong", "", `${location.label}${location.isDefault ? " · Default" : ""}`),
        createElement("small", "", [location.street, location.city, location.state, location.postalCode, location.country].filter(Boolean).join(", ")));
      const remove = createElement("button", "text-button", "Remove location");
      remove.type = "button"; remove.dataset.removeLocation = location.id;
      item.append(remove); locationsSection.append(item);
    });
    const locationForm = createElement("form", "crm-location-form");
    const locationFields = createElement("div", "crm-edit-grid");
    locationFields.append(makeField("Location label", "label", "", true), makeField("Street address", "street", "", true),
      makeField("City", "city", "", true), makeField("State / region", "state", "", true),
      makeField("Postal code", "postalCode"), makeField("Country", "country", "Nigeria"));
    locationForm.append(locationFields);
    const addLocation = createElement("button", "button button-secondary", "Add service location");
    addLocation.type = "submit"; locationForm.append(addLocation);
    locationForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const values = Object.fromEntries(new FormData(locationForm).entries());
      const clean = Object.fromEntries(Object.entries(values).map(([key,value]) => [key,String(value).trim()]));
      if (Object.values(clean).slice(0,4).some((value) => !value)) return;
      const location = { id: `loc-${Date.now()}-${Math.random().toString(36).slice(2,7)}`, ...clean, country: clean.country || "Nigeria", isDefault: locations.length === 0 };
      customer.serviceLocations ||= [];
      customer.serviceLocations.push(location);
      if (!saveAppData(appData)) { customer.serviceLocations.pop(); profileFeedback = "Could not save this location."; }
      else { profileFeedback = "Service location added."; activityCenter?.record({ title: "Service location added", description: `${location.label} added to ${customer.name}'s profile.`, kind: "people" }); }
      render();
    });
    locationsSection.append(locationForm);
    locationsSection.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-remove-location]");
      if (!button) return;
      const old = customer.serviceLocations.slice();
      customer.serviceLocations = customer.serviceLocations.filter((entry) => entry.id !== button.dataset.removeLocation);
      if (customer.serviceLocations.length && !customer.serviceLocations.some((entry) => entry.isDefault)) customer.serviceLocations[0].isDefault = true;
      if (!saveAppData(appData)) customer.serviceLocations = old;
      render();
    });
    profileElement.append(locationsSection);

    const notesSection = makeProfileSection(`Internal notes · ${(customer.notes || []).length}`);
    (customer.notes || []).slice().sort((a,b) => new Date(b.createdAt)-new Date(a.createdAt)).forEach((note) => {
      const item = createElement("div", "crm-history-item");
      item.append(createElement("strong", "", note.text), createElement("small", "", formatDate(note.createdAt)));
      const remove = createElement("button", "text-button", "Delete note");
      remove.type = "button"; remove.dataset.removeNote = note.id; item.append(remove); notesSection.append(item);
    });
    const noteForm = createElement("form", "crm-note-form");
    const noteLabel = createElement("label", "crm-edit-field");
    noteLabel.append(createElement("span", "", "Add an internal note"));
    const noteInput = createElement("textarea"); noteInput.name = "note"; noteInput.rows = 3; noteInput.maxLength = 1000; noteInput.required = true;
    noteLabel.append(noteInput); noteForm.append(noteLabel);
    const addNote = createElement("button", "button button-secondary", "Save note"); addNote.type = "submit"; noteForm.append(addNote);
    noteForm.addEventListener("submit", (event) => {
      event.preventDefault(); const text = noteInput.value.trim(); if (!text) return;
      customer.notes ||= [];
      const note = { id: `note-${Date.now()}-${Math.random().toString(36).slice(2,7)}`, text, createdAt: new Date().toISOString() };
      customer.notes.unshift(note);
      if (!saveAppData(appData)) { customer.notes.shift(); profileFeedback = "Could not save this note."; }
      else { profileFeedback = "Note saved."; activityCenter?.record({ title: "Customer note added", description: `A note was added to ${customer.name}'s profile.`, kind: "people" }); }
      render();
    });
    notesSection.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-remove-note]");
      if (!button) return;
      const old = customer.notes.slice();
      customer.notes = customer.notes.filter((note) => note.id !== button.dataset.removeNote);
      if (!saveAppData(appData)) customer.notes = old;
      render();
    });
    notesSection.append(noteForm);
    profileElement.append(notesSection);


    renderCustomerInteractions(profileElement, customer, () => saveAppData(appData), activityCenter);
    renderCustomerFollowUps(profileElement, customer, appData);
    renderCustomerFeedback(profileElement, customer, appData, saveAppData, activityCenter);

    const serviceBlock = createElement("section", "crm-profile-block");
    serviceBlock.append(createElement("h4", "", `Service history · ${jobs.length}`));
    if (!jobs.length) serviceBlock.append(createElement("p", "crm-empty-list", "No jobs are linked to this customer yet."));
    jobs.slice(0, 8).forEach((job) => {
      const item = createElement("div", "crm-history-item");
      item.append(createElement("strong", "", job.title), createElement("small", "", `${job.id} · ${job.status} · ${formatDate(job.completedAt || job.scheduledAt || job.createdAt)}`));
      serviceBlock.append(item);
    });
    profileElement.append(serviceBlock);

    const invoiceBlock = createElement("section", "crm-profile-block");
    const invoicedTotal = invoices.reduce((sum, invoice) => sum + (Number.isSafeInteger(invoice.total) ? invoice.total : 0), 0);
    invoiceBlock.append(createElement("h4", "", `Invoices · ${invoices.length}`));
    const totalLine = createElement("div", "crm-detail-line");
    totalLine.append(createElement("span", "", "Total invoiced"), createElement("strong", "", formatCurrency(invoicedTotal)));
    invoiceBlock.append(totalLine);
    if (!invoices.length) invoiceBlock.append(createElement("p", "crm-empty-list", "No invoices are linked to this customer."));
    invoices.slice(0, 5).forEach((invoice) => {
      const item = createElement("div", "crm-history-item");
      item.append(createElement("strong", "", invoice.number || invoice.id), createElement("small", "", `${invoice.status || "Recorded"} · ${formatDate(invoice.issueDate)} · ${formatCurrency(invoice.total)}`));
      invoiceBlock.append(item);
    });
    profileElement.append(invoiceBlock);
  };

  const render = () => {
    const records = getCustomerCRMRecords(appData);
    const visible = filterCustomerCRMRecords(records, searchInput.value, filterInput.value);
    renderMetrics(records);
    renderCustomerRetention(retentionElement, appData);
    listElement.replaceChildren();
    if (!visible.length) {
      listElement.append(createElement("p", "crm-empty-list", "No customers match this search or filter."));
    } else {
      visible.forEach((customer) => {
        const row = createElement("article", "crm-customer-row");
        const copy = createElement("div", "crm-customer-copy");
        copy.append(createElement("strong", "", customer.name), createElement("small", "", customer.email || customer.phone || "No contact details recorded"));
        const meta = createElement("div", "crm-customer-meta");
        meta.append(createElement("span", "crm-customer-count", `${customer.jobCount} jobs`));
        const status = createElement("span", `crm-status-pill crm-status-${customer.accountStatus || "active"}`, customer.accountStatus || "active");
        meta.append(status);
        const button = createElement("button", "button button-secondary", selectedCustomerId === customer.id ? "Selected" : "View profile");
        button.type = "button";
        button.dataset.crmCustomerId = customer.id;
        meta.append(button);
        row.append(copy, meta);
        listElement.append(row);
      });
    }
    if (selectedCustomerId && !records.some((customer) => customer.id === selectedCustomerId)) selectedCustomerId = "";
    renderProfile();
  };

  searchInput.addEventListener("input", render);
  filterInput.addEventListener("change", render);
  listElement.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-crm-customer-id]");
    if (!button) return;
    selectedCustomerId = button.dataset.crmCustomerId;
    render();
  });
  render();
  return { render };
};
