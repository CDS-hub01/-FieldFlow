const FEEDBACK_CATEGORIES = ["service_quality", "communication", "timeliness", "value", "overall"];

export const validateCustomerFeedback = (details, appData) => {
  const customer = (appData.customers || []).find((item) => item.id === details.customerId);
  if (!customer) return "Select an existing customer.";
  if (!Number.isInteger(Number(details.rating)) || Number(details.rating) < 1 || Number(details.rating) > 5) return "Choose a rating from 1 to 5.";
  if (!FEEDBACK_CATEGORIES.includes(details.category)) return "Choose a valid feedback category.";
  const comment = String(details.comment || "").trim();
  if (comment.length > 1200) return "Feedback comments must be 1,200 characters or fewer.";
  if (details.jobId && !(appData.jobs || []).some((job) => job.id === details.jobId && job.customerId === customer.id && job.status === "completed")) {
    return "Choose a completed job belonging to this customer.";
  }
  return "";
};

export const createCustomerFeedback = (appData, details, now = new Date().toISOString()) => {
  const error = validateCustomerFeedback(details, appData);
  if (error) return { saved: false, error };
  appData.customerFeedback ||= [];
  const record = {
    id: `feedback-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    customerId: details.customerId,
    jobId: details.jobId || "",
    rating: Number(details.rating),
    category: details.category,
    comment: String(details.comment || "").trim(),
    createdAt: now,
    updatedAt: now
  };
  appData.customerFeedback.push(record);
  return { saved: true, feedback: record };
};

export const updateCustomerFeedback = (appData, feedbackId, details, now = new Date().toISOString()) => {
  const error = validateCustomerFeedback(details, appData);
  if (error) return { saved: false, error };
  const record = (appData.customerFeedback || []).find((item) => item.id === feedbackId);
  if (!record) return { saved: false, error: "This feedback record could not be found." };
  Object.assign(record, {
    customerId: details.customerId,
    jobId: details.jobId || "",
    rating: Number(details.rating),
    category: details.category,
    comment: String(details.comment || "").trim(),
    updatedAt: now
  });
  return { saved: true, feedback: record };
};

export const deleteCustomerFeedback = (appData, feedbackId) => {
  const records = appData.customerFeedback || [];
  const index = records.findIndex((item) => item.id === feedbackId);
  if (index < 0) return { deleted: false, error: "This feedback record could not be found." };
  return { deleted: true, feedback: records.splice(index, 1)[0] };
};

export const getCustomerFeedbackMetrics = (records = []) => ({
  count: records.length,
  averageRating: records.length ? Math.round((records.reduce((sum, item) => sum + item.rating, 0) / records.length) * 10) / 10 : 0,
  positive: records.filter((item) => item.rating >= 4).length,
  needsAttention: records.filter((item) => item.rating <= 2).length
});

const element = (tag, className = "", text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
const categoryLabel = (value) => ({
  service_quality: "Service quality", communication: "Communication",
  timeliness: "Timeliness", value: "Value for money", overall: "Overall experience"
}[value] || "Other");
const dateLabel = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", year: "numeric" }).format(date);
};

export const renderCustomerFeedback = (container, customer, appData, saveAppData, activityCenter = null) => {
  const section = element("section", "crm-profile-block crm-feedback");
  const records = (appData.customerFeedback || []).filter((item) => item.customerId === customer.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const metrics = getCustomerFeedbackMetrics(records);
  section.append(element("h4", "", `Customer feedback · ${metrics.count}`));
  const summary = element("div", "feedback-summary");
  summary.append(element("strong", "", metrics.count ? `${metrics.averageRating}/5 average rating` : "No ratings yet"),
    element("small", "", `${metrics.positive} positive · ${metrics.needsAttention} need attention`));
  section.append(summary);

  records.forEach((record) => {
    const row = element("article", "feedback-record");
    const header = element("div", "feedback-record-header");
    header.append(element("strong", "", `${"★".repeat(record.rating)}${"☆".repeat(5 - record.rating)} · ${categoryLabel(record.category)}`),
      element("time", "", dateLabel(record.createdAt)));
    row.append(header);
    if (record.comment) row.append(element("p", "", record.comment));
    if (record.jobId) row.append(element("small", "", `Linked job: ${record.jobId}`));
    const actions = element("div", "feedback-actions");
    const edit = element("button", "text-button", "Edit");
    edit.type = "button"; edit.dataset.editFeedback = record.id;
    const remove = element("button", "text-button", "Delete");
    remove.type = "button"; remove.dataset.deleteFeedback = record.id;
    actions.append(edit, remove); row.append(actions); section.append(row);
  });

  const form = element("form", "feedback-form");
  const heading = element("h5", "", "Record customer feedback");
  const ratingLabel = element("label", "crm-edit-field");
  ratingLabel.append(element("span", "", "Satisfaction rating"));
  const rating = element("select"); rating.name = "rating"; rating.required = true;
  for (let score = 5; score >= 1; score--) {
    const option = element("option", "", `${score} / 5 ${"★".repeat(score)}`);
    option.value = String(score); rating.append(option);
  }
  ratingLabel.append(rating);
  const category = element("select"); category.name = "category"; category.required = true;
  [["overall","Overall experience"],["service_quality","Service quality"],["communication","Communication"],["timeliness","Timeliness"],["value","Value for money"]].forEach(([value,label]) => {
    const option = element("option", "", label); option.value = value; category.append(option);
  });
  const categoryLabelField = element("label", "crm-edit-field");
  categoryLabelField.append(element("span", "", "Feedback category"), category);
  const job = element("select"); job.name = "jobId";
  const noJob = element("option", "", "Not linked to a specific job"); noJob.value = ""; job.append(noJob);
  (appData.jobs || []).filter((item) => item.customerId === customer.id && item.status === "completed").forEach((item) => {
    const option = element("option", "", `${item.id} · ${item.title}`); option.value = item.id; job.append(option);
  });
  const jobLabel = element("label", "crm-edit-field");
  jobLabel.append(element("span", "", "Completed service (optional)"), job);
  const commentLabel = element("label", "crm-edit-field");
  commentLabel.append(element("span", "", "Customer comments (optional)"));
  const comment = element("textarea"); comment.name = "comment"; comment.rows = 3; comment.maxLength = 1200;
  comment.placeholder = "Capture what the customer said and any context.";
  commentLabel.append(comment);
  const feedback = element("p", "crm-form-feedback"); feedback.hidden = true;
  const submit = element("button", "button button-secondary", "Save feedback"); submit.type = "submit";
  const cancel = element("button", "text-button", "Cancel edit"); cancel.type = "button"; cancel.hidden = true;
  const actions = element("div", "feedback-form-actions"); actions.append(submit, cancel);
  form.append(heading, ratingLabel, categoryLabelField, jobLabel, commentLabel, feedback, actions);
  let editingId = "";

  const reset = () => {
    editingId = ""; form.reset(); submit.textContent = "Save feedback";
    cancel.hidden = true; feedback.hidden = true;
  };
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const details = { customerId: customer.id, rating: Number(rating.value), category: category.value, jobId: job.value, comment: comment.value };
    const error = validateCustomerFeedback(details, appData);
    if (error) { feedback.textContent = error; feedback.hidden = false; return; }
    const previous = (appData.customerFeedback || []).map((item) => ({ ...item }));
    const result = editingId ? updateCustomerFeedback(appData, editingId, details) : createCustomerFeedback(appData, details);
    if (!result.saved) { feedback.textContent = result.error; feedback.hidden = false; return; }
    if (!saveAppData(appData)) {
      appData.customerFeedback = previous;
      feedback.textContent = "Could not save feedback. Your previous records have been restored.";
      feedback.hidden = false;
      return;
    }
    activityCenter?.record({ title: editingId ? "Customer feedback updated" : "Customer feedback recorded",
      description: `${customer.name}: ${details.rating}/5 rating for ${categoryLabel(details.category)}.`, kind: "people" });
    reset();
    const replacement = renderCustomerFeedback;
    replacement(container, customer, appData, saveAppData, activityCenter);
    section.replaceWith(container.lastElementChild);
  });
  form.addEventListener("click", (event) => {
    const editButton = event.target.closest("[data-edit-feedback]");
    if (editButton) {
      const record = records.find((item) => item.id === editButton.dataset.editFeedback);
      if (!record) return;
      editingId = record.id; rating.value = String(record.rating); category.value = record.category;
      job.value = record.jobId || ""; comment.value = record.comment || "";
      submit.textContent = "Update feedback"; cancel.hidden = false; comment.focus();
      return;
    }
    const deleteButton = event.target.closest("[data-delete-feedback]");
    if (!deleteButton || !window.confirm("Delete this customer feedback record?")) return;
    const previous = (appData.customerFeedback || []).map((item) => ({ ...item }));
    const result = deleteCustomerFeedback(appData, deleteButton.dataset.deleteFeedback);
    if (!result.deleted) return;
    if (!saveAppData(appData)) appData.customerFeedback = previous;
    else activityCenter?.record({ title: "Customer feedback deleted", description: `Feedback removed from ${customer.name}'s profile.`, kind: "people" });
    const replacement = renderCustomerFeedback;
    replacement(container, customer, appData, saveAppData, activityCenter);
    section.replaceWith(container.lastElementChild);
  });
  cancel.addEventListener("click", reset);
  section.append(form);
  container.append(section);
};
