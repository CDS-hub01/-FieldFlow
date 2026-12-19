import { getInitials, formatTime, formatShortDate, formatRelativeDate, getLocalDateKey, getTodayKey } from "../utils/formatters.js";

const getElement = (selector) => document.querySelector(selector);
const createElement = (tagName, className, text) => {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

const getCustomer = (appData, customerId) => appData.customers.find((customer) => customer.id === customerId);
const getTechnician = (appData, technicianId) => appData.technicians.find((technician) => technician.id === technicianId);
const getStatusLabel = (status) => ({ "in-progress": "In progress", scheduled: "Scheduled", completed: "Completed", new: "Pending", cancelled: "Cancelled" }[status] || "Pending");
const getPriorityLabel = (priority) => priority.charAt(0).toUpperCase() + priority.slice(1);

const appendEmptyState = (container, message) => {
  container.replaceChildren(createElement("p", "empty-state", message));
};

const renderMetrics = (appData) => {
  const { jobs } = appData;
  const todayKey = getTodayKey();
  const total = jobs.length;
  const inProgress = jobs.filter((job) => job.status === "in-progress").length;
  const completed = jobs.filter((job) => job.status === "completed").length;
  const unassigned = jobs.filter((job) => !job.technicianId && job.status !== "cancelled").length;
  const dueToday = jobs.filter((job) => job.scheduledAt && getLocalDateKey(job.scheduledAt) === todayKey && job.status !== "completed" && job.status !== "cancelled").length;
  const urgent = jobs.filter((job) => job.priority === "urgent" && job.status !== "completed" && job.status !== "cancelled").length;

  getElement('[data-metric="total"]').textContent = String(total);
  getElement('[data-metric="in-progress"]').textContent = String(inProgress);
  getElement('[data-metric="completed"]').textContent = String(completed);
  getElement('[data-metric="unassigned"]').textContent = String(unassigned);
  getElement('[data-dashboard="due-today"]').textContent = `${dueToday} due today`;
  getElement('[data-dashboard="urgent-count"]').textContent = `${urgent} marked urgent`;
  getElement(".nav-count").textContent = String(total);
};

const renderActivityChart = (appData) => {
  const chart = getElement('[data-dashboard="activity-chart"]');
  const today = new Date();
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() + index);
    return date;
  });
  const counts = days.map((day) => appData.jobs.filter((job) => job.scheduledAt && getLocalDateKey(job.scheduledAt) === getLocalDateKey(day) && job.status !== "cancelled").length);
  const maximum = Math.max(...counts, 1);

  chart.replaceChildren();
  days.forEach((day, index) => {
    const column = createElement("div", "chart-column");
    const value = createElement("span", "bar-value", String(counts[index]));
    const track = createElement("div", "bar-track");
    const bar = createElement("i");
    const dayLabel = createElement("span", "bar-day", new Intl.DateTimeFormat("en-NG", { weekday: "short" }).format(day));

    bar.style.setProperty("--bar-height", `${Math.max(counts[index] / maximum * 100, counts[index] ? 8 : 0)}%`);
    track.append(bar);
    column.append(value, track, dayLabel);
    chart.append(column);
  });

  getElement('[data-dashboard="chart-total"]').firstChild.textContent = String(counts.reduce((sum, count) => sum + count, 0));
};

