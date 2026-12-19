import { saveAppData } from "../state/storage.js";
import { findTechnicianConflict, updateJob } from "../state/jobs.js";
import { formatTime, getInitials, getLocalDateKey, getTodayKey } from "../utils/formatters.js";

const WORKDAY_MINUTES = 8 * 60;
const ACTIVE_STATUSES = ["new", "scheduled", "in-progress"];
const PRIORITY_ORDER = { urgent: 4, high: 3, normal: 2, low: 1 };

const createElement = (tagName, className, text) => {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

const formatDuration = (minutes) => {
  const totalMinutes = Number(minutes) || 60;
  const hours = Math.floor(totalMinutes / 60);
  const remainingMinutes = totalMinutes % 60;
  if (!hours) return `${remainingMinutes} min`;
  return remainingMinutes ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
};

const getDailyJobs = (appData, dateKey) => appData.jobs
  .filter((job) => job.scheduledAt && getLocalDateKey(job.scheduledAt) === dateKey && ACTIVE_STATUSES.includes(job.status))
  .sort((first, second) => {
    const priorityDifference = PRIORITY_ORDER[second.priority] - PRIORITY_ORDER[first.priority];
    return priorityDifference || new Date(first.scheduledAt) - new Date(second.scheduledAt);
  });

const getCustomerName = (appData, customerId) => appData.customers.find((customer) => customer.id === customerId)?.name || "Customer unavailable";

const countScheduleConflicts = (jobs) => jobs.reduce((total, job, index) => {
  if (!job.technicianId || !job.scheduledAt) return total;
  const start = new Date(job.scheduledAt).getTime();
  const end = start + (Number(job.durationMinutes) || 60) * 60000;
  const hasEarlierConflict = jobs.slice(0, index).some((other) => {
    if (other.technicianId !== job.technicianId || !other.scheduledAt) return false;
    const otherStart = new Date(other.scheduledAt).getTime();
    const otherEnd = otherStart + (Number(other.durationMinutes) || 60) * 60000;
    return start < otherEnd && otherStart < end;
  });
  return total + (hasEarlierConflict ? 0 : jobs.slice(index + 1).filter((other) => {
    if (other.technicianId !== job.technicianId || !other.scheduledAt) return false;
    const otherStart = new Date(other.scheduledAt).getTime();
    const otherEnd = otherStart + (Number(other.durationMinutes) || 60) * 60000;
    return start < otherEnd && otherStart < end;
  }).length);
}, 0);

export const getDispatchMetrics = (appData, dateKey) => {
  const jobs = getDailyJobs(appData, dateKey);
  const assignedJobs = jobs.filter((job) => job.technicianId);
  return {
    total: jobs.length,
    assigned: assignedJobs.length,
    unassigned: jobs.length - assignedJobs.length,
    conflicts: countScheduleConflicts(jobs),
    technicians: appData.technicians.map((technician) => {
      const assignments = assignedJobs.filter((job) => job.technicianId === technician.id);
      const plannedMinutes = assignments.reduce((total, job) => total + (Number(job.durationMinutes) || 60), 0);
      return { ...technician, assignmentCount: assignments.length, plannedMinutes, utilization: Math.round((plannedMinutes / WORKDAY_MINUTES) * 100) };
    })
  };
};

export const initializeDispatch = (appData, activityCenter, refreshDashboard) => {
  const dateInput = document.getElementById("dispatch-date-filter");
  const summary = document.querySelector("[data-dispatch-summary]");
  const workloadList = document.querySelector("[data-dispatch-workload]");
  const jobList = document.querySelector("[data-dispatch-jobs]");
  const feedback = document.getElementById("dispatch-feedback");
  const emptyState = document.querySelector("[data-dispatch-empty]");

  const showFeedback = (message, isError = false) => {
    feedback.textContent = message;
    feedback.hidden = !message;
    feedback.classList.toggle("is-error", isError);
    feedback.classList.toggle("is-success", Boolean(message) && !isError);
  };

  const renderSummary = (metrics) => {
    const cards = [
      ["Scheduled jobs", metrics.total, "dispatch-metric-total"],
      ["Assigned", metrics.assigned, "dispatch-metric-assigned"],
      ["Awaiting technician", metrics.unassigned, "dispatch-metric-unassigned"],
      ["Schedule conflicts", metrics.conflicts, "dispatch-metric-conflicts"]
    ];
    summary.replaceChildren(...cards.map(([label, value, className]) => {
      const card = createElement("article", `dispatch-metric ${className}`);
      card.append(createElement("span", "dispatch-metric-label", label), createElement("strong", "dispatch-metric-value", String(value)));
      return card;
    }));
  };

  const renderWorkload = (metrics) => {
    workloadList.replaceChildren();
    if (!metrics.technicians.length) {
      workloadList.append(createElement("p", "dispatch-empty-copy", "Add technicians to start planning assignments."));
      return;
    }

    metrics.technicians.forEach((technician) => {
      const card = createElement("article", "dispatch-technician-card");
      const identity = createElement("div", "dispatch-technician-identity");
      identity.append(createElement("span", "dispatch-technician-avatar", getInitials(technician.name)));
      const name = createElement("div", "dispatch-technician-name");
      name.append(createElement("strong", "", technician.name), createElement("small", "", technician.specialty || "General service"));
      identity.append(name);
      const workload = createElement("div", "dispatch-technician-workload");
      const count = createElement("strong", "", `${technician.assignmentCount} ${technician.assignmentCount === 1 ? "job" : "jobs"}`);
      const time = createElement("small", "", `${formatDuration(technician.plannedMinutes)} planned`);
      workload.append(count, time);
      const progress = createElement("div", "dispatch-progress-track");
      const fill = createElement("span", "dispatch-progress-fill");
      fill.style.transform = `scaleX(${Math.min(100, technician.utilization) / 100})`;
      if (technician.utilization > 100) card.classList.add("is-over-capacity");
      progress.append(fill);
      const footer = createElement("div", "dispatch-progress-caption");
      footer.append(createElement("span", "", "8-hour planning day"), createElement("span", "", `${technician.utilization}%`));
      card.append(identity, workload, progress, footer);
      workloadList.append(card);
    });
  };

  const renderJobs = (jobs) => {
    jobList.replaceChildren();
    emptyState.hidden = jobs.length > 0;

    jobs.forEach((job) => {
      const row = createElement("article", "dispatch-job-card");
      const details = createElement("div", "dispatch-job-details");
      const meta = createElement("div", "dispatch-job-meta");
      meta.append(createElement("span", "dispatch-job-id", job.id), createElement("span", `dispatch-priority priority-${job.priority}`, job.priority));
      details.append(meta, createElement("h3", "", job.title), createElement("p", "", `${getCustomerName(appData, job.customerId)} · ${formatTime(job.scheduledAt)} · ${formatDuration(job.durationMinutes)}`));

      const assignment = createElement("label", "dispatch-assignment");
      assignment.append(createElement("span", "", "Assigned technician"));
      const select = createElement("select", "dispatch-assignment-select");
      select.dataset.dispatchJobId = job.id;
      const unassignedOption = createElement("option", "", "Unassigned");
      unassignedOption.value = "";
      select.append(unassignedOption);
      appData.technicians.forEach((technician) => {
        const option = createElement("option", "", `${technician.name} · ${technician.specialty}`);
        option.value = technician.id;
        select.append(option);
      });
      select.value = job.technicianId || "";
      assignment.append(select);
      row.append(details, assignment);
      jobList.append(row);
    });
  };

  const render = () => {
    const dateKey = dateInput.value || getTodayKey();
    const jobs = getDailyJobs(appData, dateKey);
    const metrics = getDispatchMetrics(appData, dateKey);
    renderSummary(metrics);
    renderWorkload(metrics);
    renderJobs(jobs);
  };

  const handleAssignmentChange = (event) => {
    const select = event.target.closest("select[data-dispatch-job-id]");
    if (!select) return;

    const job = appData.jobs.find((record) => record.id === select.dataset.dispatchJobId);
    if (!job) return;

    const previousJob = { ...job };
    const previousTechnicianId = job.technicianId || "";
    const nextTechnicianId = select.value;
    if (previousTechnicianId === nextTechnicianId) return;

    const nextTechnician = appData.technicians.find((technician) => technician.id === nextTechnicianId);
    if (nextTechnicianId && !nextTechnician) {
      select.value = previousTechnicianId;
      showFeedback("That technician is no longer available in the directory. Refresh the dispatch board and try again.", true);
      return;
    }

    const proposedJob = { ...job, technicianId: nextTechnicianId || null };
    const conflict = findTechnicianConflict(appData, proposedJob, job.id);
    if (conflict) {
      select.value = previousTechnicianId;
      const conflictTime = formatTime(conflict.scheduledAt);
      showFeedback(`${nextTechnician.name} already has ${conflict.id} scheduled at ${conflictTime}. Choose another technician or adjust the appointment time.`, true);
      return;
    }

    const updated = updateJob(appData, job.id, { ...job, technicianId: nextTechnicianId || null });
    if (!updated || !saveAppData(appData)) {
      Object.assign(job, previousJob);
      select.value = previousTechnicianId;
      showFeedback("The assignment could not be saved. Your previous assignment has been restored.", true);
      return;
    }

    const previousTechnician = appData.technicians.find((technician) => technician.id === previousTechnicianId);
    const action = nextTechnician ? (previousTechnician ? "reassigned" : "assigned") : "unassigned";
    const description = nextTechnician
      ? `${job.id} · ${job.title} ${previousTechnician ? `moved from ${previousTechnician.name} to ${nextTechnician.name}` : `assigned to ${nextTechnician.name}`}.`
      : `${job.id} · ${job.title} removed from ${previousTechnician?.name || "the technician schedule"}.`;

    activityCenter?.record({ title: `Job ${action}`, description, kind: "job", notify: Boolean(nextTechnician) });
    showFeedback(nextTechnician ? `${job.id} assigned to ${nextTechnician.name}.` : `${job.id} is now unassigned.`);
    refreshDashboard();
  };

  dateInput.value = getTodayKey();
  dateInput.addEventListener("change", () => {
    showFeedback("");
    render();
  });
  jobList.addEventListener("change", handleAssignmentChange);
  render();

  return { render };
};
