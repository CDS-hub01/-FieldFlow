import { saveAppData } from "../state/storage.js";

const createId = (prefix) => `${prefix}-${window.crypto?.randomUUID?.() || `${Date.now()}-${Math.floor(Math.random() * 100000)}`}`;
const formatCurrency = (value) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(value);
const formatDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown date" : new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }).format(date);
};

export const initializeInventory = (appData, activityCenter, refreshApplicationViews) => {
  const itemForm = document.getElementById("inventory-item-form");
  const movementForm = document.getElementById("inventory-movement-form");
  const itemList = document.getElementById("inventory-item-list");
  const movementList = document.getElementById("inventory-movement-list");
  const searchInput = document.getElementById("inventory-search");
  const categoryFilter = document.getElementById("inventory-category-filter");
  const movementItemSelect = document.getElementById("movement-item-select");
  const movementTypeSelect = document.getElementById("movement-type");
  const movementQuantityLabel = document.getElementById("movement-quantity-label");
  const statusMessage = document.getElementById("inventory-status");
  const itemDialog = document.getElementById("inventory-item-dialog");
  const openItemDialogButton = document.getElementById("open-inventory-item-dialog");
  const closeItemDialogButton = document.getElementById("close-inventory-item-dialog");
  const cancelItemDialogButton = document.getElementById("cancel-inventory-item-dialog");
  const itemNameInput = document.getElementById("inventory-item-name");
  const itemSkuInput = document.getElementById("inventory-item-sku");
  const itemCategoryInput = document.getElementById("inventory-item-category");
  const itemUnitInput = document.getElementById("inventory-item-unit");
  const itemQuantityInput = document.getElementById("inventory-item-quantity");
  const itemReorderInput = document.getElementById("inventory-item-reorder");
  const itemCostInput = document.getElementById("inventory-item-cost");
  const movementReasonInput = document.getElementById("movement-reason");
  const movementJobInput = document.getElementById("movement-job");
  const movementQuantityInput = document.getElementById("movement-quantity");

  if (!Array.isArray(appData.inventoryItems)) appData.inventoryItems = [];
  if (!Array.isArray(appData.inventoryMovements)) appData.inventoryMovements = [];

  const createElement = (tag, className, content) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (content !== undefined) element.textContent = content;
    return element;
  };

  const setStatus = (message, isError = false) => {
    statusMessage.textContent = message;
    statusMessage.classList.toggle("is-error", isError);
  };

  const renderSummary = () => {
    const totalUnits = appData.inventoryItems.reduce((sum, item) => sum + item.onHand, 0);
    const stockValue = appData.inventoryItems.reduce((sum, item) => sum + item.onHand * item.unitCost, 0);
    const lowStockCount = appData.inventoryItems.filter((item) => item.onHand <= item.reorderLevel).length;
    document.getElementById("inventory-summary-items").textContent = String(appData.inventoryItems.length);
    document.getElementById("inventory-summary-units").textContent = String(totalUnits);
    document.getElementById("inventory-summary-value").textContent = formatCurrency(stockValue);
    document.getElementById("inventory-summary-low").textContent = String(lowStockCount);
  };

  const renderCategoryFilter = () => {
    const currentValue = categoryFilter.value;
    const categories = [...new Set(appData.inventoryItems.map((item) => item.category).filter(Boolean))].sort();
    categoryFilter.replaceChildren(createElement("option", "", "All categories"));
    categories.forEach((category) => {
      const option = createElement("option", "", category);
      option.value = category;
      categoryFilter.append(option);
    });
    categoryFilter.value = categories.includes(currentValue) ? currentValue : "";
  };

  const renderItemOptions = () => {
    const selectedId = movementItemSelect.value;
    movementItemSelect.replaceChildren(createElement("option", "", "Choose a part"));
    appData.inventoryItems.slice().sort((a, b) => a.name.localeCompare(b.name)).forEach((item) => {
      const option = createElement("option", "", `${item.name} · ${item.sku} · ${item.onHand} ${item.unit}`);
      option.value = item.id;
      movementItemSelect.append(option);
    });
    movementItemSelect.value = appData.inventoryItems.some((item) => item.id === selectedId) ? selectedId : "";
  };

  const renderItems = () => {
    const query = searchInput.value.trim().toLowerCase();
    const category = categoryFilter.value;
    const items = appData.inventoryItems.filter((item) => (
      (!query || `${item.name} ${item.sku} ${item.category}`.toLowerCase().includes(query))
      && (!category || item.category === category)
    )).sort((a, b) => a.name.localeCompare(b.name));
    itemList.replaceChildren();
    if (!items.length) {
      itemList.append(createElement("p", "inventory-empty", appData.inventoryItems.length ? "No parts match those filters." : "Your parts catalogue is empty. Add your first stock item to begin tracking inventory."));
      return;
    }
    items.forEach((item) => {
      const row = createElement("article", "inventory-item-row");
      const identity = createElement("div", "inventory-item-identity");
      identity.append(createElement("strong", "", item.name), createElement("small", "", `${item.sku} · ${item.category}`));
      const stock = createElement("div", "inventory-item-stock");
      const isLow = item.onHand <= item.reorderLevel;
      stock.append(createElement("strong", "", `${item.onHand} ${item.unit}`), createElement("small", isLow ? "inventory-low-label" : "", `Reorder at ${item.reorderLevel}`));
      const cost = createElement("div", "inventory-item-cost");
      cost.append(createElement("strong", "", formatCurrency(item.unitCost)), createElement("small", "", "Unit cost"));
      row.append(identity, stock, cost, createElement("span", `inventory-stock-status${isLow ? " is-low" : " is-healthy"}`, isLow ? "Low stock" : "In stock"));
      itemList.append(row);
    });
  };

  const renderMovements = () => {
    movementList.replaceChildren();
    const movements = appData.inventoryMovements.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 12);
    if (!movements.length) {
      movementList.append(createElement("p", "inventory-empty", "Stock receipts, issues and adjustments will appear here."));
      return;
    }
    movements.forEach((movement) => {
      const part = appData.inventoryItems.find((item) => item.id === movement.itemId);
      const purchaseOrder = movement.purchaseOrderId ? appData.purchaseOrders?.find((order) => order.id === movement.purchaseOrderId) : null;
      const supplier = movement.supplierId ? appData.suppliers?.find((record) => record.id === movement.supplierId) : null;
      const row = createElement("article", "inventory-movement-row");
      const detail = createElement("div", "inventory-movement-detail");
      const references = [movement.reason, movement.jobId ? `Job ${movement.jobId}` : "", purchaseOrder ? purchaseOrder.number : "", supplier ? supplier.name : ""].filter(Boolean).join(" · ");
      detail.append(createElement("strong", "", part ? part.name : "Archived inventory item"), createElement("small", "", references));
      const quantity = movement.type === "receipt" ? `+${movement.quantity}` : movement.type === "issue" ? `-${movement.quantity}` : `Set to ${movement.quantity}`;
      row.append(detail, createElement("strong", `inventory-movement-quantity is-${movement.type}`, quantity), createElement("time", "", formatDate(movement.createdAt)));
      movementList.append(row);
    });
  };

  const render = () => {
    renderSummary();
    renderCategoryFilter();
    renderItemOptions();
    renderItems();
    renderMovements();
    movementForm.querySelector("button[type='submit']").disabled = appData.inventoryItems.length === 0;
  };

  const commitTransaction = (previousItems, previousMovements, title, description) => {
    if (!saveAppData(appData)) {
      appData.inventoryItems = previousItems;
      appData.inventoryMovements = previousMovements;
      render();
      setStatus("The change could not be saved. Previous stock values have been restored.", true);
      return false;
    }
    activityCenter?.record({ title, description, kind: "inventory", notify: true });
    setStatus(title);
    render();
    refreshApplicationViews?.();
    return true;
  };

  openItemDialogButton.addEventListener("click", () => itemDialog.showModal());
  closeItemDialogButton.addEventListener("click", () => itemDialog.close());
  cancelItemDialogButton.addEventListener("click", () => itemDialog.close());

  itemForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = itemNameInput.value.trim();
    const sku = itemSkuInput.value.trim().toUpperCase();
    const category = itemCategoryInput.value.trim();
    const unit = itemUnitInput.value.trim();
    const openingStock = Number(itemQuantityInput.value);
    const reorderLevel = Number(itemReorderInput.value);
    const unitCost = Number(itemCostInput.value);
    if (!name || !sku || !category || !unit || !Number.isSafeInteger(openingStock) || openingStock < 0 || !Number.isSafeInteger(reorderLevel) || reorderLevel < 0 || !Number.isSafeInteger(unitCost) || unitCost < 0) {
      setStatus("Check the part details. Stock, reorder level and unit cost must be valid whole numbers.", true);
      return;
    }
    if (appData.inventoryItems.some((item) => item.sku.toLowerCase() === sku.toLowerCase())) {
      setStatus("That SKU already exists. Each catalogue item needs a unique SKU.", true);
      return;
    }
    const previousItems = appData.inventoryItems.map((item) => ({ ...item }));
    const previousMovements = appData.inventoryMovements.map((movement) => ({ ...movement }));
    const now = new Date().toISOString();
    const item = { id: createId("part"), sku, name, category, unit, onHand: openingStock, reorderLevel, unitCost, createdAt: now, updatedAt: now };
    appData.inventoryItems.push(item);
    if (openingStock > 0) appData.inventoryMovements.unshift({ id: createId("movement"), itemId: item.id, type: "receipt", quantity: openingStock, balanceAfter: openingStock, reason: "Opening stock", jobId: "", createdAt: now });
    if (commitTransaction(previousItems, previousMovements, "Inventory item created", `${name} was added with ${openingStock} ${unit} in opening stock.`)) {
      itemForm.reset();
      itemDialog.close();
    }
  });

  movementTypeSelect.addEventListener("change", () => {
    movementQuantityLabel.textContent = movementTypeSelect.value === "adjustment" ? "New stock count" : "Quantity";
    movementQuantityInput.min = movementTypeSelect.value === "adjustment" ? "0" : "1";
  });

  movementForm.addEventListener("reset", () => {
    movementQuantityLabel.textContent = "Quantity";
    movementQuantityInput.min = "1";
  });

  movementForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const item = appData.inventoryItems.find((record) => record.id === movementItemSelect.value);
    const type = movementTypeSelect.value;
    const quantity = Number(movementQuantityInput.value);
    const reason = movementReasonInput.value.trim();
    const jobId = movementJobInput.value.trim();
    if (!item || !reason || !Number.isSafeInteger(quantity) || quantity < (type === "adjustment" ? 0 : 1)) {
      setStatus("Choose a part, enter a valid quantity and provide a reason.", true);
      return;
    }
    const previousStock = item.onHand;
    const nextStock = type === "receipt" ? previousStock + quantity : type === "issue" ? previousStock - quantity : quantity;
    if (!Number.isSafeInteger(nextStock) || nextStock < 0) {
      setStatus("This issue would make stock negative. Check the available quantity.", true);
      return;
    }
    const previousItems = appData.inventoryItems.map((record) => ({ ...record }));
    const previousMovements = appData.inventoryMovements.map((record) => ({ ...record }));
    const now = new Date().toISOString();
    item.onHand = nextStock;
    item.updatedAt = now;
    appData.inventoryMovements.unshift({ id: createId("movement"), itemId: item.id, type, quantity, balanceAfter: nextStock, reason, jobId, createdAt: now });
    const title = type === "receipt" ? "Stock received" : type === "issue" ? "Stock issued" : "Stock adjusted";
    if (commitTransaction(previousItems, previousMovements, title, `${item.name}: ${previousStock} to ${nextStock} ${item.unit}. ${reason}`)) movementForm.reset();
  });

  searchInput.addEventListener("input", renderItems);
  categoryFilter.addEventListener("change", renderItems);
  render();
  return { render };
};
