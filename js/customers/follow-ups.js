const FOLLOW_UP_STATUSES = ["pending", "completed", "cancelled"];
const FOLLOW_UP_PRIORITIES = ["low", "normal", "high", "urgent"];

export const getFollowUpState = (followUp, now = new Date()) => {
  if (followUp.status !== "pending") return followUp.status;
  const due = new Date(followUp.dueAt);
  return !Number.isNaN(due.getTime()) && due.getTime() < now.getTime() ? "overdue" : "pending";
};

export const getFollowUpMetrics = (followUps = [], now = new Date()) => {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  return {
    dueToday: followUps.filter((item) => item.status === "pending" && new Date(item.dueAt) >= now && new Date(item.dueAt) < tomorrow).length,
    overdue: followUps.filter((item) => getFollowUpState(item, now) === "overdue").length,
    upcoming: followUps.filter((item) => item.status === "pending" && new Date(item.dueAt) >= tomorrow).length,
    completed: followUps.filter((item) => item.status === "completed").length
  };
};

export const validateFollowUp = (details, customers = []) => {
  if (!customers.some((customer) => customer.id === details.customerId)) return "Select an existing customer.";
  if (!details.title || details.title.trim().length < 3 || details.title.trim().length > 100) return "Enter a title between 3 and 100 characters.";
  if (!FOLLOW_UP_PRIORITIES.includes(details.priority)) return "Choose a valid priority.";
  if (!details.dueAt || Number.isNaN(new Date(details.dueAt).getTime())) return "Choose a valid follow-up date and time.";
  if (details.notes && details.notes.length > 1000) return "Notes must be 1,000 characters or fewer.";
  return "";
};

