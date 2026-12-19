import { saveAppData } from "../state/storage.js";
import { updateJob } from "../state/jobs.js";
import { applyServiceStockDeduction, prepareServiceStockDeduction } from "../inventory/stock-transactions.js";

const createElement = (tagName, className, text) => {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

const getCustomer = (appData, customerId) => appData.customers.find((customer) => customer.id === customerId);
const getTechnician = (appData, technicianId) => appData.technicians.find((technician) => technician.id === technicianId);
const isServiceCandidate = (job) => ["in-progress", "completed"].includes(job.status);
const cloneRecord = (record) => record ? JSON.parse(JSON.stringify(record)) : null;

const formatJobDate = (job) => {
  const value = job.completedAt || job.scheduledAt || job.createdAt;
  if (!value) return "Date not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date not recorded";
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric"
  }).format(date);
};

export const getServiceReportMetrics = (appData) => {
  const completedJobs = appData.jobs.filter((job) => job.status === "completed");
  const candidates = appData.jobs.filter(isServiceCandidate);
  const reports = candidates.filter((job) => Boolean(job.serviceReport));

  return {
    completedJobs: completedJobs.length,
    reportsSaved: reports.length,
    reportsNeeded: completedJobs.filter((job) => !job.serviceReport).length,
    workInProgress: candidates.filter((job) => job.status === "in-progress").length
  };
};

export const validateServiceReport = (report) => {
  if (!report || typeof report !== "object") return "Choose a valid service report.";
  if (typeof report.workPerformed !== "string" || !report.workPerformed.trim()) {
    return "Describe the work performed before saving the report.";
  }
  if (report.workPerformed.trim().length > 2000) {
    return "The work description must be 2,000 characters or fewer.";
  }
  if (typeof report.customerSummary !== "string" || !report.customerSummary.trim()) {
    return "Add a customer-facing service summary before completing the job.";
  }
  if (report.customerSummary.trim().length > 1200) {
    return "The customer summary must be 1,200 characters or fewer.";
  }
  if (!Number.isInteger(report.labourMinutes) || report.labourMinutes < 1 || report.labourMinutes > 1440) {
    return "Enter actual labour between 1 minute and 24 hours.";
  }
  if (!Array.isArray(report.materials) || report.materials.length > 30) {
    return "A report can contain up to 30 material lines.";
  }

  for (const item of report.materials) {
    if (!item || typeof item.name !== "string" || !item.name.trim() || item.name.length > 80) {
      return "Each material needs a name of 1 to 80 characters.";
    }
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99999) {
      return "Material quantities must be whole numbers between 1 and 99,999.";
    }
    if (typeof item.unit !== "string" || item.unit.length > 20) return "Material units must be 20 characters or fewer.";
    if (typeof item.notes !== "string" || item.notes.length > 120) return "Material notes must be 120 characters or fewer.";
    if (item.inventoryItemId !== null && item.inventoryItemId !== undefined && typeof item.inventoryItemId !== "string") return "Choose a valid inventory item.";
  }

  return "";
};

