const ACTIVE_STATUSES = new Set(["new", "scheduled", "in-progress"]);

const isWithinRange = (value, startDate, endDate) => {
  if (!value) return false;
  const dateKey = String(value).slice(0, 10);
  return dateKey >= startDate && dateKey <= endDate;
};

const monthKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

const buildMonthRange = (startDate, endDate) => {
  const start = new Date(`${startDate}T12:00:00`);
  const end = new Date(`${endDate}T12:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) return [];

  const months = [];
  const cursor = new Date(start.getFullYear(), start.getMonth(), 1);
  const finalMonth = new Date(end.getFullYear(), end.getMonth(), 1);

  while (cursor <= finalMonth && months.length < 24) {
    months.push({
      key: monthKey(cursor),
      label: new Intl.DateTimeFormat("en-NG", { month: "short", year: "2-digit" }).format(cursor),
      collected: 0,
      procurementSpend: 0
    });
    cursor.setMonth(cursor.getMonth() + 1);
  }
  return months;
};

export const calculateBusinessIntelligence = (appData, startDate, endDate) => {
  const months = buildMonthRange(startDate, endDate);
  const monthLookup = new Map(months.map((month) => [month.key, month]));
  const payments = (appData.payments || []).filter((payment) => isWithinRange(payment.paidAt, startDate, endDate));
  const procurementReceipts = (appData.inventoryMovements || []).filter((movement) => (
    movement.type === "receipt"
    && movement.purchaseOrderId
    && isWithinRange(movement.createdAt, startDate, endDate)
  ));
  const issues = (appData.inventoryMovements || []).filter((movement) => (
    movement.type === "issue" && isWithinRange(movement.createdAt, startDate, endDate)
  ));

  payments.forEach((payment) => {
    const month = monthLookup.get(String(payment.paidAt).slice(0, 7));
    if (month) month.collected += payment.amount;
  });

  procurementReceipts.forEach((movement) => {
    const month = monthLookup.get(String(movement.createdAt).slice(0, 7));
    if (month) month.procurementSpend += movement.quantity * (movement.unitCost || 0);
  });

  const inventoryItems = appData.inventoryItems || [];
  const lowStockItems = inventoryItems.filter((item) => item.onHand <= item.reorderLevel);
  const stockValue = inventoryItems.reduce((sum, item) => sum + item.onHand * item.unitCost, 0);
  const partsIssued = issues.reduce((sum, movement) => sum + movement.quantity, 0);
  const issueCost = issues.reduce((sum, movement) => {
    const item = inventoryItems.find((record) => record.id === movement.itemId);
    return sum + movement.quantity * (item?.unitCost || 0);
  }, 0);
  const procurementSpend = procurementReceipts.reduce((sum, movement) => sum + movement.quantity * (movement.unitCost || 0), 0);
  const collected = payments.reduce((sum, payment) => sum + payment.amount, 0);

  const completedJobs = (appData.jobs || []).filter((job) => (
    job.status === "completed"
    && job.completedAt
    && job.createdAt
    && isWithinRange(job.completedAt, startDate, endDate)
  ));
  const completionDurations = completedJobs
    .map((job) => (new Date(job.completedAt) - new Date(job.createdAt)) / 3600000)
    .filter((hours) => Number.isFinite(hours) && hours >= 0);
  const averageCompletionHours = completionDurations.length
    ? Math.round((completionDurations.reduce((sum, hours) => sum + hours, 0) / completionDurations.length) * 10) / 10
    : null;

  const openPurchaseOrders = (appData.purchaseOrders || []).filter((order) => ["ordered", "partially-received"].includes(order.status));
  const openOrderValue = openPurchaseOrders.reduce((sum, order) => (
    sum + order.lines.reduce((lineTotal, line) => lineTotal + (line.quantity - line.receivedQuantity) * line.unitCost, 0)
  ), 0);

  return {
    months,
    collected,
    procurementSpend,
    stockValue,
    lowStockCount: lowStockItems.length,
    lowStockItems,
    partsIssued,
    issueCost,
    averageCompletionHours,
    completedJobsMeasured: completionDurations.length,
    openPurchaseOrders: openPurchaseOrders.length,
    openOrderValue,
    activeInventoryItems: inventoryItems.filter((item) => item.onHand > 0).length
  };
};

export const calculateTechnicianDurations = (jobs, technicianId) => {
  const durations = jobs.filter((job) => (
    job.technicianId === technicianId
    && job.status === "completed"
    && job.createdAt
    && job.completedAt
  )).map((job) => (new Date(job.completedAt) - new Date(job.createdAt)) / 3600000)
    .filter((hours) => Number.isFinite(hours) && hours >= 0);

  return durations.length
    ? Math.round((durations.reduce((sum, hours) => sum + hours, 0) / durations.length) * 10) / 10
    : null;
};
