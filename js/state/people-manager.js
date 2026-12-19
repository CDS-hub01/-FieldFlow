import { createPerson, deletePerson, updatePerson, validatePerson } from "./people.js";
import { saveAppData } from "./storage.js";

export const initializePeopleManager = (appData, refreshDashboard, activityCenter) => {
  const dialog = document.getElementById("person-dialog");
  const form = document.getElementById("person-form");
  const dialogTitle = document.getElementById("person-dialog-title");
  const dialogEyebrow = document.getElementById("person-dialog-eyebrow");
  const dialogDescription = document.getElementById("person-dialog-description");
  const personIdInput = document.getElementById("person-id");
  const nameInput = document.getElementById("person-name");
  const emailInput = document.getElementById("person-email");
  const phoneInput = document.getElementById("person-phone");
  const specialtyInput = document.getElementById("person-specialty");
  const specialtyField = document.getElementById("person-specialty-field");
  const feedback = document.getElementById("person-form-feedback");
  const saveButton = document.getElementById("save-person-button");
  const customerSearch = document.getElementById("customer-search");
  const technicianSearch = document.getElementById("technician-search");
  const customerSort = document.getElementById("customer-sort");
  const technicianSort = document.getElementById("technician-sort");
  let activeType = "technician";

  const showFeedback = (message, isError = false) => {
    feedback.textContent = message;
    feedback.hidden = !message;
    feedback.classList.toggle("is-error", isError);
  };

  const getCollection = (type) => type === "technician" ? appData.technicians : appData.customers;

  const openCreateDialog = (type) => {
    activeType = type;
    form.reset();
    personIdInput.value = "";
    specialtyField.hidden = type !== "technician";
    specialtyInput.required = type === "technician";
    dialogEyebrow.textContent = type === "technician" ? "FIELD TEAM" : "CUSTOMER DIRECTORY";
    dialogTitle.textContent = type === "technician" ? "Add technician" : "Add customer";
    dialogDescription.textContent = type === "technician"
      ? "Add contact details and specialty for your team member."
      : "Add contact details for a customer requesting service.";
    saveButton.textContent = "Save record";
    showFeedback("");
    dialog.showModal();
    nameInput.focus();
  };

  const openEditDialog = (type, personId) => {
    const person = getCollection(type).find((record) => record.id === personId);
    if (!person) return;

    openCreateDialog(type);
    personIdInput.value = person.id;
    dialogTitle.textContent = type === "technician" ? "Edit technician" : "Edit customer";
    saveButton.textContent = "Save changes";
    nameInput.value = person.name;
    emailInput.value = person.email || "";
    phoneInput.value = person.phone || "";
    specialtyInput.value = person.specialty || "";
  };

  const readForm = () => ({
    name: nameInput.value.trim(),
    email: emailInput.value.trim(),
    phone: phoneInput.value.trim(),
    specialty: specialtyInput.value.trim()
  });

  const saveRecord = (event) => {
    event.preventDefault();
    const details = readForm();
    const validationMessage = validatePerson(details, activeType);

    if (validationMessage) {
      showFeedback(validationMessage, true);
      return;
    }

    const previousRecords = getCollection(activeType).map((record) => ({ ...record }));
    const personId = personIdInput.value;
    const existingPerson = personId ? getCollection(activeType).find((record) => record.id === personId) : null;
    const previousName = existingPerson?.name || "";
    const actionLabel = personId ? "updated" : "added";

    if (personId) updatePerson(appData, activeType, personId, details);
    else createPerson(appData, activeType, details);

    if (!saveAppData(appData)) {
      const collection = getCollection(activeType);
      collection.splice(0, collection.length, ...previousRecords);
      refreshDashboard();
      showFeedback("Could not save this record. Check browser storage and try again.", true);
      return;
    }

    refreshDashboard();
    applyCustomerSearch();
    applyTechnicianSearch();
    activityCenter?.record({ title: `${activeType === "technician" ? "Technician" : "Customer"} ${actionLabel}`, description: existingPerson ? `${previousName} updated to ${details.name}.` : `${details.name} added to the directory.`, kind: "people" });
    dialog.close();
  };

  document.getElementById("add-technician-button").addEventListener("click", () => openCreateDialog("technician"));
  document.getElementById("add-customer-button").addEventListener("click", () => openCreateDialog("customer"));
  document.getElementById("close-person-dialog").addEventListener("click", () => dialog.close());
  document.getElementById("cancel-person-form").addEventListener("click", () => dialog.close());
  form.addEventListener("submit", saveRecord);

  document.addEventListener("click", (event) => {
    const actionButton = event.target.closest("button[data-person-action]");
    if (!actionButton) return;

    const { personAction, personType, personId } = actionButton.dataset;
    if (personAction === "edit") {
      openEditDialog(personType, personId);
      return;
    }

    const person = getCollection(personType).find((record) => record.id === personId);
    if (!person || !window.confirm(`Delete ${person.name}?`)) return;

    const collection = getCollection(personType);
    const previousRecords = collection.map((record) => ({ ...record }));
    const result = deletePerson(appData, personType, personId);
    if (!result.deleted) {
      window.alert(result.reason);
      return;
    }

    if (!saveAppData(appData)) {
      collection.splice(0, collection.length, ...previousRecords);
      window.alert("Could not save this change. The record has been restored.");
      return;
    }
    refreshDashboard();
    applyCustomerSearch();
    applyTechnicianSearch();
    activityCenter?.record({ title: `${personType === "technician" ? "Technician" : "Customer"} deleted`, description: `${person.name} removed from the directory.`, kind: "people" });
  });

  const sortDirectoryRows = (containerSelector, sortKey, secondaryKey = "") => {
    const container = document.querySelector(containerSelector);
    const rows = [...container.querySelectorAll(":scope > .customer-row, :scope > .technician-row")];
    rows.sort((first, second) => {
      const firstValue = first.dataset[sortKey] || "";
      const secondValue = second.dataset[sortKey] || "";
      const primary = sortKey === "personSortDate" ? secondValue.localeCompare(firstValue) : firstValue.localeCompare(secondValue);
      return primary || (secondaryKey ? first.dataset[secondaryKey].localeCompare(second.dataset[secondaryKey]) : 0);
    });
    rows.forEach((row) => container.append(row));
  };

  const applyCustomerSearch = () => {
    const query = customerSearch.value.trim().toLowerCase();
    document.querySelectorAll(".customer-row").forEach((row) => {
      row.hidden = !row.dataset.personName.includes(query);
    });
    sortDirectoryRows('[data-dashboard="customer-list"]', customerSort.value === "name" ? "personSortName" : "personSortDate");
  };

  const applyTechnicianSearch = () => {
    const query = technicianSearch.value.trim().toLowerCase();
    document.querySelectorAll(".technician-row").forEach((row) => {
      row.hidden = !row.dataset.personName.includes(query);
    });
    sortDirectoryRows('[data-dashboard="technician-list"]', technicianSort.value === "specialty" ? "personSortSpecialty" : "personSortName");
  };

  customerSearch.addEventListener("input", applyCustomerSearch);
  technicianSearch.addEventListener("input", applyTechnicianSearch);
  customerSort.addEventListener("change", applyCustomerSearch);
  technicianSort.addEventListener("change", applyTechnicianSearch);
  applyCustomerSearch();
  applyTechnicianSearch();

  dialog.addEventListener("close", () => {
    form.reset();
    personIdInput.value = "";
    showFeedback("");
  });
};
