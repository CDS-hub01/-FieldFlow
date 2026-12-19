const STORAGE_KEY = "fieldflow.automation-state";
const DEFAULT_RULES = {
  overdueJobs: true,
  unassignedPriorityJobs: true,
  lowStock: true,
  stalePurchaseOrders: true
};

const readState = () => {
  try {
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "{}");
    return {
      rules: { ...DEFAULT_RULES, ...(stored.rules || {}) },
      dismissed: Array.isArray(stored.dismissed) ? stored.dismissed.filter((id) => typeof id === "string") : [],
      announced: Array.isArray(stored.announced) ? stored.announced.filter((id) => typeof id === "string") : [],
      lastRun: typeof stored.lastRun === "string" ? stored.lastRun : ""
    };
  } catch {
    return { rules: { ...DEFAULT_RULES }, dismissed: [], announced: [], lastRun: "" };
  }
};

const createElement = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

const localDateKey = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const formatDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", year: "numeric" }).format(date);
};

export const evaluateOperationalRules = (appData, now = new Date(), rules = DEFAULT_RULES) => {
  const alerts = [];
  const activeJobs = (appData.jobs || []).filter((job) => !["completed", "cancelled"].includes(job.status));
  const overdueJobs = activeJobs.filter((job) => job.scheduledAt && new Date(job.scheduledAt) < now);
  const priorityJobs = activeJobs.filter((job) => !job.technicianId && ["urgent", "high"].includes(job.priority));
  const lowStockItems = (appData.inventoryItems || []).filter((item) => item.onHand <= item.reorderLevel);
  const staleOrders = (appData.purchaseOrders || []).filter((order) => (
    ["ordered", "partially-received"].includes(order.status)
    && order.createdAt
    && Number.isFinite(new Date(order.createdAt).getTime())
    && now - new Date(order.createdAt) >= 7 * 24 * 60 * 60 * 1000
  ));

  if (rules.overdueJobs) overdueJobs.forEach((job) => alerts.push({
    id: `overdue-job:${job.id}`,
    rule: "overdueJobs",
    severity: "critical",
    title: `Overdue job: ${job.title}`,
    description: `${job.id} was scheduled for ${formatDate(job.scheduledAt)}. Review its status or reschedule it.`,
    destination: "#jobs",
    action: "Review job"
  }));

  if (rules.unassignedPriorityJobs) priorityJobs.forEach((job) => alerts.push({
    id: `unassigned-job:${job.id}`,
    rule: "unassignedPriorityJobs",
    severity: "warning",
    title: `Priority job needs a technician: ${job.title}`,
    description: `${job.priority.toUpperCase()} priority · ${job.id}. Assign an available technician.`,
    destination: "#dispatch-board",
    action: "Open dispatch"
  }));

  if (rules.lowStock) lowStockItems.forEach((item) => alerts.push({
    id: `low-stock:${item.id}`,
    rule: "lowStock",
    severity: "warning",
    title: `Low stock: ${item.name}`,
    description: `${item.onHand} ${item.unit} available. Reorder level is ${item.reorderLevel}.`,
    destination: "#inventory",
    action: "Review inventory"
  }));

  if (rules.stalePurchaseOrders) staleOrders.forEach((order) => alerts.push({
    id: `stale-order:${order.id}`,
    rule: "stalePurchaseOrders",
    severity: "info",
    title: `Purchase order needs follow-up: ${order.number}`,
    description: `This order has been open since ${formatDate(order.createdAt)} and is not fully received.`,
    destination: "#procurement",
    action: "Review order"
  }));

  return {
    alerts,
    metrics: {
      overdueJobs: overdueJobs.length,
      priorityJobs: priorityJobs.length,
      lowStockItems: lowStockItems.length,
      staleOrders: staleOrders.length,
      scheduledToday: activeJobs.filter((job) => job.scheduledAt && localDateKey(job.scheduledAt) === localDateKey(now)).length
    }
  };
};

