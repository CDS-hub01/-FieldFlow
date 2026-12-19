import { formatTime, getLocalDateKey, getTodayKey } from "../utils/formatters.js";
import { findTechnicianConflict } from "./jobs.js";

const createElement = (tagName, className, text) => {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

const formatDuration = (minutes) => {
  const duration = Number(minutes) || 60;
  if (duration < 60) return `${duration} min`;
  const hours = Math.floor(duration / 60);
  const remainingMinutes = duration % 60;
  return remainingMinutes ? `${hours} hr ${remainingMinutes} min` : `${hours} hr`;
};

export const getAppointmentsForDate = (appData, dateKey) => appData.jobs
  .filter((job) => job.scheduledAt && getLocalDateKey(job.scheduledAt) === dateKey && !["completed", "cancelled"].includes(job.status))
  .sort((first, second) => new Date(first.scheduledAt) - new Date(second.scheduledAt));

export const initializeScheduleManager = (appData, openJobEditor, refreshDashboard) => {
  const dateFilter = document.getElementById("schedule-date-filter");
  const summary = document.querySelector('[data-schedule="summary"]');
  const feedback = document.querySelector('[data-schedule="feedback"]');
  const appointmentsBody = document.querySelector('[data-schedule="appointments"]');

  const showFeedback = (message, isError = false) => {
    feedback.textContent = message;
    feedback.hidden = !message;
    feedback.classList.toggle("is-error", isError);
  };

  const renderAppointments = () => {
    const selectedDate = dateFilter.value || getTodayKey();
    const appointments = getAppointmentsForDate(appData, selectedDate);
    const assignedCount = appointments.filter((job) => job.technicianId).length;
    const unassignedCount = appointments.length - assignedCount;

    summary.replaceChildren(
      createElement("span", "dispatch-stat", `${appointments.length} appointments`),
      createElement("span", "dispatch-stat", `${assignedCount} assigned`),
      createElement("span", "dispatch-stat", `${unassignedCount} unassigned`)
    );
    appointmentsBody.replaceChildren();

    if (!appointments.length) {
      const row = createElement("tr");
      const cell = createElement("td", "empty-table-state", "No active appointments are scheduled for this date.");
      cell.colSpan = 7;
      row.append(cell);
      appointmentsBody.append(row);
      return;
    }

    appointments.forEach((job) => {
      const customer = appData.customers.find((record) => record.id === job.customerId);
      const technician = appData.technicians.find((record) => record.id === job.technicianId);
      const row = createElement("tr");
      row.append(
        createElement("td", "dispatch-time", formatTime(job.scheduledAt)),
        createElement("td", "", job.title),
        createElement("td", "", customer?.name || "Customer unavailable"),
        createElement("td", "", technician?.name || "Unassigned"),
        createElement("td", "", formatDuration(job.durationMinutes)),
        createElement("td")
      );
      const statusCell = row.lastElementChild;
      statusCell.append(createElement("span", `status-pill status-${job.status === "new" ? "pending" : job.status}`, job.status === "new" ? "Pending" : job.status === "in-progress" ? "In progress" : "Scheduled"));
      const actionCell = createElement("td");
      const editButton = createElement("button", "table-action", "Reschedule");
      editButton.type = "button";
      editButton.dataset.scheduleJobId = job.id;
      actionCell.append(editButton);
      row.append(actionCell);
      appointmentsBody.append(row);
    });
  };

  dateFilter.value = getTodayKey();
  dateFilter.addEventListener("change", renderAppointments);

  appointmentsBody.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-schedule-job-id]");
    if (!button) return;
    showFeedback("");
    openJobEditor(button.dataset.scheduleJobId);
  });



  refreshDashboard();
  renderAppointments();
  return { renderAppointments };
};