export const initializeServiceRecords = (appData, activityCenter, refreshApplicationViews) => {
  const queueElement = document.querySelector("[data-service-queue]");
  const summaryElement = document.querySelector("[data-service-summary]");
  const filterElement = document.getElementById("service-status-filter");
  const form = document.getElementById("service-report-form");
  const jobIdInput = document.getElementById("service-job-id");
  const selectedJobElement = document.querySelector("[data-service-selected-job]");
  const emptyState = document.querySelector("[data-service-empty]");
  const workPerformedInput = document.getElementById("service-work-performed");
  const customerSummaryInput = document.getElementById("service-customer-summary");
  const labourInput = document.getElementById("service-labour-minutes");
  const materialsList = document.getElementById("service-material-list");
  const addMaterialButton = document.getElementById("add-service-material");
  const confirmationInput = document.getElementById("service-completion-confirmed");
  const feedback = document.getElementById("service-form-feedback");
  const materialCostSummary = document.getElementById("service-material-cost");
  const clearSelectionButton = document.getElementById("clear-service-selection");
  let selectedJobId = "";

  const showFeedback = (message, isError = false, isSuccess = false) => {
    feedback.textContent = message;
    feedback.hidden = !message;
    feedback.classList.toggle("is-error", isError);
    feedback.classList.toggle("is-success", isSuccess);
  };

  const getVisibleJobs = () => {
    const jobs = appData.jobs.filter(isServiceCandidate);
    const filteredJobs = jobs.filter((job) => {
      if (filterElement.value === "in-progress") return job.status === "in-progress";
      if (filterElement.value === "completed") return job.status === "completed";
      return true;
    });

    return filteredJobs.sort((first, second) => {
      if (first.status !== second.status) return first.status === "in-progress" ? -1 : 1;
      return new Date(second.completedAt || second.scheduledAt || second.createdAt || 0)
        - new Date(first.completedAt || first.scheduledAt || first.createdAt || 0);
    });
  };

  const renderSummary = () => {
    const metrics = getServiceReportMetrics(appData);
    const cards = [
      { label: "Completed jobs", value: metrics.completedJobs, detail: "Jobs marked completed" },
      { label: "Service reports", value: metrics.reportsSaved, detail: "Reports saved on jobs" },
      { label: "Reports needed", value: metrics.reportsNeeded, detail: "Completed jobs without a report" },
      { label: "Work in progress", value: metrics.workInProgress, detail: "Jobs still being serviced" }
    ];

    summaryElement.replaceChildren();
    cards.forEach((card) => {
      const item = createElement("article", "service-metric-card");
      item.append(
        createElement("span", "service-metric-label", card.label),
        createElement("strong", "service-metric-value", String(card.value)),
        createElement("small", "service-metric-detail", card.detail)
      );
      summaryElement.append(item);
    });
  };

  const renderQueue = () => {
    const jobs = getVisibleJobs();
    queueElement.replaceChildren();

    if (!jobs.length) {
      queueElement.append(createElement("p", "service-queue-empty", "No jobs match this view. Jobs move here when they are in progress or completed."));
      return;
    }

    jobs.forEach((job) => {
      const customer = getCustomer(appData, job.customerId);
      const technician = getTechnician(appData, job.technicianId);
      const card = createElement("article", `service-queue-card${selectedJobId === job.id ? " is-selected" : ""}`);
      const copy = createElement("div", "service-queue-copy");
      const topLine = createElement("div", "service-queue-topline");
      const badge = createElement("span", `service-state-pill ${job.status === "completed" ? "is-completed" : "is-active"}`, job.status === "completed" ? "Completed" : "In progress");
      topLine.append(createElement("span", "service-job-id", job.id), badge);
      copy.append(
        topLine,
        createElement("h3", "", job.title),
        createElement("p", "", customer?.name || "Customer unavailable"),
        createElement("small", "", `${technician?.name || "Unassigned"} · ${formatJobDate(job)}`)
      );

      const action = createElement("button", "button button-secondary service-open-button", job.serviceReport ? "Review report" : job.status === "completed" ? "Add report" : "Complete service");
      action.type = "button";
      action.dataset.serviceJobId = job.id;
      card.append(copy, action);
      queueElement.append(card);
    });
  };

  function clearSelection() {
    selectedJobId = "";
    jobIdInput.value = "";
    form.reset();
    materialsList.replaceChildren();
    addMaterialRow();
    updateMaterialCostSummary();
    selectedJobElement.replaceChildren();
    form.hidden = true;
    emptyState.hidden = false;
    showFeedback("");
    renderQueue();
  }

  const render = () => {
    renderSummary();
    renderQueue();

    if (selectedJobId && !appData.jobs.some((job) => job.id === selectedJobId && isServiceCandidate(job))) {
      clearSelection();
    }
  };

  const addMaterialRow = (material = {}) => {
    const row = createElement("div", "service-material-row");
    const itemLabel = createElement("label", "service-material-catalogue");
    itemLabel.append(createElement("span", "", "Inventory catalogue"));
    const itemSelect = createElement("select");
    itemSelect.dataset.materialItem = "true";
    itemSelect.append(createElement("option", "", "Untracked material"));
    appData.inventoryItems.slice().sort((first, second) => first.name.localeCompare(second.name)).forEach((item) => {
      const option = createElement("option", "", `${item.name} · ${item.sku} · ${item.onHand} ${item.unit} available`);
      option.value = item.id;
      itemSelect.append(option);
    });
    itemSelect.value = material.inventoryItemId || "";
    itemLabel.append(itemSelect);

    const nameLabel = createElement("label", "service-material-name");
    nameLabel.append(createElement("span", "", "Material description"));
    const nameInput = createElement("input");
    nameInput.type = "text";
    nameInput.maxLength = 80;
    nameInput.placeholder = "e.g. Copper pipe";
    nameInput.value = material.name || "";
    nameInput.readOnly = Boolean(material.inventoryItemId);
    nameInput.dataset.materialName = "true";
    nameLabel.append(nameInput);

    const quantityLabel = createElement("label", "service-material-quantity");
    quantityLabel.append(createElement("span", "", "Qty"));
    const quantityInput = createElement("input");
    quantityInput.type = "number";
    quantityInput.min = "1";
    quantityInput.max = "99999";
    quantityInput.step = "1";
    quantityInput.value = String(material.quantity || 1);
    quantityInput.dataset.materialQuantity = "true";
    quantityLabel.append(quantityInput);

    const unitLabel = createElement("label", "service-material-unit");
    unitLabel.append(createElement("span", "", "Unit"));
    const unitInput = createElement("input");
    unitInput.type = "text";
    unitInput.maxLength = 20;
    unitInput.placeholder = "pcs";
    unitInput.value = material.unit || "";
    unitInput.readOnly = Boolean(material.inventoryItemId);
    unitInput.dataset.materialUnit = "true";
    unitLabel.append(unitInput);

    const notesLabel = createElement("label", "service-material-notes");
    notesLabel.append(createElement("span", "", "Notes (optional)"));
    const notesInput = createElement("input");
    notesInput.type = "text";
    notesInput.maxLength = 120;
    notesInput.placeholder = "Part detail or condition";
    notesInput.value = material.notes || "";
    notesInput.dataset.materialNotes = "true";
    notesLabel.append(notesInput);

    const removeButton = createElement("button", "service-remove-material", "Remove");
    removeButton.type = "button";
    removeButton.dataset.removeMaterial = "true";
    removeButton.title = "Remove material line";
    row.append(itemLabel, nameLabel, quantityLabel, unitLabel, notesLabel, removeButton);
    materialsList.append(row);
  };

  const readMaterials = () => Array.from(materialsList.querySelectorAll(".service-material-row"))
    .map((row) => ({
      inventoryItemId: row.querySelector("[data-material-item]").value || null,
      name: row.querySelector("[data-material-name]").value.trim(),
      quantity: Number(row.querySelector("[data-material-quantity]").value),
      unit: row.querySelector("[data-material-unit]").value.trim(),
      notes: row.querySelector("[data-material-notes]").value.trim()
    }))
    .filter((item) => item.inventoryItemId || item.name || item.unit || item.notes || (item.quantity !== 1 && Number.isFinite(item.quantity)))
    .map((material) => {
      const inventoryItem = appData.inventoryItems.find((item) => item.id === material.inventoryItemId);
      return inventoryItem ? { ...material, name: inventoryItem.name, unit: inventoryItem.unit, unitCost: inventoryItem.unitCost, lineCost: inventoryItem.unitCost * material.quantity } : { ...material, inventoryItemId: null, unitCost: 0, lineCost: 0 };
    });

  const updateMaterialCostSummary = () => {
    const total = readMaterials().reduce((sum, material) => {
      const item = appData.inventoryItems.find((record) => record.id === material.inventoryItemId);
      return sum + (item ? item.unitCost * material.quantity : 0);
    }, 0);
    materialCostSummary.textContent = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(total);
  };

  const readReportForm = () => ({
    workPerformed: workPerformedInput.value.trim(),
    customerSummary: customerSummaryInput.value.trim(),
    labourMinutes: Number(labourInput.value),
    materials: readMaterials()
  });

  const populateSelectedJob = (job) => {
    selectedJobId = job.id;
    jobIdInput.value = job.id;
    const customer = getCustomer(appData, job.customerId);
    const technician = getTechnician(appData, job.technicianId);
    selectedJobElement.replaceChildren();
    const heading = createElement("div", "service-selected-heading");
    heading.append(
      createElement("span", "eyebrow", `SERVICE RECORD · ${job.id}`),
      createElement("span", `service-state-pill ${job.status === "completed" ? "is-completed" : "is-active"}`, job.status === "completed" ? "Completed" : "In progress")
    );
    selectedJobElement.append(
      heading,
      createElement("h3", "", job.title),
      createElement("p", "", `${customer?.name || "Customer unavailable"} · ${technician?.name || "Unassigned"}`)
    );

    const report = job.serviceReport || {};
    workPerformedInput.value = report.workPerformed || "";
    customerSummaryInput.value = report.customerSummary || "";
    labourInput.value = report.labourMinutes ? String(report.labourMinutes) : "";
    confirmationInput.checked = false;
    materialsList.replaceChildren();
    const savedMaterials = Array.isArray(report.materials)
      ? report.materials.filter((item) => item && typeof item === "object").map((item) => ({
        inventoryItemId: typeof item.inventoryItemId === "string" ? item.inventoryItemId : null,
        name: typeof item.name === "string" ? item.name : "",
        quantity: Number.isInteger(item.quantity) && item.quantity > 0 ? item.quantity : 1,
        unit: typeof item.unit === "string" ? item.unit : "",
        notes: typeof item.notes === "string" ? item.notes : ""
      })).filter((item) => item.name || item.unit || item.notes)
      : [];
    if (savedMaterials.length) {
      savedMaterials.forEach((item) => addMaterialRow(item));
    } else {
      addMaterialRow();
    }

    emptyState.hidden = true;
    form.hidden = false;
    showFeedback(report.updatedAt ? "Saved report loaded. Review the details below and save again to update it." : "Complete the details below to save a service report.");
    updateMaterialCostSummary();
    renderQueue();
  };

  const handleQueueClick = (event) => {
    const action = event.target.closest("button[data-service-job-id]");
    if (!action) return;
    const job = appData.jobs.find((record) => record.id === action.dataset.serviceJobId);
    if (job) populateSelectedJob(job);
  };

  const handleMaterialListChange = (event) => {
    const itemSelect = event.target.closest("[data-material-item]");
    if (!itemSelect) return;
    const row = itemSelect.closest(".service-material-row");
    const selectedItem = appData.inventoryItems.find((item) => item.id === itemSelect.value);
    const nameInput = row.querySelector("[data-material-name]");
    const unitInput = row.querySelector("[data-material-unit]");
    if (selectedItem) {
      nameInput.value = selectedItem.name;
      unitInput.value = selectedItem.unit;
      nameInput.readOnly = true;
      unitInput.readOnly = true;
    } else {
      nameInput.readOnly = false;
      unitInput.readOnly = false;
    }
    updateMaterialCostSummary();
  };

  const handleMaterialListClick = (event) => {
    const removeButton = event.target.closest("button[data-remove-material]");
    if (!removeButton) return;
    removeButton.closest(".service-material-row").remove();
    if (!materialsList.querySelector(".service-material-row")) addMaterialRow();
    updateMaterialCostSummary();
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const job = appData.jobs.find((record) => record.id === jobIdInput.value);
    if (!job || !isServiceCandidate(job)) {
      showFeedback("Choose a job that is currently in progress or completed.", true);
      return;
    }
    if (!confirmationInput.checked) {
      showFeedback("Confirm that the service work is complete before saving this report.", true);
      confirmationInput.focus();
      return;
    }

    const reportDetails = readReportForm();
    if (reportDetails.materials.length > 30) {
      showFeedback("A report can contain up to 30 material lines.", true);
      return;
    }
    const validationMessage = validateServiceReport(reportDetails);
    if (validationMessage) {
      showFeedback(validationMessage, true);
      return;
    }

    const now = new Date().toISOString();
    const isFirstReport = !job.serviceReport;
    const previousReport = job.serviceReport || null;
    const inventoryAlreadyProcessed = Boolean(previousReport?.inventoryProcessedAt);
    if (inventoryAlreadyProcessed) {
      const previousTracked = (previousReport.materials || []).filter((item) => item.inventoryItemId).map((item) => `${item.inventoryItemId}:${item.quantity}`).sort().join("|");
      const currentTracked = reportDetails.materials.filter((item) => item.inventoryItemId).map((item) => `${item.inventoryItemId}:${item.quantity}`).sort().join("|");
      if (previousTracked !== currentTracked) {
        showFeedback("Stock has already been deducted for this report. Material selections cannot be changed here, preventing duplicate or unbalanced stock movements.", true);
        return;
      }
      reportDetails.materials = cloneRecord(previousReport.materials || []);
    }
    const reportId = previousReport?.id || `service-report-${job.id}`;
    const stockPlan = inventoryAlreadyProcessed ? { movements: [] } : prepareServiceStockDeduction(appData, reportDetails.materials, job.id, reportId, now);
    if (stockPlan.error) {
      showFeedback(stockPlan.error, true);
      return;
    }
    const previousValues = {
      status: job.status,
      durationMinutes: job.durationMinutes,
      completedAt: job.completedAt,
      serviceReport: cloneRecord(job.serviceReport)
    };
    const serviceReport = {
      id: reportId,
      version: 2,
      createdAt: job.serviceReport?.createdAt || now,
      updatedAt: now,
      completedAt: job.completedAt || now,
      technicianIdAtCompletion: job.technicianId || null,
      ...reportDetails,
      inventoryProcessedAt: inventoryAlreadyProcessed ? previousReport.inventoryProcessedAt : now,
      inventoryMovementIds: inventoryAlreadyProcessed ? (previousReport.inventoryMovementIds || []) : stockPlan.movements.map((movement) => movement.id),
      materialCost: reportDetails.materials.reduce((total, material) => total + material.lineCost, 0)
    };

    const previousInventoryItems = appData.inventoryItems.map((item) => ({ ...item }));
    const previousInventoryMovements = appData.inventoryMovements.map((movement) => ({ ...movement }));
    if (!updateJob(appData, job.id, { status: "completed", serviceReport })) {
      showFeedback("The job could not be updated. Please select it again.", true);
      return;
    }
    applyServiceStockDeduction(appData, stockPlan.movements, now);
    if (!saveAppData(appData)) {
      appData.inventoryItems = previousInventoryItems;
      appData.inventoryMovements = previousInventoryMovements;
      job.status = previousValues.status;
      if (previousValues.durationMinutes !== undefined) job.durationMinutes = previousValues.durationMinutes;
      else delete job.durationMinutes;
      if (previousValues.completedAt) job.completedAt = previousValues.completedAt;
      else delete job.completedAt;
      if (previousValues.serviceReport) job.serviceReport = previousValues.serviceReport;
      else delete job.serviceReport;
      showFeedback("The report could not be saved to this browser. Check available storage and try again.", true);
      return;
    }

    activityCenter?.record({
      title: isFirstReport ? "Service completion recorded" : "Service report updated",
      description: `${job.id} · ${job.title}${job.technicianId ? ` · ${getTechnician(appData, job.technicianId)?.name || "Technician"}` : ""}`,
      kind: "job",
      notify: isFirstReport
    });

    if (stockPlan.movements.length) {
      activityCenter?.record({
        title: "Service materials deducted",
        description: `${stockPlan.movements.length} inventory movement(s) recorded for ${job.id}.`,
        kind: "inventory",
        notify: true
      });
    }
    refreshApplicationViews();
    populateSelectedJob(job);
    const deductionMessage = stockPlan.movements.length ? ` ${stockPlan.movements.length} stock deduction(s) recorded.` : "";
    showFeedback((isFirstReport ? "Service report saved and job marked completed." : "Service report updated successfully.") + deductionMessage, false, true);
  };

  queueElement.addEventListener("click", handleQueueClick);
  materialsList.addEventListener("click", handleMaterialListClick);
  materialsList.addEventListener("input", updateMaterialCostSummary);
  materialsList.addEventListener("change", handleMaterialListChange);
  materialsList.addEventListener("change", updateMaterialCostSummary);
  addMaterialButton.addEventListener("click", () => { addMaterialRow(); updateMaterialCostSummary(); });
  filterElement.addEventListener("change", renderQueue);
  clearSelectionButton.addEventListener("click", clearSelection);
  form.addEventListener("submit", handleSubmit);

  addMaterialRow();
  render();
  return { render, clearSelection };
};
