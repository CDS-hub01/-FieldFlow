import { getInitials, formatShortDate } from "../utils/formatters.js";

const formatMoney = (amount) => new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 0
}).format(amount);

const formatProfileDate = (value) => value ? formatShortDate(value) : "Not scheduled";
export const getCustomerProfileSummary = (customer, appData) => {
  const jobs = appData.jobs.filter((job) => job.customerId === customer.id);
  const invoices = appData.invoices.filter((invoice) => invoice.customerId === customer.id);
  const paid = appData.payments
    .filter((payment) => invoices.some((invoice) => invoice.id === payment.invoiceId))
    .reduce((sum, payment) => sum + payment.amount, 0);
  const invoiced = invoices.reduce((sum, invoice) => sum + invoice.total, 0);

  return {
    jobs,
    totalJobs: jobs.length,
    completedJobs: jobs.filter((job) => job.status === "completed").length,
    activeJobs: jobs.filter((job) => ["new", "scheduled", "in-progress"].includes(job.status)).length,
    totalInvoiced: invoiced,
    totalPaid: paid,
    outstanding: Math.max(0, invoiced - paid)
  };
};

export const getTechnicianProfileSummary = (technician, appData) => {
  const jobs = appData.jobs.filter((job) => job.technicianId === technician.id);
  const countedJobs = jobs.filter((job) => job.status !== "cancelled");
  const completedJobs = countedJobs.filter((job) => job.status === "completed").length;

  return {
    jobs,
    assignedJobs: jobs.length,
    eligibleJobs: countedJobs.length,
    completedJobs,
    activeJobs: countedJobs.filter((job) => ["new", "scheduled", "in-progress"].includes(job.status)).length,
    completionRate: countedJobs.length ? Math.round(completedJobs / countedJobs.length * 100) : 0
  };
};

const getStatusLabel = (status) => ({
  new: "Pending",
  scheduled: "Scheduled",
  "in-progress": "In progress",
  completed: "Completed",
  cancelled: "Cancelled"
}[status] || status);

const createElement = (tag, className, value) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (value !== undefined) element.textContent = value;
  return element;
};

const createMetric = (label, value, note = "") => {
  const card = createElement("article", "profile-metric");
  card.append(createElement("span", "profile-metric-label", label));
  card.append(createElement("strong", "profile-metric-value", value));
  if (note) card.append(createElement("small", "profile-metric-note", note));
  return card;
};

const createSection = (eyebrow, title) => {
  const section = createElement("section", "profile-section");
  const heading = createElement("div", "profile-section-heading");
  heading.append(createElement("p", "eyebrow", eyebrow), createElement("h3", "", title));
  section.append(heading);
  return section;
};

const renderContact = (person) => {
  const contact = createElement("div", "profile-contact-grid");
  [
    ["Email address", person.email || "Not provided"],
    ["Phone number", person.phone || "Not provided"],
    ["Record created", person.createdAt ? formatProfileDate(person.createdAt) : "Not recorded"]
  ].forEach(([label, value]) => {
    const item = createElement("div", "profile-contact-item");
    item.append(createElement("span", "", label), createElement("strong", "", value));
    contact.append(item);
  });
  return contact;
};

const renderJobHistory = (jobs, appData) => {
  const section = createSection("SERVICE RECORD", "Job history");
  if (!jobs.length) {
    section.append(createElement("p", "empty-state", "No jobs are linked to this profile yet."));
    return section;
  }

  const list = createElement("div", "profile-record-list");
  [...jobs].sort((a, b) => new Date(b.scheduledAt || b.createdAt || 0) - new Date(a.scheduledAt || a.createdAt || 0)).forEach((job) => {
    const row = createElement("article", "profile-record-row");
    const details = createElement("div", "profile-record-details");
    details.append(createElement("strong", "", job.title));
    const technician = appData.technicians.find((record) => record.id === job.technicianId);
    const customer = appData.customers.find((record) => record.id === job.customerId);
    details.append(createElement("small", "", `${job.id} · ${job.category} · ${customer?.name || "Customer not set"} · ${technician?.name || "Unassigned"}`));
    const meta = createElement("div", "profile-record-meta");
    meta.append(createElement("span", `status-pill status-${job.status === "new" ? "pending" : job.status}`, getStatusLabel(job.status)));
    meta.append(createElement("small", "", formatProfileDate(job.scheduledAt || job.createdAt)));
    row.append(details, meta);
    list.append(row);
  });
  section.append(list);
  return section;
};

