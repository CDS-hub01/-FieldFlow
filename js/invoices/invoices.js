import { saveAppData } from "../state/storage.js";
import { getLocalDateKey, getTodayKey } from "../utils/formatters.js";

const formatMoney = (amount) => new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 0
}).format(amount);

const formatDate = (value) => value
  ? new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${value}T00:00:00`))
  : "Not set";

const createElement = (tagName, className, text) => {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

export const getInvoicePaidAmount = (invoice, payments) => payments
  .filter((payment) => payment.invoiceId === invoice.id)
  .reduce((total, payment) => total + payment.amount, 0);

export const getInvoiceStatus = (invoice, payments, today = getTodayKey()) => {
  const paid = getInvoicePaidAmount(invoice, payments);
  const balance = Math.max(0, invoice.total - paid);
  if (balance === 0) return "paid";
  if (invoice.dueDate < today) return "overdue";
  return paid > 0 ? "partial" : "unpaid";
};

const getNextReference = (records, prefix) => {
  const highest = records.reduce((current, record) => {
    const number = Number(record.id.replace(`${prefix}-`, ""));
    return Number.isFinite(number) ? Math.max(current, number) : current;
  }, 1000);
  return `${prefix}-${highest + 1}`;
};

export const validateInvoice = (details, appData) => {
  const job = appData.jobs.find((record) => record.id === details.jobId);
  if (!job || job.status !== "completed") return "Choose a completed job to invoice.";
  if (appData.invoices.some((invoice) => invoice.jobId === details.jobId)) return "This job already has an invoice.";
  if (!details.issueDate || !details.dueDate || details.dueDate < details.issueDate) return "The due date must be on or after the issue date.";
  if (!details.description || details.description.length > 120) return "Enter a service description up to 120 characters.";
  if (!Number.isInteger(details.quantity) || details.quantity < 1 || details.quantity > 100) return "Quantity must be a whole number from 1 to 100.";
  if (!Number.isSafeInteger(details.unitPrice) || details.unitPrice < 1 || details.unitPrice > 1000000000) return "Enter a valid unit price between ₦1 and ₦1,000,000,000.";
  if (!Number.isSafeInteger(details.quantity * details.unitPrice)) return "The invoice total is too large.";
  return "";
};

export const validatePayment = (details, invoice, payments) => {
  if (!invoice) return "The invoice could not be found.";
  if (!Number.isSafeInteger(details.amount) || details.amount < 1) return "Enter a payment amount of at least ₦1.";
  const balance = invoice.total - getInvoicePaidAmount(invoice, payments);
  if (details.amount > balance) return `The payment cannot exceed the outstanding balance of ${formatMoney(balance)}.`;
  if (!details.paidAt || Number.isNaN(new Date(`${details.paidAt}T00:00:00`).getTime())) return "Choose a valid payment date.";
  if (details.paidAt < invoice.issueDate) return "The payment date cannot be before the invoice issue date.";
  if (details.paidAt > getTodayKey()) return "A payment date cannot be in the future.";
  if (!details.method || details.method.length > 40) return "Choose a valid payment method.";
  if (details.reference.length > 60) return "Payment reference must be 60 characters or fewer.";
  return "";
};

const getInvoiceRecords = (appData) => appData.invoices.map((invoice) => {
  const customer = appData.customers.find((record) => record.id === invoice.customerId);
  const paid = getInvoicePaidAmount(invoice, appData.payments);
  return { invoice, customer, paid, balance: Math.max(0, invoice.total - paid), status: getInvoiceStatus(invoice, appData.payments) };
});

export const initializeInvoices = (appData, refreshReports = () => {}, activityCenter) => {
  // Select controls in the same order they appear in the invoice workspace and dialogs.
  const createButton = document.getElementById("create-invoice-button");
  const exportButton = document.getElementById("export-invoices-button");
  const invoiceSummary = document.querySelector('[data-invoices="summary"]');
  const invoiceFeedback = document.getElementById("invoice-feedback");
  const searchInput = document.getElementById("invoice-search");
  const statusFilter = document.getElementById("invoice-status-filter");
  const invoiceTable = document.querySelector('[data-invoices="table"]');
  const invoiceDialog = document.getElementById("invoice-dialog");
  const invoiceForm = document.getElementById("invoice-form");
  const closeInvoiceButton = document.getElementById("close-invoice-dialog");
  const jobInput = document.getElementById("invoice-job-input");
  const issueDateInput = document.getElementById("invoice-issue-date");
  const dueDateInput = document.getElementById("invoice-due-date");
  const descriptionInput = document.getElementById("invoice-description");
  const quantityInput = document.getElementById("invoice-quantity");
  const unitPriceInput = document.getElementById("invoice-unit-price");
  const totalPreview = document.getElementById("invoice-total-preview");
  const invoiceFormFeedback = document.getElementById("invoice-form-feedback");
  const cancelInvoiceButton = document.getElementById("cancel-invoice-form");
  const saveInvoiceButton = document.getElementById("save-invoice-button");
  const paymentDialog = document.getElementById("payment-dialog");
  const paymentForm = document.getElementById("payment-form");
  const paymentDescription = document.getElementById("payment-invoice-description");
  const closePaymentButton = document.getElementById("close-payment-dialog");
  const invoiceIdInput = document.getElementById("payment-invoice-id");
  const paymentAmountInput = document.getElementById("payment-amount");
  const paymentDateInput = document.getElementById("payment-date");
  const paymentMethodInput = document.getElementById("payment-method");
  const paymentReferenceInput = document.getElementById("payment-reference");
  const paymentFeedback = document.getElementById("payment-form-feedback");
  const cancelPaymentButton = document.getElementById("cancel-payment-form");
  const savePaymentButton = document.getElementById("save-payment-button");
  const previewDialog = document.getElementById("invoice-preview-dialog");
  const previewContent = document.getElementById("invoice-preview-content");
  const closePreviewButton = document.getElementById("close-invoice-preview");
  const printButton = document.getElementById("print-invoice-button");
  let activePreviewInvoiceId = "";

  const showFeedback = (element, message, isError = false) => {
    element.textContent = message;
    element.hidden = !message;
    element.classList.toggle("is-error", isError);
    element.classList.toggle("is-success", Boolean(message) && !isError);
  };

  const saveWithRollback = (rollback) => {
    if (saveAppData(appData)) {
      render();
      refreshReports();
      return true;
    }
    rollback();
    render();
    refreshReports();
    showFeedback(invoiceFeedback, "Could not save changes in browser storage. The previous records have been restored.", true);
    return false;
  };

  const renderSummary = () => {
    const records = getInvoiceRecords(appData);
    const total = records.reduce((sum, record) => sum + record.invoice.total, 0);
    const collected = appData.payments.reduce((sum, payment) => sum + payment.amount, 0);
    const outstanding = records.reduce((sum, record) => sum + record.balance, 0);
    const overdue = records.filter((record) => record.status === "overdue").length;
    invoiceSummary.replaceChildren();
    [
      ["Invoiced", formatMoney(total)],
      ["Collected", formatMoney(collected)],
      ["Outstanding", formatMoney(outstanding)],
      ["Overdue", String(overdue)]
    ].forEach(([label, value]) => {
      const card = createElement("article", "invoice-summary-card");
      card.append(createElement("span", "invoice-summary-label", label), createElement("strong", "invoice-summary-value", value));
      invoiceSummary.append(card);
    });
  };

  const renderTable = () => {
    const query = searchInput.value.trim().toLowerCase();
    const records = getInvoiceRecords(appData).filter(({ invoice, customer, status }) => {
      const searchable = [invoice.id, invoice.jobId, customer?.name, invoice.lineItems[0]?.description].filter(Boolean).join(" ").toLowerCase();
      return (!query || searchable.includes(query)) && (statusFilter.value === "all" || status === statusFilter.value);
    }).sort((first, second) => second.invoice.issueDate.localeCompare(first.invoice.issueDate));

    invoiceTable.replaceChildren();
    if (!records.length) {
      const row = createElement("tr");
      const cell = createElement("td", "empty-table-state", appData.invoices.length ? "No invoices match this search or status." : "No invoices yet. Create one from a completed job.");
      cell.colSpan = 8;
      row.append(cell);
      invoiceTable.append(row);
      return;
    }

    records.forEach(({ invoice, customer, balance, status }) => {
      const row = createElement("tr");
      const invoiceCell = createElement("td");
      invoiceCell.append(createElement("strong", "job-title", invoice.id), createElement("small", "job-id", invoice.jobId));
      const statusLabel = { unpaid: "Unpaid", partial: "Partially paid", paid: "Paid", overdue: "Overdue" }[status];
      const statusCell = createElement("td");
      statusCell.append(createElement("span", `status-pill invoice-status-${status}`, statusLabel));
      const actionCell = createElement("td");
      const actions = createElement("div", "invoice-row-actions");
      const viewButton = createElement("button", "table-action", "View");
      viewButton.type = "button";
      viewButton.dataset.invoiceAction = "view";
      viewButton.dataset.invoiceId = invoice.id;
      actions.append(viewButton);
      if (balance > 0) {
        const paymentButton = createElement("button", "table-action", "Add payment");
        paymentButton.type = "button";
        paymentButton.dataset.invoiceAction = "payment";
        paymentButton.dataset.invoiceId = invoice.id;
        actions.append(paymentButton);
      }
      actionCell.append(actions);
      row.append(
        invoiceCell,
        createElement("td", "", customer?.name || "Customer unavailable"),
        createElement("td", "", formatDate(invoice.issueDate)),
        createElement("td", "", formatDate(invoice.dueDate)),
        createElement("td", "invoice-amount", formatMoney(invoice.total)),
        createElement("td", "invoice-amount", formatMoney(balance)),
        statusCell,
        actionCell
      );
      invoiceTable.append(row);
    });
  };

  const render = () => {
    renderSummary();
    renderTable();
  };

  const populateJobOptions = () => {
    jobInput.replaceChildren();
    const availableJobs = appData.jobs.filter((job) => job.status === "completed" && !appData.invoices.some((invoice) => invoice.jobId === job.id));
    const placeholder = createElement("option", "", availableJobs.length ? "Choose a completed job" : "No uninvoiced completed jobs");
    placeholder.value = "";
    placeholder.disabled = true;
    placeholder.selected = true;
    jobInput.append(placeholder);
    availableJobs.forEach((job) => {
      const customer = appData.customers.find((record) => record.id === job.customerId);
      const option = createElement("option", "", `${job.id} · ${job.title} · ${customer?.name || "Customer"}`);
      option.value = job.id;
      jobInput.append(option);
    });
    jobInput.disabled = availableJobs.length === 0;
    saveInvoiceButton.disabled = availableJobs.length === 0;
  };

  const openCreateDialog = () => {
    invoiceForm.reset();
    showFeedback(invoiceFormFeedback, "");
    populateJobOptions();
    issueDateInput.value = getTodayKey();
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 7);
    dueDateInput.value = getLocalDateKey(dueDate);
    quantityInput.value = "1";
    unitPriceInput.value = "";
    descriptionInput.value = "";
    totalPreview.textContent = formatMoney(0);
    invoiceDialog.showModal();
    jobInput.focus();
  };

  const updateInvoicePreviewTotal = () => {
    const quantity = Number(quantityInput.value) || 0;
    const price = Number(unitPriceInput.value) || 0;
    totalPreview.textContent = formatMoney(quantity * price);
  };

  const openPaymentDialog = (invoiceId) => {
    const invoice = appData.invoices.find((record) => record.id === invoiceId);
    if (!invoice) return;
    const balance = invoice.total - getInvoicePaidAmount(invoice, appData.payments);
    paymentForm.reset();
    showFeedback(paymentFeedback, "");
    invoiceIdInput.value = invoice.id;
    paymentDescription.textContent = `${invoice.id} · Outstanding balance ${formatMoney(balance)}`;
    paymentAmountInput.max = String(balance);
    paymentAmountInput.value = String(balance);
    paymentDateInput.value = getTodayKey();
    paymentDialog.showModal();
    paymentAmountInput.focus();
  };

  const appendPreviewLine = (container, label, value, className = "") => {
    const row = createElement("div", `invoice-preview-row ${className}`.trim());
    row.append(createElement("span", "", label), createElement("strong", "", value));
    container.append(row);
  };

  const openInvoicePreview = (invoiceId) => {
    const invoice = appData.invoices.find((record) => record.id === invoiceId);
    if (!invoice) return;
    const customer = appData.customers.find((record) => record.id === invoice.customerId);
    const paid = getInvoicePaidAmount(invoice, appData.payments);
    const balance = invoice.total - paid;
    activePreviewInvoiceId = invoice.id;
    previewContent.replaceChildren();

    const heading = createElement("div", "print-invoice-heading");
    heading.append(createElement("p", "eyebrow", "FIELD SERVICE INVOICE"), createElement("h1", "", "FieldFlow Services"), createElement("p", "", "Service operations demonstration"));
    previewContent.append(heading);

    const metadata = createElement("div", "print-invoice-meta");
    const invoiceDetails = createElement("div");
    invoiceDetails.append(createElement("span", "invoice-preview-kicker", "INVOICE TO"), createElement("strong", "", customer?.name || "Customer unavailable"), createElement("span", "", customer?.email || ""), createElement("span", "", customer?.phone || ""));
    const invoiceNumbers = createElement("div");
    invoiceNumbers.append(createElement("span", "invoice-preview-kicker", "INVOICE DETAILS"));
    appendPreviewLine(invoiceNumbers, "Invoice", invoice.id);
    appendPreviewLine(invoiceNumbers, "Related job", invoice.jobId);
    appendPreviewLine(invoiceNumbers, "Issued", formatDate(invoice.issueDate));
    appendPreviewLine(invoiceNumbers, "Due", formatDate(invoice.dueDate));
    metadata.append(invoiceDetails, invoiceNumbers);
    previewContent.append(metadata);

    const lineTable = createElement("table", "print-invoice-lines");
    const head = createElement("thead");
    const headerRow = createElement("tr");
    ["Description", "Qty", "Unit price", "Amount"].forEach((label) => headerRow.append(createElement("th", "", label)));
    head.append(headerRow);
    const body = createElement("tbody");
    invoice.lineItems.forEach((item) => {
      const row = createElement("tr");
      [item.description, String(item.quantity), formatMoney(item.unitPrice), formatMoney(item.quantity * item.unitPrice)].forEach((value) => row.append(createElement("td", "", value)));
      body.append(row);
    });
    lineTable.append(head, body);
    previewContent.append(lineTable);

    const totals = createElement("div", "print-invoice-totals");
    appendPreviewLine(totals, "Invoice total", formatMoney(invoice.total));
    appendPreviewLine(totals, "Payments received", formatMoney(paid));
    appendPreviewLine(totals, "Balance due", formatMoney(balance), "invoice-preview-balance");
    previewContent.append(totals);
    previewContent.append(createElement("p", "print-invoice-note", "Thank you for your business. This invoice was generated by a frontend demonstration. Payment records are simulated and no money has been transferred."));
    previewDialog.showModal();
  };

  createButton.addEventListener("click", openCreateDialog);
  closeInvoiceButton.addEventListener("click", () => invoiceDialog.close());
  cancelInvoiceButton.addEventListener("click", () => invoiceDialog.close());
  quantityInput.addEventListener("input", updateInvoicePreviewTotal);
  unitPriceInput.addEventListener("input", updateInvoicePreviewTotal);
  jobInput.addEventListener("change", () => {
    const job = appData.jobs.find((record) => record.id === jobInput.value);
    if (!job) return;
    descriptionInput.value = job.title;
    const categoryEstimate = { HVAC: 45000, Plumbing: 28000, Electrical: 35000, Maintenance: 22000 }[job.category] || 25000;
    unitPriceInput.value = String(categoryEstimate);
    updateInvoicePreviewTotal();
  });

  invoiceForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (saveInvoiceButton.disabled) return;
    saveInvoiceButton.disabled = true;
    const details = {
      jobId: jobInput.value,
      issueDate: issueDateInput.value,
      dueDate: dueDateInput.value,
      description: descriptionInput.value.trim(),
      quantity: Number(quantityInput.value),
      unitPrice: Number(unitPriceInput.value)
    };
    const validationMessage = validateInvoice(details, appData);
    if (validationMessage) {
      showFeedback(invoiceFormFeedback, validationMessage, true);
      saveInvoiceButton.disabled = false;
      return;
    }

    const job = appData.jobs.find((record) => record.id === details.jobId);
    const previousInvoices = [...appData.invoices];
    const invoice = {
      id: getNextReference(appData.invoices, "INV"),
      jobId: job.id,
      customerId: job.customerId,
      issueDate: details.issueDate,
      dueDate: details.dueDate,
      lineItems: [{ description: details.description, quantity: details.quantity, unitPrice: details.unitPrice }],
      total: details.quantity * details.unitPrice,
      createdAt: new Date().toISOString()
    };
    appData.invoices.unshift(invoice);
    if (saveWithRollback(() => appData.invoices.splice(0, appData.invoices.length, ...previousInvoices))) {
      invoiceDialog.close();
      showFeedback(invoiceFeedback, `${invoice.id} created successfully.`);
      const customer = appData.customers.find((record) => record.id === invoice.customerId);
      activityCenter?.record({ title: "Invoice created", description: `${invoice.id} · ${customer?.name || "Customer"} · ${formatMoney(invoice.total)}`, kind: "billing", notify: true });
    }
    saveInvoiceButton.disabled = false;
  });

  closePaymentButton.addEventListener("click", () => paymentDialog.close());
  cancelPaymentButton.addEventListener("click", () => paymentDialog.close());
  paymentForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (savePaymentButton.disabled) return;
    savePaymentButton.disabled = true;
    const invoice = appData.invoices.find((record) => record.id === invoiceIdInput.value);
    const details = {
      amount: Number(paymentAmountInput.value),
      paidAt: paymentDateInput.value,
      method: paymentMethodInput.value,
      reference: paymentReferenceInput.value.trim()
    };
    const validationMessage = validatePayment(details, invoice, appData.payments);
    if (validationMessage) {
      showFeedback(paymentFeedback, validationMessage, true);
      savePaymentButton.disabled = false;
      return;
    }

    const previousPayments = [...appData.payments];
    const payment = {
      id: getNextReference(appData.payments, "PAY"),
      invoiceId: invoice.id,
      amount: details.amount,
      paidAt: details.paidAt,
      method: details.method,
      reference: details.reference,
      createdAt: new Date().toISOString()
    };
    appData.payments.push(payment);
    if (saveWithRollback(() => appData.payments.splice(0, appData.payments.length, ...previousPayments))) {
      paymentDialog.close();
      showFeedback(invoiceFeedback, `${formatMoney(payment.amount)} payment recorded against ${invoice.id}.`);
      activityCenter?.record({ title: "Payment recorded", description: `${formatMoney(payment.amount)} received for ${invoice.id}.`, kind: "billing", notify: true });
    }
    savePaymentButton.disabled = false;
  });

  invoiceTable.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-invoice-action]");
    if (!button) return;
    const { invoiceAction, invoiceId } = button.dataset;
    if (invoiceAction === "payment") openPaymentDialog(invoiceId);
    if (invoiceAction === "view") openInvoicePreview(invoiceId);
  });

  searchInput.addEventListener("input", renderTable);
  statusFilter.addEventListener("change", renderTable);
  closePreviewButton.addEventListener("click", () => previewDialog.close());
  printButton.addEventListener("click", () => window.print());

  exportButton.addEventListener("click", () => {
    if (!appData.invoices.length) {
      showFeedback(invoiceFeedback, "There are no invoices to export.", true);
      return;
    }
    const headers = ["Invoice", "Job", "Customer", "Issue date", "Due date", "Total NGN", "Paid NGN", "Balance NGN", "Status"];
    const rows = getInvoiceRecords(appData).map(({ invoice, customer, paid, balance, status }) => [invoice.id, invoice.jobId, customer?.name || "Customer unavailable", invoice.issueDate, invoice.dueDate, invoice.total, paid, balance, status]);
    const csv = [headers, ...rows].map((row) => row.map((value) => `"${String(value ?? "").replace(/[\r\n]+/g, " ").replace(/^[=+@\-]/, "'$&").replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = createElement("a");
    link.href = url;
    link.download = `fieldflow-invoices-${getTodayKey()}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showFeedback(invoiceFeedback, `${appData.invoices.length} invoices exported.`);
  });

  invoiceDialog.addEventListener("close", () => {
    invoiceForm.reset();
    showFeedback(invoiceFormFeedback, "");
    saveInvoiceButton.disabled = false;
  });
  paymentDialog.addEventListener("close", () => {
    paymentForm.reset();
    invoiceIdInput.value = "";
    showFeedback(paymentFeedback, "");
    savePaymentButton.disabled = false;
  });

  render();
  return { render };
};