export const initializeOperationalAutomation = (appData, activityCenter) => {
  const summary = document.querySelector('[data-automation="summary"]');
  const alertList = document.querySelector('[data-automation="alerts"]');
  const rulesList = document.querySelector('[data-automation="rules"]');
  const lastRunLabel = document.querySelector('[data-automation="last-run"]');
  const runButton = document.getElementById("run-automation-checks");
  const state = readState();
  let currentAlerts = [];

  const saveState = () => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch {
      return false;
    }
  };

  const renderSummary = (metrics, visibleCount) => {
    summary.replaceChildren();
    [
      ["Overdue jobs", metrics.overdueJobs, "critical"],
      ["Unassigned priority", metrics.priorityJobs, "warning"],
      ["Low-stock items", metrics.lowStockItems, "warning"],
      ["Open order follow-ups", metrics.staleOrders, "info"],
      ["Today's active jobs", metrics.scheduledToday, "neutral"]
    ].forEach(([label, value, tone]) => {
      const card = createElement("article", `automation-stat automation-stat-${tone}`);
      card.append(createElement("span", "report-metric-label", label), createElement("strong", "automation-stat-value", String(value)));
      summary.append(card);
    });
    summary.dataset.visibleAlerts = String(visibleCount);
  };

  const renderRules = () => {
    rulesList.replaceChildren();
    [
      ["overdueJobs", "Overdue job detection", "Flag active jobs whose scheduled time has passed."],
      ["unassignedPriorityJobs", "Priority assignment checks", "Flag urgent and high-priority jobs without a technician."],
      ["lowStock", "Low-stock monitoring", "Flag catalogue items at or below their reorder level."],
      ["stalePurchaseOrders", "Purchase order follow-up", "Flag orders open for seven days or longer."]
    ].forEach(([key, title, description]) => {
      const row = createElement("label", "automation-rule");
      const copy = createElement("span", "automation-rule-copy");
      copy.append(createElement("strong", "", title), createElement("small", "", description));
      const input = createElement("input", "automation-rule-toggle");
      input.type = "checkbox";
      input.checked = Boolean(state.rules[key]);
      input.dataset.automationRule = key;
      row.append(copy, input);
      rulesList.append(row);
    });
  };

  const renderAlerts = () => {
    alertList.replaceChildren();
    const visibleAlerts = currentAlerts.filter((alert) => !state.dismissed.includes(alert.id));
    if (!visibleAlerts.length) {
      alertList.append(createElement("p", "automation-empty", "No active alerts for the enabled rules. Run checks again after workspace records change."));
      return;
    }

    visibleAlerts.forEach((alert) => {
      const card = createElement("article", `automation-alert automation-alert-${alert.severity}`);
      const content = createElement("div", "automation-alert-content");
      content.append(createElement("span", "automation-alert-severity", alert.severity), createElement("strong", "automation-alert-title", alert.title), createElement("p", "", alert.description));
      const actions = createElement("div", "automation-alert-actions");
      const link = createElement("a", "button button-secondary automation-alert-link", alert.action);
      link.href = alert.destination;
      const dismiss = createElement("button", "text-button automation-dismiss", "Dismiss");
      dismiss.type = "button";
      dismiss.dataset.dismissAlert = alert.id;
      actions.append(link, dismiss);
      card.append(content, actions);
      alertList.append(card);
    });
  };

  const runChecks = ({ announce = true } = {}) => {
    const result = evaluateOperationalRules(appData, new Date(), state.rules);
    currentAlerts = result.alerts;
    const currentIds = new Set(currentAlerts.map((alert) => alert.id));
    // Forget dismissals for resolved conditions so a later recurrence is visible again.
    state.dismissed = state.dismissed.filter((id) => currentIds.has(id));
    state.announced = state.announced.filter((id) => currentIds.has(id));
    const visibleAlerts = currentAlerts.filter((alert) => !state.dismissed.includes(alert.id));

    if (announce) {
      visibleAlerts.forEach((alert) => {
        if (state.announced.includes(alert.id)) return;
        activityCenter.record({
          title: alert.title,
          description: alert.description,
          kind: alert.severity === "critical" ? "warning" : "general",
          notify: true
        });
        state.announced.push(alert.id);
      });
      state.announced = state.announced.slice(-200);
    }

    state.lastRun = new Date().toISOString();
    saveState();
    lastRunLabel.textContent = `Last checked ${new Intl.DateTimeFormat("en-NG", { hour: "numeric", minute: "2-digit" }).format(new Date(state.lastRun))}`;
    renderSummary(result.metrics, visibleAlerts.length);
    renderAlerts();
  };

  rulesList.addEventListener("change", (event) => {
    const input = event.target.closest("input[data-automation-rule]");
    if (!input) return;
    state.rules[input.dataset.automationRule] = input.checked;
    saveState();
    runChecks({ announce: false });
  });

  alertList.addEventListener("click", (event) => {
    const dismissButton = event.target.closest("button[data-dismiss-alert]");
    if (!dismissButton) return;
    state.dismissed.push(dismissButton.dataset.dismissAlert);
    state.dismissed = [...new Set(state.dismissed)].slice(-200);
    saveState();
    renderAlerts();
    summary.dataset.visibleAlerts = String(currentAlerts.filter((alert) => !state.dismissed.includes(alert.id)).length);
  });

  runButton.addEventListener("click", () => runChecks());
  renderRules();
  runChecks({ announce: false });
  return { render: () => runChecks({ announce: false }), runChecks };
};