const renderCustomerInvoices = (customer, appData) => {
  const section = createSection("BILLING", "Invoices and payments");
  const invoices = appData.invoices.filter((invoice) => invoice.customerId === customer.id);
  if (!invoices.length) {
    section.append(createElement("p", "empty-state", "No invoices have been issued to this customer."));
    return section;
  }

  const list = createElement("div", "profile-record-list");
  invoices.sort((a, b) => b.issueDate.localeCompare(a.issueDate)).forEach((invoice) => {
    const paid = appData.payments.filter((payment) => payment.invoiceId === invoice.id).reduce((sum, payment) => sum + payment.amount, 0);
    const balance = Math.max(0, invoice.total - paid);
    const row = createElement("article", "profile-record-row");
    const details = createElement("div", "profile-record-details");
    details.append(createElement("strong", "", invoice.id));
    details.append(createElement("small", "", `Issued ${formatProfileDate(invoice.issueDate)} · Due ${formatProfileDate(invoice.dueDate)}`));
    const amounts = createElement("div", "profile-invoice-amounts");
    amounts.append(createElement("strong", "", formatMoney(invoice.total)));
    amounts.append(createElement("small", "", `${formatMoney(paid)} paid · ${formatMoney(balance)} due`));
    row.append(details, amounts);
    list.append(row);
  });
  section.append(list);
  const totalInvoiced = invoices.reduce((sum, invoice) => sum + invoice.total, 0);
  const totalPaid = appData.payments.filter((payment) => invoices.some((invoice) => invoice.id === payment.invoiceId)).reduce((sum, payment) => sum + payment.amount, 0);
  const totals = createElement("div", "profile-billing-totals");
  totals.append(createElement("span", "", `Total invoiced: ${formatMoney(totalInvoiced)}`));
  totals.append(createElement("strong", "", `Outstanding: ${formatMoney(Math.max(0, totalInvoiced - totalPaid))}`));
  section.append(totals);
  return section;
};

const renderCustomerPayments = (customer, appData) => {
  const section = createSection("TRANSACTION HISTORY", "Recorded payments");
  const customerInvoiceIds = appData.invoices
    .filter((invoice) => invoice.customerId === customer.id)
    .map((invoice) => invoice.id);
  const payments = appData.payments
    .filter((payment) => customerInvoiceIds.includes(payment.invoiceId))
    .sort((first, second) => second.paidAt.localeCompare(first.paidAt));

  if (!payments.length) {
    section.append(createElement("p", "empty-state", "No payments have been recorded for this customer."));
    return section;
  }

  const list = createElement("div", "profile-record-list");
  payments.forEach((payment) => {
    const row = createElement("article", "profile-record-row");
    const details = createElement("div", "profile-record-details");
    details.append(createElement("strong", "", payment.invoiceId));
    details.append(createElement("small", "", `${formatProfileDate(payment.paidAt)} · ${payment.method}${payment.reference ? ` · Ref ${payment.reference}` : ""}`));
    row.append(details, createElement("strong", "profile-payment-amount", formatMoney(payment.amount)));
    list.append(row);
  });
  section.append(list);
  return section;
};

const renderCustomerProfile = (customer, appData, container) => {
  const summary = getCustomerProfileSummary(customer, appData);
  const { jobs } = summary;
  const invoices = appData.invoices.filter((invoice) => invoice.customerId === customer.id);

  const header = createElement("div", "profile-hero");
  header.append(createElement("span", "profile-avatar-large", getInitials(customer.name)));
  const identity = createElement("div", "profile-identity");
  identity.append(createElement("p", "eyebrow", "CUSTOMER PROFILE"), createElement("h2", "", customer.name), createElement("small", "", customer.id));
  header.append(identity);
  container.append(header, renderContact(customer));

  const metrics = createElement("div", "profile-metrics-grid");
  metrics.append(createMetric("Service requests", String(summary.totalJobs)), createMetric("Completed jobs", String(summary.completedJobs)), createMetric("Active jobs", String(summary.activeJobs)), createMetric("Outstanding", formatMoney(summary.outstanding)));
  container.append(metrics, renderJobHistory(jobs, appData), renderCustomerInvoices(customer, appData), renderCustomerPayments(customer, appData));
};

const renderTechnicianProfile = (technician, appData, container) => {
  const summary = getTechnicianProfileSummary(technician, appData);
  const { jobs } = summary;

  const header = createElement("div", "profile-hero");
  header.append(createElement("span", "profile-avatar-large", getInitials(technician.name)));
  const identity = createElement("div", "profile-identity");
  identity.append(createElement("p", "eyebrow", "TECHNICIAN PROFILE"), createElement("h2", "", technician.name), createElement("small", "", `${technician.specialty} · ${technician.id}`));
  header.append(identity);
  container.append(header, renderContact(technician));

  const metrics = createElement("div", "profile-metrics-grid");
  metrics.append(createMetric("Assigned jobs", String(summary.assignedJobs)), createMetric("Completed", String(summary.completedJobs)), createMetric("Active workload", String(summary.activeJobs)), createMetric("Completion rate", `${summary.completionRate}%`, "Completed ÷ non-cancelled jobs"));
  container.append(metrics, renderJobHistory(jobs, appData));
};

export const initializeProfiles = (appData) => {
  const dialog = document.getElementById("profile-dialog");
  const content = document.getElementById("profile-content");
  const closeButton = document.getElementById("close-profile-dialog");

  const openProfile = (type, personId) => {
    const collection = type === "customer" ? appData.customers : appData.technicians;
    const person = collection.find((record) => record.id === personId);
    if (!person) return;

    content.replaceChildren();
    if (type === "customer") renderCustomerProfile(person, appData, content);
    else renderTechnicianProfile(person, appData, content);
    dialog.showModal();
    closeButton.focus();
  };

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-profile-view]");
    if (!trigger) return;
    openProfile(trigger.dataset.profileView, trigger.dataset.personId);
  });

  closeButton.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
};