const renderSchedule = (appData) => {
  const container = getElement('[data-dashboard="schedule-list"]');
  const todayKey = getTodayKey();
  const todaysJobs = appData.jobs
    .filter((job) => job.scheduledAt && getLocalDateKey(job.scheduledAt) === todayKey && job.status !== "cancelled")
    .sort((first, second) => new Date(first.scheduledAt) - new Date(second.scheduledAt));

  getElement('[data-dashboard="schedule-total"]').textContent = `${todaysJobs.length} visits`;
  getElement('[data-dashboard="schedule-date"]').textContent = new Intl.DateTimeFormat("en-NG", { weekday: "long", day: "numeric", month: "long" }).format(new Date());
  container.replaceChildren();

  if (!todaysJobs.length) {
    appendEmptyState(container, "No visits are scheduled for today.");
    return;
  }

  todaysJobs.forEach((job) => {
    const customer = getCustomer(appData, job.customerId);
    const technician = getTechnician(appData, job.technicianId);
    const item = createElement("div", "schedule-item");
    const time = createElement("time", "", formatTime(job.scheduledAt));
    const line = createElement("span", "schedule-line");
    line.append(createElement("i"));
    const details = createElement("div", "schedule-details");
    details.append(createElement("strong", "", job.title), createElement("span", "", `${customer?.name || "Customer not set"} · ${technician?.name.split(" ")[0] || "Unassigned"}`));
    const status = createElement("span", `mini-status status-${job.status === "new" ? "pending" : job.status}`, job.status === "in-progress" ? "Active" : job.status === "new" ? "Pending" : job.status === "completed" ? "Done" : "Next");
    item.append(time, line, details, status);
    container.append(item);
  });
};

const renderJobs = (appData) => {
  const container = getElement('[data-dashboard="jobs-table"]');
  const jobs = [...appData.jobs].sort((first, second) => new Date(second.createdAt) - new Date(first.createdAt));
  const visibleJobs = jobs.slice(0, 5);

  getElement(".table-count").textContent = `Showing ${visibleJobs.length} of ${jobs.length} jobs`;
  container.replaceChildren();

  if (!visibleJobs.length) {
    const row = createElement("tr");
    const cell = createElement("td", "empty-table-state", "No jobs have been added yet.");
    cell.colSpan = 6;
    row.append(cell);
    container.append(row);
    return;
  }

  visibleJobs.forEach((job) => {
    const customer = getCustomer(appData, job.customerId);
    const technician = getTechnician(appData, job.technicianId);
    const row = createElement("tr");
    const jobCell = createElement("td");
    jobCell.append(createElement("strong", "job-title", job.title), createElement("small", "job-id", `${job.id} · ${job.category}`));
    const customerCell = createElement("td", "", customer?.name || "Customer not set");
    const technicianCell = createElement("td");
    const technicianLabel = createElement("span", "table-person");
    if (technician) {
      const avatar = createElement("i", "person-avatar avatar-green", getInitials(technician.name));
      technicianLabel.append(avatar, document.createTextNode(technician.name.split(" ").slice(0, 2).map((part) => `${part.charAt(0)}.`).join(" ")));
    } else {
      technicianLabel.textContent = "Unassigned";
    }
    technicianCell.append(technicianLabel);
    const scheduleCell = createElement("td", "", job.scheduledAt ? formatShortDate(job.scheduledAt) : "Not scheduled");
    const priorityCell = createElement("td");
    priorityCell.append(createElement("span", `priority priority-${job.priority}`, getPriorityLabel(job.priority)));
    const statusCell = createElement("td");
    statusCell.append(createElement("span", `status-pill status-${job.status === "new" ? "pending" : job.status}`, getStatusLabel(job.status)));
    row.append(jobCell, customerCell, technicianCell, scheduleCell, priorityCell, statusCell);
    container.append(row);
  });
};