export const createFollowUp = (appData, details, now = new Date().toISOString()) => {
  const error = validateFollowUp(details, appData.customers || []);
  if (error) return { saved: false, error };
  appData.followUps ||= [];
  const followUp = {
    id: `follow-up-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    customerId: details.customerId,
    title: details.title.trim(),
    notes: String(details.notes || "").trim(),
    priority: details.priority,
    dueAt: new Date(details.dueAt).toISOString(),
    status: "pending",
    createdAt: now,
    updatedAt: now,
    completedAt: ""
  };
  appData.followUps.push(followUp);
  return { saved: true, followUp };
};

export const updateFollowUp = (appData, followUpId, details, now = new Date().toISOString()) => {
  const error = validateFollowUp(details, appData.customers || []);
  if (error) return { saved: false, error };
  const followUp = (appData.followUps || []).find((item) => item.id === followUpId);
  if (!followUp) return { saved: false, error: "This follow-up could not be found." };
  Object.assign(followUp, {
    customerId: details.customerId,
    title: details.title.trim(),
    notes: String(details.notes || "").trim(),
    priority: details.priority,
    dueAt: new Date(details.dueAt).toISOString(),
    updatedAt: now
  });
  return { saved: true, followUp };
};

export const setFollowUpStatus = (appData, followUpId, status, now = new Date().toISOString()) => {
  if (!FOLLOW_UP_STATUSES.includes(status)) return { saved: false, error: "Choose a valid follow-up status." };
  const followUp = (appData.followUps || []).find((item) => item.id === followUpId);
  if (!followUp) return { saved: false, error: "This follow-up could not be found." };
  followUp.status = status;
  followUp.updatedAt = now;
  followUp.completedAt = status === "completed" ? now : "";
  return { saved: true, followUp };
};

const createElement = (tag, className = "", text = undefined) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

const toLocalDateTime = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

const formatDateTime = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date not recorded" : new Intl.DateTimeFormat("en-NG", {
    day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit"
  }).format(date);
};

const getCustomerName = (appData, customerId) => (appData.customers || []).find((customer) => customer.id === customerId)?.name || "Unknown customer";

const sortFollowUps = (followUps) => followUps.slice().sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt));

const makeFollowUpForm = (appData, selectedCustomerId = "") => {
  const form = createElement("form", "follow-up-form");
  const customerLabel = createElement("label", "crm-edit-field");
  customerLabel.append(createElement("span", "", "Customer"));
  const customerSelect = createElement("select");
  customerSelect.name = "customerId";
  customerSelect.required = true;
  const placeholder = createElement("option", "", "Choose a customer");
  placeholder.value = "";
  customerSelect.append(placeholder);
  (appData.customers || []).filter((customer) => customer.accountStatus !== "archived").forEach((customer) => {
    const option = createElement("option", "", customer.name);
    option.value = customer.id;
    customerSelect.append(option);
  });
  customerSelect.value = selectedCustomerId;
  customerLabel.append(customerSelect);

  const titleLabel = createElement("label", "crm-edit-field");
  titleLabel.append(createElement("span", "", "Follow-up title"));
  const titleInput = createElement("input");
  titleInput.name = "title";
  titleInput.maxLength = 100;
  titleInput.minLength = 3;
  titleInput.required = true;
  titleInput.placeholder = "e.g. Confirm maintenance appointment";
  titleLabel.append(titleInput);

  const dateLabel = createElement("label", "crm-edit-field");
  dateLabel.append(createElement("span", "", "Due date and time"));
  const dateInput = createElement("input");
  dateInput.type = "datetime-local";
  dateInput.name = "dueAt";
  dateInput.required = true;
  dateInput.value = toLocalDateTime(new Date(Date.now() + 60 * 60 * 1000).toISOString());
  dateLabel.append(dateInput);

  const priorityLabel = createElement("label", "crm-edit-field");
  priorityLabel.append(createElement("span", "", "Priority"));
  const prioritySelect = createElement("select");
  prioritySelect.name = "priority";
  [["low", "Low"], ["normal", "Normal"], ["high", "High"], ["urgent", "Urgent"]].forEach(([value, label]) => {
    const option = createElement("option", "", label);
    option.value = value;
    prioritySelect.append(option);
  });
  priorityLabel.append(prioritySelect);

  const notesLabel = createElement("label", "crm-edit-field");
  notesLabel.append(createElement("span", "", "Notes (optional)"));
  const notesInput = createElement("textarea");
  notesInput.name = "notes";
  notesInput.rows = 2;
  notesInput.maxLength = 1000;
  notesInput.placeholder = "Add context or the next action.";
  notesLabel.append(notesInput);

  const feedback = createElement("p", "job-feedback");
  feedback.hidden = true;
  const actions = createElement("div", "follow-up-form-actions");
  const submit = createElement("button", "button button-primary", "Schedule follow-up");
  submit.type = "submit";
  const cancel = createElement("button", "text-button", "Cancel edit");
  cancel.type = "button";
  cancel.hidden = true;
  actions.append(submit, cancel);
  form.append(customerLabel, titleLabel, dateLabel, priorityLabel, notesLabel, feedback, actions);
  return { form, customerSelect, titleInput, dateInput, prioritySelect, notesInput, feedback, submit, cancel };
};

const getDetailsFromForm = (fields) => ({
  customerId: fields.customerSelect.value,
  title: fields.titleInput.value.trim(),
  dueAt: fields.dateInput.value,
  priority: fields.prioritySelect.value,
  notes: fields.notesInput.value.trim()
});

export const initializeFollowUps = (appData, saveAppData, activityCenter = null, onDataChange = () => {}) => {
  const root = document.querySelector('[data-follow-ups="workspace"]');
  const metricsRoot = root.querySelector('[data-follow-ups="metrics"]');
  const listRoot = root.querySelector('[data-follow-ups="list"]');
  const statusFilter = root.querySelector('[data-follow-ups="filter"]');
  const formFields = makeFollowUpForm(appData);
  root.querySelector('[data-follow-ups="form"]')?.append(formFields.form);
  let editingId = "";

  const resetForm = () => {
    editingId = "";
    formFields.form.reset();
    formFields.dateInput.value = toLocalDateTime(new Date(Date.now() + 60 * 60 * 1000).toISOString());
    formFields.submit.textContent = "Schedule follow-up";
    formFields.cancel.hidden = true;
    formFields.feedback.hidden = true;
  };

  const renderMetrics = () => {
    const metrics = getFollowUpMetrics(appData.followUps || []);
    metricsRoot.replaceChildren();
    [["Due today", metrics.dueToday, "Pending follow-ups"], ["Overdue", metrics.overdue, "Need attention"], ["Upcoming", metrics.upcoming, "Scheduled later"], ["Completed", metrics.completed, "Finished follow-ups"]].forEach(([label, value, detail]) => {
      const card = createElement("article", "follow-up-metric");
      card.append(createElement("span", "", label), createElement("strong", "", String(value)), createElement("small", "", detail));
      metricsRoot.append(card);
    });
  };

  const renderList = () => {
    listRoot.replaceChildren();
    const filter = statusFilter.value;
    const items = sortFollowUps(appData.followUps || []).filter((item) => {
      const state = getFollowUpState(item);
      return filter === "all" || (filter === "overdue" ? state === "overdue" : item.status === filter);
    });
    if (!items.length) {
      listRoot.append(createElement("p", "crm-empty-list", "No follow-ups match this filter. Schedule one to keep the next customer action visible."));
      return;
    }
    items.forEach((item) => {
      const state = getFollowUpState(item);
      const card = createElement("article", `follow-up-item follow-up-${state}`);
      const main = createElement("div", "follow-up-item-main");
      const meta = createElement("div", "follow-up-item-meta");
      meta.append(createElement("span", `follow-up-priority priority-${item.priority}`, item.priority), createElement("span", `follow-up-status status-${state}`, state));
      main.append(meta, createElement("strong", "", item.title), createElement("span", "follow-up-customer", getCustomerName(appData, item.customerId)), createElement("small", "", `Due ${formatDateTime(item.dueAt)}`));
      if (item.notes) main.append(createElement("p", "", item.notes));
      const actions = createElement("div", "follow-up-item-actions");
      if (item.status === "pending") {
        const edit = createElement("button", "text-button", "Edit / reschedule");
        edit.type = "button";
        edit.dataset.editFollowUp = item.id;
        const complete = createElement("button", "text-button", "Mark complete");
        complete.type = "button";
        complete.dataset.completeFollowUp = item.id;
        const cancel = createElement("button", "text-button", "Cancel follow-up");
        cancel.type = "button";
        cancel.dataset.cancelFollowUp = item.id;
        actions.append(edit, complete, cancel);
      }
      card.append(main, actions);
      listRoot.append(card);
    });
  };

  formFields.form.addEventListener("submit", (event) => {
    event.preventDefault();
    const details = getDetailsFromForm(formFields);
    const previous = (appData.followUps || []).map((item) => ({ ...item }));
    const result = editingId ? updateFollowUp(appData, editingId, details) : createFollowUp(appData, details);
    if (!result.saved) {
      formFields.feedback.textContent = result.error;
      formFields.feedback.hidden = false;
      return;
    }
    if (!saveAppData(appData)) {
      appData.followUps = previous;
      formFields.feedback.textContent = "Could not save this follow-up. Your previous records have been restored.";
      formFields.feedback.hidden = false;
      return;
    }
    activityCenter?.record({ title: editingId ? "Customer follow-up updated" : "Customer follow-up scheduled", description: `${details.title} for ${getCustomerName(appData, details.customerId)}.`, kind: "people" });
    resetForm();
    render();
    onDataChange();
  });

  formFields.cancel.addEventListener("click", resetForm);
  listRoot.addEventListener("click", (event) => {
    const editButton = event.target.closest("button[data-edit-follow-up]");
    if (editButton) {
      const item = (appData.followUps || []).find((record) => record.id === editButton.dataset.editFollowUp);
      if (!item) return;
      editingId = item.id;
      formFields.customerSelect.value = item.customerId;
      formFields.titleInput.value = item.title;
      formFields.dateInput.value = toLocalDateTime(item.dueAt);
      formFields.prioritySelect.value = item.priority;
      formFields.notesInput.value = item.notes || "";
      formFields.submit.textContent = "Save changes";
      formFields.cancel.hidden = false;
      formFields.form.scrollIntoView({ behavior: "smooth", block: "start" });
      formFields.titleInput.focus();
      return;
    }
    const completeButton = event.target.closest("button[data-complete-follow-up]");
    const cancelButton = event.target.closest("button[data-cancel-follow-up]");
    const target = completeButton || cancelButton;
    if (!target) return;
    const status = completeButton ? "completed" : "cancelled";
    if (status === "cancelled" && !window.confirm("Cancel this follow-up?")) return;
    const previous = (appData.followUps || []).map((item) => ({ ...item }));
    const result = setFollowUpStatus(appData, target.dataset.completeFollowUp || target.dataset.cancelFollowUp, status);
    if (!result.saved) return;
    if (!saveAppData(appData)) appData.followUps = previous;
    else {
      activityCenter?.record({ title: status === "completed" ? "Customer follow-up completed" : "Customer follow-up cancelled", description: `${result.followUp.title} for ${getCustomerName(appData, result.followUp.customerId)}.`, kind: "people" });
      onDataChange();
    }
    render();
  });

  statusFilter.addEventListener("change", renderList);
  const render = () => { renderMetrics(); renderList(); };
  render();
  return { render };
};

export const renderCustomerFollowUps = (container, customer, appData) => {
  const section = createElement("section", "crm-profile-block crm-customer-follow-ups");
  const items = sortFollowUps((appData.followUps || []).filter((item) => item.customerId === customer.id));
  section.append(createElement("h4", "", `Follow-ups · ${items.length}`));
  if (!items.length) section.append(createElement("p", "crm-empty-list", "No follow-ups are scheduled for this customer."));
  items.slice(0, 5).forEach((item) => {
    const state = getFollowUpState(item);
    const row = createElement("div", "crm-history-item");
    row.append(createElement("strong", "", item.title), createElement("small", "", `${formatDateTime(item.dueAt)} · ${state} · ${item.priority} priority`));
    section.append(row);
  });
  const link = createElement("a", "text-button", "Manage customer follow-ups");
  link.href = "#follow-ups";
  section.append(link);
  container.append(section);
};
