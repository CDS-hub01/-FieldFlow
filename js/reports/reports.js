import { getLocalDateKey, getTodayKey } from "../utils/formatters.js";
import { calculateOperationalAnalytics } from "../analytics/analytics.js";
import { calculateBusinessIntelligence, calculateTechnicianDurations } from "../analytics/business-intelligence.js";

// These illustrative rates make the demo's service-value estimate explicit and replaceable.
const CATEGORY_RATES = {
  HVAC: 45000,
  Plumbing: 28000,
  Electrical: 35000,
  Maintenance: 22000
};

const STATUS_LABELS = {
  new: "Pending",
  scheduled: "Scheduled",
  "in-progress": "In progress",
  completed: "Completed",
  cancelled: "Cancelled"
};

const formatCurrency = (amount) => new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 0
}).format(amount);

const createElement = (tagName, className, text) => {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

const getJobDate = (job) => job.completedAt || job.createdAt || job.scheduledAt;

export const getReportJobs = (jobs, startDate, endDate) => jobs.filter((job) => {
  const dateValue = getJobDate(job);
  if (!dateValue) return false;
  const dateKey = getLocalDateKey(dateValue);
  return dateKey >= startDate && dateKey <= endDate;
});

export const calculateInvoiceReportSummary = (appData, startDate, endDate) => {
  const invoices = (appData.invoices || []).filter((invoice) => invoice.issueDate >= startDate && invoice.issueDate <= endDate);
  const invoiceIds = new Set(invoices.map((invoice) => invoice.id));
  const collected = (appData.payments || [])
    .filter((payment) => payment.paidAt >= startDate && payment.paidAt <= endDate)
    .reduce((sum, payment) => sum + payment.amount, 0);
  const outstanding = invoices.reduce((sum, invoice) => {
    const paid = (appData.payments || [])
      .filter((payment) => payment.invoiceId === invoice.id)
      .reduce((total, payment) => total + payment.amount, 0);
    return sum + Math.max(0, invoice.total - paid);
  }, 0);

  return { collected, outstanding, invoicesIssued: invoiceIds.size };
};

export const calculateReportSummary = (jobs) => {
  const total = jobs.length;
  const completed = jobs.filter((job) => job.status === "completed").length;
  const active = jobs.filter((job) => ["new", "scheduled", "in-progress"].includes(job.status)).length;
  const cancelled = jobs.filter((job) => job.status === "cancelled").length;
  const estimatedValue = jobs
    .filter((job) => job.status !== "cancelled")
    .reduce((sum, job) => sum + (CATEGORY_RATES[job.category] || 25000), 0);

  return {
    total,
    completed,
    active,
    cancelled,
    completionRate: total ? Math.round((completed / total) * 100) : 0,
    estimatedValue
  };
};

const renderMetric = (container, label, value, detail) => {
  const card = createElement("article", "report-metric-card");
  card.append(
    createElement("span", "report-metric-label", label),
    createElement("strong", "report-metric-value", value),
    createElement("small", "report-metric-detail", detail)
  );
  container.append(card);
};

const renderBreakdown = (container, jobs, key, labels) => {
  const counts = jobs.reduce((result, job) => {
    const value = job[key] || "uncategorized";
    result[value] = (result[value] || 0) + 1;
    return result;
  }, {});
  const entries = Object.entries(counts).sort((first, second) => second[1] - first[1]);
  container.replaceChildren();

  if (!entries.length) {
    container.append(createElement("p", "report-empty", "No records in this period."));
    return;
  }

  entries.forEach(([value, count]) => {
    const row = createElement("div", "breakdown-row");
    const label = createElement("span", "breakdown-label", labels[value] || value);
    const track = createElement("span", "breakdown-track");
    const fill = createElement("span", "breakdown-fill");
    fill.style.width = `${Math.round((count / jobs.length) * 100)}%`;
    track.append(fill);
    row.append(label, track, createElement("strong", "breakdown-count", String(count)));
    container.append(row);
  });
};

const renderTechnicianReport = (container, appData, jobs) => {
  container.replaceChildren();
  if (!appData.technicians.length) {
    const row = createElement("tr");
    const cell = createElement("td", "empty-table-state", "No technicians are available for this report.");
    cell.colSpan = 5;
    row.append(cell);
    container.append(row);
    return;
  }

  appData.technicians.forEach((technician) => {
    const assigned = jobs.filter((job) => job.technicianId === technician.id);
    const completed = assigned.filter((job) => job.status === "completed").length;
    const rate = assigned.length ? Math.round((completed / assigned.length) * 100) : 0;
    const row = createElement("tr");
    row.append(
      createElement("td", "", technician.name),
      createElement("td", "", String(assigned.length)),
      createElement("td", "", String(completed)),
      createElement("td", "", `${rate}%`)
    );
    container.append(row);
  });
};

const escapeCsvCell = (value) => {
  const safeValue = String(value ?? "").replace(/[\r\n]+/g, " ");
  const protectedValue = /^[=+\-@\t]/.test(safeValue) ? `'${safeValue}` : safeValue;
  return `"${protectedValue.replace(/"/g, '""')}"`;
};

const buildCsv = (appData, jobs) => {
  const headers = ["Job ID", "Title", "Category", "Customer", "Technician", "Status", "Priority", "Report date", "Estimated service value (NGN)"];
  const rows = jobs.map((job) => {
    const customer = appData.customers.find((person) => person.id === job.customerId);
    const technician = appData.technicians.find((person) => person.id === job.technicianId);
    const value = job.status === "cancelled" ? 0 : CATEGORY_RATES[job.category] || 25000;
    return [job.id, job.title, job.category, customer?.name || "Unassigned customer", technician?.name || "Unassigned", STATUS_LABELS[job.status] || job.status, job.priority, getJobDate(job) ? getLocalDateKey(getJobDate(job)) : "", value];
  });
  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\r\n");
};

export const initializeReports = (appData) => {
  const startInput = document.getElementById("report-start-date");
  const endInput = document.getElementById("report-end-date");
  const metrics = document.querySelector('[data-report="metrics"]');
  const statusBreakdown = document.querySelector('[data-report="status-breakdown"]');
  const categoryBreakdown = document.querySelector('[data-report="category-breakdown"]');
  const technicianTable = document.querySelector('[data-report="technician-table"]');
  const exportButton = document.getElementById("export-report-button");
  const resetButton = document.getElementById("reset-report-dates");
  const feedback = document.getElementById("report-feedback");
  const workloadInsights = document.querySelector('[data-report="workload-insights"]');
  const customerInsights = document.querySelector('[data-report="customer-insights"]');
  const financialInsights = document.querySelector('[data-report="financial-insights"]');
  const technicianRanking = document.querySelector('[data-report="technician-ranking"]');
  const biMetrics = document.querySelector('[data-report="bi-metrics"]');
  const biTrend = document.querySelector('[data-report="bi-trend"]');
  const biInventory = document.querySelector('[data-report="bi-inventory"]');
  const biEfficiency = document.querySelector('[data-report="bi-efficiency"]');
  const biPeriod = document.querySelector('[data-report="bi-period"]');
  const printButton = document.getElementById("print-report-button");

  const renderInsightRows = (container, rows) => {
    container.replaceChildren();
    rows.forEach(([label, value, detail]) => {
      const row = createElement("div", "analytics-insight-row");
      const copy = createElement("div", "analytics-insight-copy");
      copy.append(createElement("strong", "", label), createElement("small", "", detail));
      row.append(copy, createElement("strong", "analytics-insight-value", value));
      container.append(row);
    });
  };

  const renderTechnicianRanking = (entries) => {
    technicianRanking.replaceChildren();
    if (!entries.length) {
      technicianRanking.append(createElement("p", "report-empty", "No technician records are available."));
      return;
    }

    entries.forEach((technician, index) => {
      const row = createElement("div", "analytics-ranking-row");
      const identity = createElement("div", "analytics-ranking-identity");
      identity.append(createElement("span", "analytics-ranking-position", String(index + 1).padStart(2, "0")));
      const name = createElement("div", "analytics-ranking-name");
      name.append(createElement("strong", "", technician.name), createElement("small", "", `${technician.completedJobs} completed · ${technician.activeAssignments} active`));
      identity.append(name);
      const score = createElement("div", "analytics-ranking-score");
      const track = createElement("span", "analytics-ranking-track");
      const fill = createElement("span", "analytics-ranking-fill");
      fill.style.width = `${technician.completionRate}%`;
      track.append(fill);
      score.append(track, createElement("strong", "", `${technician.completionRate}%`));
      row.append(identity, score);
      technicianRanking.append(row);
    });
  };

  const renderBusinessIntelligence = () => {
    const intelligence = calculateBusinessIntelligence(appData, startInput.value, endInput.value);
    biPeriod.textContent = `${startInput.value} to ${endInput.value}`;
    biMetrics.replaceChildren();
    [
      ["Cash collected", formatCurrency(intelligence.collected), "Recorded payments in period"],
      ["Procurement received", formatCurrency(intelligence.procurementSpend), "Purchase-order receipts in period"],
      ["Current stock value", formatCurrency(intelligence.stockValue), "On-hand units × current weighted-average cost"],
      ["Open order commitments", formatCurrency(intelligence.openOrderValue), `${intelligence.openPurchaseOrders} orders not fully received`]
    ].forEach(([label, value, detail]) => {
      const card = createElement("article", "bi-metric-card");
      card.append(createElement("span", "report-metric-label", label), createElement("strong", "bi-metric-value", value), createElement("small", "report-metric-detail", detail));
      biMetrics.append(card);
    });

    biTrend.replaceChildren();
    const maximum = Math.max(1, ...intelligence.months.flatMap((month) => [month.collected, month.procurementSpend]));
    if (!intelligence.months.length) {
      biTrend.append(createElement("p", "report-empty", "Choose a valid date range to view monthly trends."));
    } else {
      intelligence.months.forEach((month) => {
        const row = createElement("div", "bi-trend-row");
        const label = createElement("strong", "bi-trend-month", month.label);
        const bars = createElement("div", "bi-trend-bars");
        const collected = createElement("span", "bi-trend-bar bi-trend-bar-collected");
        const spend = createElement("span", "bi-trend-bar bi-trend-bar-spend");
        collected.style.width = `${Math.max(month.collected ? 2 : 0, month.collected / maximum * 100)}%`;
        spend.style.width = `${Math.max(month.procurementSpend ? 2 : 0, month.procurementSpend / maximum * 100)}%`;
        collected.title = `Collected: ${formatCurrency(month.collected)}`;
        spend.title = `Procurement: ${formatCurrency(month.procurementSpend)}`;
        bars.append(collected, spend);
        row.append(label, bars);
        biTrend.append(row);
      });
    }

    renderInsightRows(biInventory, [
      ["Active catalogue items", String(intelligence.activeInventoryItems), "Items with stock currently on hand"],
      ["Parts issued", String(intelligence.partsIssued), "Units issued during the selected period"],
      ["Estimated issue cost", formatCurrency(intelligence.issueCost), "Uses current item cost, not historical issue cost"],
      ["Reorder alerts", String(intelligence.lowStockCount), "Items at or below their reorder level"]
    ]);
    renderInsightRows(biEfficiency, [
      ["Average completion time", intelligence.averageCompletionHours === null ? "Not available" : `${intelligence.averageCompletionHours} hrs`, `${intelligence.completedJobsMeasured} completed jobs with usable timestamps`],
      ["Completed jobs measured", String(intelligence.completedJobsMeasured), "Requires both creation and completion timestamps"]
    ]);
  };

  const getFilteredJobs = () => getReportJobs(appData.jobs, startInput.value, endInput.value);

  const render = () => {
    if (!startInput.value || !endInput.value || startInput.value > endInput.value) {
      feedback.textContent = "Choose a valid date range. The start date must not be after the end date.";
      feedback.hidden = false;
      metrics.replaceChildren();
      statusBreakdown.replaceChildren();
      categoryBreakdown.replaceChildren();
      technicianTable.replaceChildren();
      [workloadInsights, customerInsights, financialInsights, technicianRanking, biMetrics, biTrend, biInventory, biEfficiency].forEach((container) => container.replaceChildren());
      return;
    }

    feedback.hidden = true;
    const jobs = getFilteredJobs();
    const summary = calculateReportSummary(jobs);
    const invoiceSummary = calculateInvoiceReportSummary(appData, startInput.value, endInput.value);
    metrics.replaceChildren();
    renderMetric(metrics, "Jobs in period", String(summary.total), `${summary.active} active jobs`);
    renderMetric(metrics, "Completed", String(summary.completed), `${summary.completionRate}% completion rate`);
    renderMetric(metrics, "Cancelled", String(summary.cancelled), "Excluded from value estimate");
    renderMetric(metrics, "Estimated service value", formatCurrency(summary.estimatedValue), "Illustrative rates, not collected revenue");
    renderMetric(metrics, "Payments collected", formatCurrency(invoiceSummary.collected), "Actual demo payment records");
    renderMetric(metrics, "Invoice balance due", formatCurrency(invoiceSummary.outstanding), `${invoiceSummary.invoicesIssued} invoices issued in period`);
    renderBreakdown(statusBreakdown, jobs, "status", STATUS_LABELS);
    renderBreakdown(categoryBreakdown, jobs, "category", {});
    renderTechnicianReport(technicianTable, appData, jobs);

    const analytics = calculateOperationalAnalytics(appData, jobs);
    renderInsightRows(workloadInsights, [
      ["Active backlog", String(analytics.activeBacklog), "All currently active jobs"],
      ["Unassigned in period", String(analytics.unassignedJobs), "Active jobs without a technician"],
      ["Aged jobs", String(analytics.jobsAgedThreeDays), "Active jobs created at least 3 days ago"]
    ]);
    renderInsightRows(customerInsights, [
      ["Repeat customers", String(analytics.repeatCustomers), "Customers with more than one job in this period"],
      ["Customers represented", String(new Set(jobs.map((job) => job.customerId).filter(Boolean)).size), "Unique customers with jobs in this period"]
    ]);
    renderInsightRows(financialInsights, [
      ["Total invoiced", formatCurrency(analytics.totalInvoiced), "All recorded invoices"],
      ["Total collected", formatCurrency(analytics.totalCollected), "All recorded payments"],
      ["Outstanding balance", formatCurrency(analytics.totalOutstanding), "Invoice totals less recorded payments"]
    ]);
    renderTechnicianRanking(analytics.technicianPerformance);
    renderBusinessIntelligence();
  };

  const setLast30Days = () => {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - 29);
    startInput.value = getLocalDateKey(start);
    endInput.value = getTodayKey();
    render();
  };

  printButton.addEventListener("click", () => window.print());
  startInput.addEventListener("change", render);
  endInput.addEventListener("change", render);
  resetButton.addEventListener("click", setLast30Days);
  exportButton.addEventListener("click", () => {
    const jobs = getFilteredJobs();
    if (!startInput.value || !endInput.value || startInput.value > endInput.value) {
      feedback.textContent = "Correct the reporting date range before exporting.";
      feedback.hidden = false;
      return;
    }
    if (!jobs.length) {
      feedback.textContent = "There are no jobs in this date range to export.";
      feedback.hidden = false;
      return;
    }

    const csv = buildCsv(appData, jobs);
    const file = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(file);
    const link = createElement("a");
    link.href = url;
    link.download = `fieldflow-report-${startInput.value}-to-${endInput.value}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    feedback.textContent = `${jobs.length} report records exported.`;
    feedback.hidden = false;
  });

  setLast30Days();
  return { render };
};
