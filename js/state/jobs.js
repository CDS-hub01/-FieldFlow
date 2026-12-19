import { saveAppData } from "./storage.js";
import { formatShortDate, getInitials, getLocalDateKey } from "../utils/formatters.js";

const getStatusLabel = (status) => ({
  new: "Pending",
  scheduled: "Scheduled",
  "in-progress": "In progress",
  completed: "Completed",
  cancelled: "Cancelled"
}[status] || "Unknown");

const getPriorityLabel = (priority) => priority.charAt(0).toUpperCase() + priority.slice(1);

const createElement = (tagName, className, text) => {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

const getNextJobId = (jobs) => {
  const highestNumber = jobs.reduce((highest, job) => {
    const number = Number(job.id.replace("FF-", ""));
    return Number.isFinite(number) ? Math.max(highest, number) : highest;
  }, 1000);

  return `FF-${highestNumber + 1}`;
};

const toLocalDateTimeValue = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 16);
};

const getCustomer = (appData, customerId) => appData.customers.find((customer) => customer.id === customerId);
const getTechnician = (appData, technicianId) => appData.technicians.find((technician) => technician.id === technicianId);


export const findTechnicianConflict = (appData, jobDetails, editingJobId = "") => {
  if (!jobDetails.technicianId || !jobDetails.scheduledAt || ["completed", "cancelled"].includes(jobDetails.status)) return null;

  const proposedStart = new Date(jobDetails.scheduledAt).getTime();
  const proposedDuration = Number(jobDetails.durationMinutes) || 60;
  const proposedEnd = proposedStart + proposedDuration * 60000;
  if (!Number.isFinite(proposedStart)) return null;

  return appData.jobs.find((job) => {
    if (job.id === editingJobId || job.technicianId !== jobDetails.technicianId || !job.scheduledAt) return false;
    if (["completed", "cancelled"].includes(job.status)) return false;

    const existingStart = new Date(job.scheduledAt).getTime();
    const existingDuration = Number(job.durationMinutes) || 60;
    const existingEnd = existingStart + existingDuration * 60000;
    return proposedStart < existingEnd && existingStart < proposedEnd;
  }) || null;
};

export const validateJob = (job, appData) => {
  if (!job.title.trim() || job.title.trim().length > 80) return "Enter a job title between 1 and 80 characters.";
  if (!job.category.trim() || job.category.trim().length > 40) return "Enter a category between 1 and 40 characters.";
  if (!appData.customers.some((customer) => customer.id === job.customerId)) return "Choose a customer from the list.";
  if (job.technicianId && !appData.technicians.some((technician) => technician.id === job.technicianId)) return "Choose a valid technician.";
  if (!["low", "normal", "high", "urgent"].includes(job.priority)) return "Choose a valid priority.";
  if (!["new", "scheduled", "in-progress", "completed", "cancelled"].includes(job.status)) return "Choose a valid job status.";
  if (job.scheduledAt && Number.isNaN(new Date(job.scheduledAt).getTime())) return "Enter a valid schedule date and time.";
  if (job.durationMinutes !== undefined && (!Number.isInteger(Number(job.durationMinutes)) || Number(job.durationMinutes) < 15 || Number(job.durationMinutes) > 480)) return "Choose a duration between 15 minutes and 8 hours.";
  return "";
};

export const createJob = (appData, jobDetails) => {
  const job = {
    id: getNextJobId(appData.jobs),
    ...jobDetails,
    durationMinutes: Number(jobDetails.durationMinutes) || 60,
    createdAt: new Date().toISOString()
  };

  if (job.status === "completed") job.completedAt = new Date().toISOString();
  appData.jobs.unshift(job);
  return job;
};

export const updateJob = (appData, jobId, jobDetails) => {
  const job = appData.jobs.find((record) => record.id === jobId);
  if (!job) return false;

  Object.assign(job, jobDetails, { durationMinutes: Number(jobDetails.durationMinutes) || 60 });
  if (job.status === "completed" && !job.completedAt) job.completedAt = new Date().toISOString();
  if (job.status !== "completed") delete job.completedAt;
  return true;
};

export const deleteJob = (appData, jobId) => {
  const jobIndex = appData.jobs.findIndex((job) => job.id === jobId);
  if (jobIndex === -1) return false;
  appData.jobs.splice(jobIndex, 1);
  return true;
};

