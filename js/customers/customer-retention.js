const DAY_MS = 24 * 60 * 60 * 1000;

const validDate = (value) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
};

export const getCustomerRetentionInsights = (appData, now = new Date(), inactiveAfterDays = 90, opportunityAfterDays = 60) => {
  const customers = appData.customers || [];
  const jobs = appData.jobs || [];
  const activeCustomers = customers.filter((customer) => customer.accountStatus !== "archived");
  const rows = activeCustomers.map((customer) => {
    const customerJobs = jobs.filter((job) => job.customerId === customer.id);
    const completedJobs = customerJobs.filter((job) => job.status === "completed");
    const serviceDates = completedJobs.map((job) => validDate(job.completedAt || job.scheduledAt || job.createdAt)).filter(Boolean);
    const latestService = serviceDates.length ? new Date(Math.max(...serviceDates.map((date) => date.getTime()))) : null;
    const daysSinceService = latestService ? Math.max(0, Math.floor((now.getTime() - latestService.getTime()) / DAY_MS)) : null;
    const repeat = completedJobs.length >= 2;
    const inactive = !latestService || daysSinceService >= inactiveAfterDays;
    const repeatOpportunity = repeat && daysSinceService !== null && daysSinceService >= opportunityAfterDays;
    return { customer, jobCount: customerJobs.length, completedJobCount: completedJobs.length, latestService, daysSinceService, repeat, inactive, repeatOpportunity };
  });
  return {
    total: activeCustomers.length,
    repeatCustomers: rows.filter((row) => row.repeat).length,
    inactiveCustomers: rows.filter((row) => row.inactive).length,
    repeatOpportunities: rows.filter((row) => row.repeatOpportunity).length,
    rows: rows.sort((a, b) => (b.daysSinceService ?? Infinity) - (a.daysSinceService ?? Infinity))
  };
};

const node = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

export const renderCustomerRetention = (container, appData, now = new Date()) => {
  const insights = getCustomerRetentionInsights(appData, now);
  const section = node("section", "crm-retention");
  section.append(node("h3", "", "Customer retention intelligence"));
  section.append(node("p", "crm-retention-intro", "Service-history indicators to help prioritise customer outreach. Inactivity is based on 90 days without a completed service."));
  const metrics = node("div", "crm-retention-metrics");
  [
    ["Repeat customers", insights.repeatCustomers],
    ["Inactive customers", insights.inactiveCustomers],
    ["Repeat-service opportunities", insights.repeatOpportunities]
  ].forEach(([label, value]) => {
    const card = node("article", "crm-retention-card");
    card.append(node("span", "", label), node("strong", "", String(value)));
    metrics.append(card);
  });
  section.append(metrics);
  const list = node("div", "crm-retention-list");
  list.append(node("h4", "", "Customers to review"));
  const candidates = insights.rows.filter((row) => row.inactive || row.repeatOpportunity).slice(0, 8);
  if (!candidates.length) list.append(node("p", "crm-empty-list", "No customers currently meet the retention review criteria."));
  candidates.forEach((row) => {
    const item = node("article", "crm-retention-item");
    const copy = node("div", "crm-retention-copy");
    copy.append(node("strong", "", row.customer.name));
    copy.append(node("small", "", row.daysSinceService === null ? "No completed service recorded" : `Last completed service ${row.daysSinceService} days ago`));
    const tags = node("div", "crm-retention-tags");
    if (row.repeatOpportunity) tags.append(node("span", "crm-retention-tag", "Repeat-service opportunity"));
    if (row.inactive) tags.append(node("span", "crm-retention-tag is-inactive", "Inactive"));
    item.append(copy, tags);
    list.append(item);
  });
  section.append(list);
  container.replaceChildren(section);
  return insights;
};
