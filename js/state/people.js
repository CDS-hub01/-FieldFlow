const normalizeContact = (value) => value.trim();

const isValidEmail = (value) => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const isValidPhone = (value) => !value || /^[+\d()\s.-]{7,24}$/.test(value);

export const validatePerson = (person, type) => {
  if (!person.name || person.name.length > 80) return "Enter a name between 1 and 80 characters.";
  if (!isValidEmail(person.email)) return "Enter a valid email address.";
  if (!isValidPhone(person.phone)) return "Enter a valid phone number.";
  if (type === "technician" && (!person.specialty || person.specialty.length > 50)) {
    return "Enter a specialty between 1 and 50 characters.";
  }
  return "";
};

const getNextId = (records, prefix) => {
  const highestNumber = records.reduce((highest, record) => {
    const number = Number(record.id.replace(`${prefix}-`, ""));
    return Number.isFinite(number) ? Math.max(highest, number) : highest;
  }, 0);
  return `${prefix}-${highestNumber + 1}`;
};

export const createPerson = (appData, type, details) => {
  const collection = type === "technician" ? appData.technicians : appData.customers;
  const prefix = type === "technician" ? "tech" : "customer";
  const record = {
    id: getNextId(collection, prefix),
    name: normalizeContact(details.name),
    email: normalizeContact(details.email),
    phone: normalizeContact(details.phone),
    createdAt: new Date().toISOString()
  };

  if (type === "customer") {
    record.address = { street: "", city: "", state: "", postalCode: "", country: "Nigeria" };
    record.serviceLocations = [];
    record.notes = [];
    record.interactions = [];
    record.accountStatus = "active";
  }

  if (type === "technician") record.specialty = normalizeContact(details.specialty);
  collection.unshift(record);
  return record;
};

export const updatePerson = (appData, type, personId, details) => {
  const collection = type === "technician" ? appData.technicians : appData.customers;
  const record = collection.find((person) => person.id === personId);
  if (!record) return false;

  Object.assign(record, {
    name: normalizeContact(details.name),
    email: normalizeContact(details.email),
    phone: normalizeContact(details.phone)
  });
  if (type === "technician") record.specialty = normalizeContact(details.specialty);
  return true;
};

export const deletePerson = (appData, type, personId) => {
  const isReferenced = type === "technician"
    ? appData.jobs.some((job) => job.technicianId === personId)
    : appData.jobs.some((job) => job.customerId === personId)
      || (appData.invoices || []).some((invoice) => invoice.customerId === personId);

  if (isReferenced) return { deleted: false, reason: "This record is linked to existing jobs or invoices. Preserve those records so their history remains connected." };

  const collection = type === "technician" ? appData.technicians : appData.customers;
  const index = collection.findIndex((person) => person.id === personId);
  if (index === -1) return { deleted: false, reason: "This record could not be found." };

  collection.splice(index, 1);
  return { deleted: true, reason: "" };
};