export const filterJobs = (jobs, searchTerm, status, appData) => {
  const normalizedSearch = searchTerm.trim().toLowerCase();

  return jobs.filter((job) => {
    const customer = getCustomer(appData, job.customerId);
    const technician = getTechnician(appData, job.technicianId);
    const searchableText = [job.id, job.title, job.category, customer?.name, technician?.name]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    const matchesSearch = !normalizedSearch || searchableText.includes(normalizedSearch);
    const matchesStatus = status === "all" || job.status === status;
    return matchesSearch && matchesStatus;
  });
};

export const initializeJobManager = (appData, refreshDashboard, activityCenter) => {
  // Keep selectors in the same order as their corresponding controls appear in index.html.
  const addJobButton = document.getElementById("add-job-button");
  const searchInput = document.getElementById("job-search");
  const statusFilter = document.getElementById("job-status-filter");
  const priorityFilter = document.getElementById("job-priority-filter");
  const categoryFilter = document.getElementById("job-category-filter");
  const dateFromFilter = document.getElementById("job-date-from");
  const dateToFilter = document.getElementById("job-date-to");
  const sortSelect = document.getElementById("job-sort");
  const pageSizeSelect = document.getElementById("job-page-size");
  const clearFiltersButton = document.getElementById("clear-job-filters");
  const exportJobsButton = document.getElementById("export-jobs-button");
  const pagination = document.querySelector("[data-jobs-pagination]");
  const jobFeedback = document.getElementById("job-feedback");
  const jobsTable = document.querySelector('[data-dashboard="jobs-table"]');
  const jobDialog = document.getElementById("job-dialog");
  const jobForm = document.getElementById("job-form");
  const jobDialogTitle = document.getElementById("job-dialog-title");
  const closeDialogButton = document.getElementById("close-job-dialog");
  const jobIdInput = document.getElementById("job-id");
  const titleInput = document.getElementById("job-title-input");
  const categoryInput = document.getElementById("job-category-input");
  const customerInput = document.getElementById("job-customer-input");
  const technicianInput = document.getElementById("job-technician-input");
  const scheduleInput = document.getElementById("job-schedule-input");
  const priorityInput = document.getElementById("job-priority-input");
  const statusInput = document.getElementById("job-status-input");
  const durationInput = document.getElementById("job-duration-input");
  const formFeedback = document.getElementById("job-form-feedback");
  const cancelFormButton = document.getElementById("cancel-job-form");
  const saveJobButton = document.getElementById("save-job-button");

  let currentPage = 1;
  const priorityOrder = { urgent: 4, high: 3, normal: 2, low: 1 };

  const populateCategoryFilter = () => {
    const selectedCategory = categoryFilter.value;
    const categories = [...new Set(appData.jobs.map((job) => job.category).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    categoryFilter.replaceChildren(createElement("option", "", "All categories"));
    categoryFilter.options[0].value = "all";
    categories.forEach((category) => {
      const option = createElement("option", "", category);
      option.value = category;
      categoryFilter.append(option);
    });
    categoryFilter.value = categories.includes(selectedCategory) ? selectedCategory : "all";
  };

  const showFeedback = (element, message, isError = false) => {
    element.textContent = message;
    element.hidden = !message;
    element.classList.toggle("is-error", isError);
    element.classList.toggle("is-success", Boolean(message) && !isError);
  };

  const populateRelatedRecords = () => {
    customerInput.replaceChildren(createElement("option", "", "Choose a customer"));
    customerInput.options[0].value = "";
    customerInput.options[0].disabled = true;

    appData.customers.forEach((customer) => {
      customerInput.append(createElement("option", "", customer.name));
      customerInput.lastElementChild.value = customer.id;
    });

    technicianInput.replaceChildren(createElement("option", "", "Unassigned"));
    technicianInput.options[0].value = "";
    appData.technicians.forEach((technician) => {
      technicianInput.append(createElement("option", "", `${technician.name} · ${technician.specialty}`));
      technicianInput.lastElementChild.value = technician.id;
    });
  };

  const getFilteredJobs = () => {
    const filtered = filterJobs(appData.jobs, searchInput.value, statusFilter.value, appData).filter((job) => {
      const createdDate = job.createdAt && !Number.isNaN(new Date(job.createdAt).getTime()) ? getLocalDateKey(job.createdAt) : "";
      const matchesPriority = priorityFilter.value === "all" || job.priority === priorityFilter.value;
      const matchesCategory = categoryFilter.value === "all" || job.category === categoryFilter.value;
      const matchesStart = !dateFromFilter.value || (createdDate && createdDate >= dateFromFilter.value);
      const matchesEnd = !dateToFilter.value || (createdDate && createdDate <= dateToFilter.value);
      return matchesPriority && matchesCategory && matchesStart && matchesEnd;
    });

    const sorters = {
      newest: (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0),
      oldest: (a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0),
      priority: (a, b) => priorityOrder[b.priority] - priorityOrder[a.priority],
      title: (a, b) => a.title.localeCompare(b.title),
      schedule: (a, b) => new Date(a.scheduledAt || "9999-12-31") - new Date(b.scheduledAt || "9999-12-31")
    };
    return filtered.sort(sorters[sortSelect.value] || sorters.newest);
  };

  const renderPagination = (totalItems, totalPages, startIndex, endIndex) => {
    pagination.replaceChildren();
    const summary = createElement("span", "pagination-summary", totalItems ? `Showing ${startIndex + 1}-${endIndex} of ${totalItems}` : "No matching records");
    const controls = createElement("div", "pagination-controls");
    const previous = createElement("button", "button button-secondary pagination-button", "Previous");
    previous.type = "button";
    previous.disabled = currentPage <= 1;
    previous.addEventListener("click", () => { currentPage -= 1; renderJobTable(); });
    const pageLabel = createElement("span", "pagination-page", `Page ${totalItems ? currentPage : 0} of ${totalPages}`);
    const next = createElement("button", "button button-secondary pagination-button", "Next");
    next.type = "button";
    next.disabled = currentPage >= totalPages;
    next.addEventListener("click", () => { currentPage += 1; renderJobTable(); });
    controls.append(previous, pageLabel, next);
    pagination.append(summary, controls);
  };

  const renderJobTable = () => {
    const visibleJobs = getFilteredJobs();
    const pageSize = Number(pageSizeSelect.value) || 10;
    const totalPages = Math.max(1, Math.ceil(visibleJobs.length / pageSize));
    currentPage = Math.min(currentPage, totalPages);
    const startIndex = (currentPage - 1) * pageSize;
    const pageJobs = visibleJobs.slice(startIndex, startIndex + pageSize);

    jobsTable.replaceChildren();
    document.querySelector(".table-count").textContent = `Showing ${pageJobs.length} of ${visibleJobs.length} matching jobs`;

    if (!pageJobs.length) {
      const row = createElement("tr");
      const cell = createElement("td", "empty-table-state", appData.jobs.length ? "No jobs match these filters. Try clearing one or more filters." : "No jobs yet. Add your first service job.");
      cell.colSpan = 7;
      row.append(cell);
      jobsTable.append(row);
      renderPagination(0, 1, 0, 0);
      return;
    }

    pageJobs.forEach((job) => {
      const customer = getCustomer(appData, job.customerId);
      const technician = getTechnician(appData, job.technicianId);
      const row = createElement("tr");
      const jobCell = createElement("td");
      jobCell.append(createElement("strong", "job-title", job.title), createElement("small", "job-id", `${job.id} · ${job.category}`));
      const customerCell = createElement("td", "", customer?.name || "Customer unavailable");
      const technicianCell = createElement("td");
      const technicianLabel = createElement("span", "table-person");

      if (technician) {
        technicianLabel.append(createElement("i", "person-avatar avatar-green", getInitials(technician.name)), document.createTextNode(technician.name.split(" ").slice(0, 2).map((part) => `${part.charAt(0)}.`).join(" ")));
      } else technicianLabel.textContent = "Unassigned";

      technicianCell.append(technicianLabel);
      const scheduleCell = createElement("td", "", job.scheduledAt ? formatShortDate(job.scheduledAt) : "Not scheduled");
      const priorityCell = createElement("td");
      priorityCell.append(createElement("span", `priority priority-${job.priority}`, getPriorityLabel(job.priority)));
      const statusCell = createElement("td");
      statusCell.append(createElement("span", `status-pill status-${job.status === "new" ? "pending" : job.status}`, getStatusLabel(job.status)));
      const actionsCell = createElement("td");
      const actions = createElement("div", "job-row-actions");
      const editButton = createElement("button", "table-action", "Edit");
      editButton.type = "button";
      editButton.dataset.jobAction = "edit";
      editButton.dataset.jobId = job.id;
      const deleteButton = createElement("button", "table-action table-action-danger", "Delete");
      deleteButton.type = "button";
      deleteButton.dataset.jobAction = "delete";
      deleteButton.dataset.jobId = job.id;
      actions.append(editButton, deleteButton);
      actionsCell.append(actions);
      row.append(jobCell, customerCell, technicianCell, scheduleCell, priorityCell, statusCell, actionsCell);
      jobsTable.append(row);
    });
    renderPagination(visibleJobs.length, totalPages, startIndex, Math.min(startIndex + pageSize, visibleJobs.length));
  };

  const exportFilteredJobs = () => {
    const jobs = getFilteredJobs();
    const headers = ["Job ID", "Title", "Category", "Customer", "Technician", "Status", "Priority", "Created", "Scheduled"];
    const safeCell = (value) => {
      const normalized = String(value ?? "").replace(/[\r\n]+/g, " ");
      const protectedValue = /^[=+\-@\t]/.test(normalized) ? `'${normalized}` : normalized;
      return `"${protectedValue.replace(/"/g, '""')}"`;
    };
    const rows = jobs.map((job) => [job.id, job.title, job.category, getCustomer(appData, job.customerId)?.name || "", getTechnician(appData, job.technicianId)?.name || "Unassigned", getStatusLabel(job.status), job.priority, job.createdAt || "", job.scheduledAt || ""]);
    const csv = [headers, ...rows].map((row) => row.map(safeCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = createElement("a");
    link.href = url;
    link.download = "fieldflow-filtered-jobs.csv";
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showFeedback(jobFeedback, `${jobs.length} filtered job records exported.`);
  };

  const refreshAll = () => {
    refreshDashboard();
    renderJobTable();
  };

  const saveChanges = (previousJobs) => {
    if (saveAppData(appData)) {
      populateCategoryFilter();
      refreshAll();
      showFeedback(jobFeedback, "Job changes saved in this browser.");
      return true;
    }

    appData.jobs.splice(0, appData.jobs.length, ...previousJobs);
    refreshAll();
    showFeedback(jobFeedback, "Changes could not be saved. Check browser storage settings or available space.", true);
    return false;
  };

  const resetJobForm = () => {
    jobForm.reset();
    jobIdInput.value = "";
    jobDialogTitle.textContent = "Create a job";
    saveJobButton.textContent = "Save job";
    showFeedback(formFeedback, "");
    populateRelatedRecords();
  };

  const openCreateDialog = () => {
    resetJobForm();
    jobDialog.showModal();
    titleInput.focus();
  };

  const openEditDialog = (jobId) => {
    const job = appData.jobs.find((record) => record.id === jobId);
    if (!job) return;

    resetJobForm();
    jobDialogTitle.textContent = `Edit ${job.id}`;
    saveJobButton.textContent = "Save changes";
    jobIdInput.value = job.id;
    titleInput.value = job.title;
    categoryInput.value = job.category;
    customerInput.value = job.customerId;
    technicianInput.value = job.technicianId || "";
    scheduleInput.value = toLocalDateTimeValue(job.scheduledAt);
    priorityInput.value = job.priority;
    statusInput.value = job.status;
    durationInput.value = String(job.durationMinutes || 60);
    jobDialog.showModal();
    titleInput.focus();
  };

  const readJobForm = () => ({
    title: titleInput.value.trim(),
    category: categoryInput.value.trim(),
    customerId: customerInput.value,
    technicianId: technicianInput.value || null,
    scheduledAt: scheduleInput.value
      ? (Number.isNaN(new Date(scheduleInput.value).getTime()) ? "invalid-date" : new Date(scheduleInput.value).toISOString())
      : null,
    priority: priorityInput.value,
    status: statusInput.value,
    durationMinutes: Number(durationInput.value) || 60
  });

  const handleFormSubmit = (event) => {
    event.preventDefault();
    const jobDetails = readJobForm();
    const validationMessage = validateJob(jobDetails, appData);
    const conflict = findTechnicianConflict(appData, jobDetails, jobIdInput.value);

    if (validationMessage) {
      showFeedback(formFeedback, validationMessage, true);
      return;
    }

    if (conflict) {
      showFeedback(formFeedback, `${getTechnician(appData, jobDetails.technicianId)?.name || "This technician"} already has ${conflict.id} scheduled during that time. Choose another time or technician.`, true);
      return;
    }

    const editingJobId = jobIdInput.value;
    const existingInvoice = appData.invoices?.find((invoice) => invoice.jobId === editingJobId);
    const existingJob = appData.jobs.find((job) => job.id === editingJobId);
    const previousJob = existingJob ? { ...existingJob } : null;
    if (existingInvoice && existingJob && existingJob.customerId !== jobDetails.customerId) {
      showFeedback(formFeedback, "This job already has an invoice. Its customer cannot be changed because the invoice preserves the original billing relationship.", true);
      return;
    }
    const previousJobs = appData.jobs.map((job) => ({ ...job }));

    if (editingJobId) {
      updateJob(appData, editingJobId, jobDetails);
    } else {
      createJob(appData, jobDetails);
    }

    if (!editingJobId) {
      searchInput.value = "";
      statusFilter.value = "all";
      priorityFilter.value = "all";
      categoryFilter.value = "all";
      dateFromFilter.value = "";
      dateToFilter.value = "";
      currentPage = 1;
    }

    if (saveChanges(previousJobs)) {
      const savedJob = editingJobId ? appData.jobs.find((job) => job.id === editingJobId) : appData.jobs[0];
      if (!editingJobId && savedJob) {
        activityCenter?.record({ title: "Job created", description: `${savedJob.id} · ${savedJob.title}`, kind: "job", notify: true });
      } else if (previousJob && savedJob) {
        const statusChanged = previousJob.status !== savedJob.status;
        const scheduleChanged = previousJob.scheduledAt !== savedJob.scheduledAt;
        const detail = statusChanged
          ? `${savedJob.id} · ${savedJob.title}: ${getStatusLabel(previousJob.status)} → ${getStatusLabel(savedJob.status)}`
          : scheduleChanged
            ? `${savedJob.id} · ${savedJob.title} appointment updated.`
            : `${savedJob.id} · ${savedJob.title} details updated.`;
        activityCenter?.record({ title: statusChanged ? "Job status changed" : scheduleChanged ? "Appointment updated" : "Job updated", description: detail, kind: "job", notify: statusChanged || scheduleChanged });
      }
      jobDialog.close();
    } else {
      showFeedback(formFeedback, "Your changes could not be saved. They have been rolled back.", true);
    }
  };

  addJobButton.addEventListener("click", openCreateDialog);
  closeDialogButton.addEventListener("click", () => jobDialog.close());
  cancelFormButton.addEventListener("click", () => jobDialog.close());
  jobForm.addEventListener("submit", handleFormSubmit);
  const resetToFirstPage = () => { currentPage = 1; renderJobTable(); };
  [searchInput].forEach((input) => input.addEventListener("input", resetToFirstPage));
  [statusFilter, priorityFilter, categoryFilter, dateFromFilter, dateToFilter, sortSelect, pageSizeSelect].forEach((control) => control.addEventListener("change", resetToFirstPage));
  clearFiltersButton.addEventListener("click", () => {
    searchInput.value = "";
    statusFilter.value = "all";
    priorityFilter.value = "all";
    categoryFilter.value = "all";
    dateFromFilter.value = "";
    dateToFilter.value = "";
    sortSelect.value = "newest";
    pageSizeSelect.value = "10";
    currentPage = 1;
    renderJobTable();
  });
  exportJobsButton.addEventListener("click", exportFilteredJobs);

  jobsTable.addEventListener("click", (event) => {
    const actionButton = event.target.closest("button[data-job-action]");
    if (!actionButton) return;

    const { jobAction, jobId } = actionButton.dataset;
    if (jobAction === "edit") {
      openEditDialog(jobId);
      return;
    }

    if (jobAction === "delete") {
      const job = appData.jobs.find((record) => record.id === jobId);
      if (!job) return;
      if (appData.invoices?.some((invoice) => invoice.jobId === jobId)) {
        showFeedback(jobFeedback, "This job has an invoice. Keep the job record so its billing history remains connected.", true);
        return;
      }
      if (!window.confirm(`Delete ${job.id}, ${job.title}? This cannot be undone.`)) return;

      const previousJobs = appData.jobs.map((record) => ({ ...record }));
      deleteJob(appData, jobId);
      if (saveChanges(previousJobs)) {
        activityCenter?.record({ title: "Job deleted", description: `${job.id} · ${job.title}`, kind: "job" });
      }
    }
  });

  jobDialog.addEventListener("close", resetJobForm);
  populateRelatedRecords();
  populateCategoryFilter();
  renderJobTable();
  return { openEditDialog };
};
