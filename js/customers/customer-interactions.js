const ALLOWED_TYPES = ["call", "email", "meeting", "visit", "message", "other"];

export const validateInteraction = (details) => {
  if (!ALLOWED_TYPES.includes(details.type)) return "Choose a valid interaction type.";
  if (!details.subject || details.subject.length > 100) return "Enter a subject between 1 and 100 characters.";
  if (!details.details || details.details.length > 1000) return "Enter interaction details between 1 and 1,000 characters.";
  const occurredAt = new Date(details.occurredAt);
  if (!details.occurredAt || Number.isNaN(occurredAt.getTime())) return "Enter a valid interaction date and time.";
  return "";
};

const createInteractionId = () => `interaction-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export const sortCustomerInteractions = (interactions = []) => interactions.slice()
  .sort((a, b) => new Date(b.occurredAt) - new Date(a.occurredAt));

export const addCustomerInteraction = (customer, details, now = new Date().toISOString()) => {
  const error = validateInteraction(details);
  if (error) return { saved: false, error };
  customer.interactions ||= [];
  const interaction = {
    id: createInteractionId(),
    type: details.type,
    subject: details.subject.trim(),
    details: details.details.trim(),
    occurredAt: new Date(details.occurredAt).toISOString(),
    createdAt: now
  };
  customer.interactions.push(interaction);
  return { saved: true, interaction };
};

export const updateCustomerInteraction = (customer, interactionId, details) => {
  const error = validateInteraction(details);
  if (error) return { saved: false, error };
  const interaction = (customer.interactions || []).find((item) => item.id === interactionId);
  if (!interaction) return { saved: false, error: "This interaction could not be found." };
  Object.assign(interaction, {
    type: details.type,
    subject: details.subject.trim(),
    details: details.details.trim(),
    occurredAt: new Date(details.occurredAt).toISOString()
  });
  return { saved: true, interaction };
};

export const deleteCustomerInteraction = (customer, interactionId) => {
  const interactions = customer.interactions || [];
  const index = interactions.findIndex((item) => item.id === interactionId);
  if (index === -1) return { deleted: false, error: "This interaction could not be found." };
  const [deleted] = interactions.splice(index, 1);
  return { deleted: true, interaction: deleted };
};

const createElement = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

const toLocalDateTime = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
};

const formatInteractionDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date not recorded" : new Intl.DateTimeFormat("en-NG", {
    day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit"
  }).format(date);
};

export const renderCustomerInteractions = (container, customer, saveAppData, activityCenter) => {
  const section = createElement("section", "crm-profile-block crm-interactions");
  const heading = createElement("div", "crm-interactions-heading");
  heading.append(createElement("h4", "", `Interaction timeline · ${(customer.interactions || []).length}`));
  section.append(heading);

  const form = createElement("form", "crm-interaction-form");
  const typeLabel = createElement("label", "crm-edit-field");
  typeLabel.append(createElement("span", "", "Interaction type"));
  const typeSelect = createElement("select");
  typeSelect.name = "type";
  [["call","Phone call"],["email","Email"],["meeting","Meeting"],["visit","Site visit"],["message","Message"],["other","Other"]]
    .forEach(([value, label]) => {
      const option = createElement("option", "", label);
      option.value = value;
      typeSelect.append(option);
    });
  typeLabel.append(typeSelect);

  const subjectLabel = createElement("label", "crm-edit-field");
  subjectLabel.append(createElement("span", "", "Subject"));
  const subjectInput = createElement("input");
  subjectInput.name = "subject";
  subjectInput.maxLength = 100;
  subjectInput.required = true;
  subjectInput.placeholder = "What was the interaction about?";
  subjectLabel.append(subjectInput);

  const dateLabel = createElement("label", "crm-edit-field");
  dateLabel.append(createElement("span", "", "Date and time"));
  const dateInput = createElement("input");
  dateInput.name = "occurredAt";
  dateInput.type = "datetime-local";
  dateInput.required = true;
  dateInput.value = toLocalDateTime(new Date().toISOString());
  dateLabel.append(dateInput);

  const detailsLabel = createElement("label", "crm-edit-field");
  detailsLabel.append(createElement("span", "", "Interaction details"));
  const detailsInput = createElement("textarea");
  detailsInput.name = "details";
  detailsInput.rows = 3;
  detailsInput.maxLength = 1000;
  detailsInput.required = true;
  detailsInput.placeholder = "Record the important points and agreed next steps.";
  detailsLabel.append(detailsInput);

  const feedback = createElement("p", "crm-form-feedback");
  feedback.hidden = true;
  const actions = createElement("div", "crm-interaction-actions");
  const submit = createElement("button", "button button-secondary", "Add interaction");
  submit.type = "submit";
  const cancel = createElement("button", "text-button", "Cancel edit");
  cancel.type = "button";
  cancel.hidden = true;
  actions.append(submit, cancel);
  form.append(typeLabel, subjectLabel, dateLabel, detailsLabel, feedback, actions);

  let editingId = "";

  const resetForm = () => {
    editingId = "";
    form.reset();
    dateInput.value = toLocalDateTime(new Date().toISOString());
    submit.textContent = "Add interaction";
    cancel.hidden = true;
    feedback.hidden = true;
    feedback.textContent = "";
  };

  const renderItems = () => {
    section.querySelectorAll(".crm-interaction-item, .crm-empty-list").forEach((item) => item.remove());
    const interactions = sortCustomerInteractions(customer.interactions || []);
    if (!interactions.length) {
      section.insertBefore(createElement("p", "crm-empty-list", "No customer interactions have been recorded yet."), form);
      return;
    }
    interactions.forEach((interaction) => {
      const item = createElement("article", "crm-interaction-item");
      const marker = createElement("span", "crm-interaction-marker", interaction.type.slice(0, 1).toUpperCase());
      const content = createElement("div", "crm-interaction-content");
      const meta = createElement("div", "crm-interaction-meta");
      meta.append(createElement("span", "crm-interaction-type", interaction.type), createElement("time", "", formatInteractionDate(interaction.occurredAt)));
      content.append(meta, createElement("strong", "", interaction.subject), createElement("p", "", interaction.details));
      const itemActions = createElement("div", "crm-interaction-item-actions");
      const edit = createElement("button", "text-button", "Edit");
      edit.type = "button";
      edit.dataset.editInteraction = interaction.id;
      const remove = createElement("button", "text-button", "Delete");
      remove.type = "button";
      remove.dataset.deleteInteraction = interaction.id;
      itemActions.append(edit, remove);
      content.append(itemActions);
      item.append(marker, content);
      section.insertBefore(item, form);
    });
  };

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const details = {
      type: typeSelect.value,
      subject: subjectInput.value.trim(),
      details: detailsInput.value.trim(),
      occurredAt: dateInput.value
    };
    const error = validateInteraction(details);
    if (error) {
      feedback.textContent = error;
      feedback.hidden = false;
      return;
    }
    const previous = (customer.interactions || []).map((item) => ({ ...item }));
    const result = editingId
      ? updateCustomerInteraction(customer, editingId, details)
      : addCustomerInteraction(customer, details);
    if (!result.saved) {
      feedback.textContent = result.error;
      feedback.hidden = false;
      return;
    }
    if (!saveAppData()) {
      customer.interactions = previous;
      feedback.textContent = "Could not save this interaction. Your previous records have been restored.";
      feedback.hidden = false;
      renderItems();
      return;
    }
    activityCenter?.record({
      title: editingId ? "Customer interaction updated" : "Customer interaction recorded",
      description: `${details.type} recorded for ${customer.name}: ${details.subject}.`,
      kind: "people"
    });
    resetForm();
    renderItems();
  });

  section.addEventListener("click", (event) => {
    const editButton = event.target.closest("button[data-edit-interaction]");
    if (editButton) {
      const interaction = (customer.interactions || []).find((item) => item.id === editButton.dataset.editInteraction);
      if (!interaction) return;
      editingId = interaction.id;
      typeSelect.value = interaction.type;
      subjectInput.value = interaction.subject;
      detailsInput.value = interaction.details;
      dateInput.value = toLocalDateTime(interaction.occurredAt);
      submit.textContent = "Save interaction";
      cancel.hidden = false;
      feedback.hidden = true;
      subjectInput.focus();
      return;
    }
    const deleteButton = event.target.closest("button[data-delete-interaction]");
    if (!deleteButton || !window.confirm("Delete this customer interaction?")) return;
    const previous = (customer.interactions || []).map((item) => ({ ...item }));
    const result = deleteCustomerInteraction(customer, deleteButton.dataset.deleteInteraction);
    if (!result.deleted) return;
    if (!saveAppData()) customer.interactions = previous;
    else activityCenter?.record({
      title: "Customer interaction deleted",
      description: `${customer.name}'s interaction "${result.interaction.subject}" was deleted.`,
      kind: "people"
    });
    renderItems();
    if (editingId === deleteButton.dataset.deleteInteraction) resetForm();
  });

  cancel.addEventListener("click", resetForm);
  renderItems();
  container.append(section);
};
