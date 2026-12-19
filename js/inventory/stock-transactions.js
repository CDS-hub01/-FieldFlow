const createId = () => `movement-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.floor(Math.random() * 100000)}`}`;

// Validate every requested part before changing any stock balance.
export const prepareServiceStockDeduction = (appData, materials, jobId, reportId, now) => {
  const requestedByItem = new Map();

  materials.filter((material) => material.inventoryItemId).forEach((line) => {
    const currentQuantity = requestedByItem.get(line.inventoryItemId) || 0;
    requestedByItem.set(line.inventoryItemId, currentQuantity + line.quantity);
  });

  const deductions = [];
  for (const [itemId, quantity] of requestedByItem) {
    const item = appData.inventoryItems.find((record) => record.id === itemId);
    if (!item) return { error: "A selected inventory item no longer exists. Refresh the report and choose it again." };
    if (!Number.isSafeInteger(quantity) || quantity < 1) return { error: `Enter a valid combined quantity for ${item.name}.` };
    if (item.onHand < quantity) return { error: `Insufficient stock for ${item.name}. Available: ${item.onHand} ${item.unit}; required across this report: ${quantity}.` };
    deductions.push({ item, quantity });
  }

  const movements = deductions.map(({ item, quantity }) => ({
    id: createId(),
    itemId: item.id,
    type: "issue",
    quantity,
    balanceAfter: item.onHand - quantity,
    reason: `Service report ${reportId}`,
    jobId,
    serviceReportId: reportId,
    createdAt: now
  }));

  return { movements };
};

// Apply only a fully validated deduction plan. The caller persists all app data once.
export const applyServiceStockDeduction = (appData, movements, now) => {
  movements.forEach((movement) => {
    const item = appData.inventoryItems.find((record) => record.id === movement.itemId);
    item.onHand = movement.balanceAfter;
    item.updatedAt = now;
    appData.inventoryMovements.unshift(movement);
  });
};