const renderTechnicians = (appData) => {
  const container = getElement('[data-dashboard="technician-list"]');
  const activeCount = appData.technicians.filter((technician) => !appData.jobs.some((job) => job.technicianId === technician.id && job.status === "in-progress")).length;
  getElement('[data-dashboard="availability-summary"]').lastChild.textContent = ` ${activeCount} available`;
  container.replaceChildren();

  appData.technicians.forEach((technician, index) => {
    const assignedJobs = appData.jobs.filter((job) => job.technicianId === technician.id && job.status !== "completed" && job.status !== "cancelled");
    const isBusy = assignedJobs.some((job) => job.status === "in-progress");
    const row = createElement("div", "technician-row");
    row.dataset.personName = `${technician.name} ${technician.specialty}`.toLowerCase();
    row.dataset.personSortName = technician.name.toLowerCase();
    row.dataset.personSortSpecialty = technician.specialty.toLowerCase();
    const avatar = createElement("i", `person-avatar avatar-${["green", "blue", "amber", "rose"][index % 4]}`, getInitials(technician.name));
    const info = createElement("div", "technician-info");
    info.append(createElement("strong", "", technician.name), createElement("small", "", `${technician.specialty} · ${assignedJobs.length} assigned ${assignedJobs.length === 1 ? "job" : "jobs"}`));
    if (technician.email || technician.phone) info.title = [technician.email, technician.phone].filter(Boolean).join(" · ");
    const actions = createElement("div", "people-row-actions");
    const viewButton = createElement("button", "table-action", "View");
    viewButton.type = "button";
    viewButton.dataset.profileView = "technician";
    viewButton.dataset.personId = technician.id;
    const editButton = createElement("button", "table-action", "Edit");
    editButton.type = "button";
    editButton.dataset.personAction = "edit";
    editButton.dataset.personType = "technician";
    editButton.dataset.personId = technician.id;
    const deleteButton = createElement("button", "table-action table-action-danger", "Delete");
    deleteButton.type = "button";
    deleteButton.dataset.personAction = "delete";
    deleteButton.dataset.personType = "technician";
    deleteButton.dataset.personId = technician.id;
    actions.append(viewButton, editButton, deleteButton);
    row.append(avatar, info, createElement("span", `availability${isBusy ? " busy" : " available"}`, isBusy ? "On a job" : "Available"), actions);
    container.append(row);
  });
};

const renderCustomers = (appData) => {
  const container = getElement('[data-dashboard="customer-list"]');
  const customers = [...appData.customers].sort((first, second) => new Date(second.createdAt || 0) - new Date(first.createdAt || 0));
  container.replaceChildren();

  if (!customers.length) {
    appendEmptyState(container, "No customers have been added yet.");
    return;
  }

  customers.forEach((customer, index) => {
    const requests = appData.jobs.filter((job) => job.customerId === customer.id).length;
    const row = createElement("div", "customer-row");
    row.dataset.personName = customer.name.toLowerCase();
    row.dataset.personSortName = customer.name.toLowerCase();
    row.dataset.personSortDate = customer.createdAt || "";
    const avatar = createElement("i", `person-avatar avatar-${["rose", "blue", "amber", "green"][index % 4]}`, getInitials(customer.name));
    const details = createElement("div");
    details.append(createElement("strong", "", customer.name), createElement("small", "", `${requests} service ${requests === 1 ? "request" : "requests"}`));
    if (customer.email || customer.phone) details.title = [customer.email, customer.phone].filter(Boolean).join(" · ");
    const actions = createElement("div", "people-row-actions");
    const viewButton = createElement("button", "table-action", "View");
    viewButton.type = "button";
    viewButton.dataset.profileView = "customer";
    viewButton.dataset.personId = customer.id;
    const editButton = createElement("button", "table-action", "Edit");
    editButton.type = "button";
    editButton.dataset.personAction = "edit";
    editButton.dataset.personType = "customer";
    editButton.dataset.personId = customer.id;
    const deleteButton = createElement("button", "table-action table-action-danger", "Delete");
    deleteButton.type = "button";
    deleteButton.dataset.personAction = "delete";
    deleteButton.dataset.personType = "customer";
    deleteButton.dataset.personId = customer.id;
    actions.append(viewButton, editButton, deleteButton);
    row.append(avatar, details, createElement("span", "", customer.createdAt ? formatRelativeDate(customer.createdAt) : "Recently"), actions);
    container.append(row);
  });
};

export const renderDashboard = (appData) => {
  renderMetrics(appData);
  renderActivityChart(appData);
  renderSchedule(appData);
  renderJobs(appData);
  renderTechnicians(appData);
  renderCustomers(appData);
};
