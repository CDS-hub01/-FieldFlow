import { saveAppData } from "../state/storage.js";

const createId = (prefix) => `${prefix}-${window.crypto?.randomUUID?.() || `${Date.now()}-${Math.floor(Math.random() * 100000)}`}`;
const formatCurrency = (value) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(value);
const formatDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Not set" : new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", year: "numeric" }).format(date);
};
const escapeText = (value) => String(value ?? "");

export const getReorderRecommendations = (items) => items
  .filter((item) => item.onHand <= item.reorderLevel)
  .map((item) => ({ ...item, recommendedQuantity: Math.max(1, item.reorderLevel * 2 - item.onHand) }))
  .sort((a, b) => (a.onHand - a.reorderLevel) - (b.onHand - b.reorderLevel));

export const applyPurchaseOrderReceipt = (appData, orderId, receipts, now = new Date().toISOString()) => {
  const order = appData.purchaseOrders.find((record) => record.id === orderId);
  if (!order || !Array.isArray(receipts) || !receipts.length || receipts.some((receipt) => !receipt)) {
    return { success: false, message: "Purchase order or receipt quantities were not found." };
  }

  const receiptItemIds = receipts.map((receipt) => receipt.itemId);
  if (new Set(receiptItemIds).size !== receiptItemIds.length) {
    return { success: false, message: "Each purchase-order item can only be received once per submission." };
  }

  const plannedReceipts = receipts.map((receipt) => {
    const line = order.lines.find((record) => record.itemId === receipt.itemId);
    const item = appData.inventoryItems.find((record) => record.id === receipt.itemId);
    const quantity = receipt.quantity;
    if (!line || !item || !Number.isSafeInteger(quantity) || quantity < 0 || quantity > line.quantity - line.receivedQuantity) return null;
    const nextQuantity = item.onHand + quantity;
    const previousValue = item.onHand * item.unitCost;
    const receivedValue = quantity * line.unitCost;
    if (!Number.isSafeInteger(nextQuantity) || !Number.isSafeInteger(previousValue) || !Number.isSafeInteger(receivedValue) || !Number.isSafeInteger(previousValue + receivedValue)) return null;
    return { line, item, quantity, nextQuantity, previousValue, receivedValue };
  });

  if (plannedReceipts.some((receipt) => !receipt) || !plannedReceipts.some((receipt) => receipt.quantity > 0)) {
    return { success: false, message: "Enter at least one received quantity within the remaining order amount and valid stock limits." };
  }

  plannedReceipts.filter((receipt) => receipt.quantity > 0).forEach(({ line, item, quantity, nextQuantity, previousValue, receivedValue }) => {
    item.onHand = nextQuantity;
    item.unitCost = nextQuantity > 0 ? Math.round((previousValue + receivedValue) / nextQuantity) : line.unitCost;
    item.updatedAt = now;
    line.receivedQuantity += quantity;
    appData.inventoryMovements.unshift({
      id: createId("movement"), itemId: item.id, type: "receipt", quantity,
      balanceAfter: nextQuantity, reason: "Purchase order receipt", jobId: "",
      purchaseOrderId: order.id, supplierId: order.supplierId, unitCost: line.unitCost, createdAt: now
    });
  });

  const orderedUnits = order.lines.reduce((sum, line) => sum + line.quantity, 0);
  const receivedUnits = order.lines.reduce((sum, line) => sum + line.receivedQuantity, 0);
  order.status = receivedUnits === orderedUnits ? "received" : "partially-received";
  order.lastReceivedAt = now;
  return { success: true, status: order.status, receivedUnits, orderedUnits };
};

export const getProcurementMetrics = (appData, now = new Date()) => {
  const month = now.getMonth();
  const year = now.getFullYear();
  const receivedThisMonth = appData.inventoryMovements.filter((movement) => {
    if (movement.type !== "receipt" || !movement.purchaseOrderId) return false;
    const createdAt = new Date(movement.createdAt);
    return createdAt.getMonth() === month && createdAt.getFullYear() === year;
  });
  const openOrders = appData.purchaseOrders.filter((order) => ["ordered", "partially-received"].includes(order.status));
  return {
    monthlySpend: receivedThisMonth.reduce((sum, movement) => sum + movement.quantity * (movement.unitCost || 0), 0),
    openOrders: openOrders.length,
    receivedUnits: receivedThisMonth.reduce((sum, movement) => sum + movement.quantity, 0),
    reorderCount: getReorderRecommendations(appData.inventoryItems).length
  };
};

export const initializeProcurement = (appData, activityCenter, refreshApplicationViews) => {
  const supplierForm = document.getElementById("supplier-form");
  const supplierList = document.getElementById("supplier-list");
  const supplierNameInput = document.getElementById("supplier-name");
  const supplierContactInput = document.getElementById("supplier-contact");
  const supplierEmailInput = document.getElementById("supplier-email");
  const supplierPhoneInput = document.getElementById("supplier-phone");
  const supplierAddressInput = document.getElementById("supplier-address");
  const supplierStatus = document.getElementById("supplier-status");
  const orderForm = document.getElementById("purchase-order-form");
  const orderSupplierSelect = document.getElementById("purchase-order-supplier");
  const orderExpectedInput = document.getElementById("purchase-order-expected");
  const orderNotesInput = document.getElementById("purchase-order-notes");
  const orderItemSelect = document.getElementById("purchase-order-item");
  const orderQuantityInput = document.getElementById("purchase-order-quantity");
  const orderCostInput = document.getElementById("purchase-order-cost");
  const addLineButton = document.getElementById("add-purchase-order-line");
  const draftLineList = document.getElementById("purchase-order-draft-lines");
  const orderStatus = document.getElementById("purchase-order-status");
  const orderList = document.getElementById("purchase-order-list");
  const receivingDialog = document.getElementById("purchase-order-receiving-dialog");
  const receivingForm = document.getElementById("purchase-order-receiving-form");
  const receivingFields = document.getElementById("purchase-order-receiving-fields");
  const receivingTitle = document.getElementById("purchase-order-receiving-title");
  const analyticsSpend = document.getElementById("procurement-summary-spend");
  const analyticsOrders = document.getElementById("procurement-summary-orders");
  const analyticsUnits = document.getElementById("procurement-summary-units");
  const analyticsReorders = document.getElementById("procurement-summary-reorders");
  const recommendationList = document.getElementById("procurement-recommendation-list");
  let draftLines = [];
  let receivingOrderId = "";

  if (!Array.isArray(appData.suppliers)) appData.suppliers = [];
  if (!Array.isArray(appData.purchaseOrders)) appData.purchaseOrders = [];

  const createElement = (tag, className, content) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (content !== undefined) element.textContent = escapeText(content);
    return element;
  };

  const setMessage = (element, message, isError = false) => {
    element.textContent = message;
    element.classList.toggle("is-error", isError);
  };

  const renderSupplierOptions = () => {
    const selectedId = orderSupplierSelect.value;
    orderSupplierSelect.replaceChildren(createElement("option", "", "Choose a supplier"));
    appData.suppliers.slice().sort((a, b) => a.name.localeCompare(b.name)).forEach((supplier) => {
      const option = createElement("option", "", supplier.name);
      option.value = supplier.id;
      orderSupplierSelect.append(option);
    });
    orderSupplierSelect.value = appData.suppliers.some((supplier) => supplier.id === selectedId) ? selectedId : "";
    orderForm.querySelector("button[type='submit']").disabled = appData.suppliers.length === 0 || draftLines.length === 0;
  };

  const renderItemOptions = () => {
    const selectedId = orderItemSelect.value;
    orderItemSelect.replaceChildren(createElement("option", "", "Choose a catalogue item"));
    appData.inventoryItems.slice().sort((a, b) => a.name.localeCompare(b.name)).forEach((item) => {
      const option = createElement("option", "", `${item.name} · ${item.sku}`);
      option.value = item.id;
      orderItemSelect.append(option);
    });
    orderItemSelect.value = appData.inventoryItems.some((item) => item.id === selectedId) ? selectedId : "";
  };

  const renderDraftLines = () => {
    draftLineList.replaceChildren();
    if (!draftLines.length) {
      draftLineList.append(createElement("p", "procurement-empty", "Add catalogue items to build this purchase order."));
    }
    draftLines.forEach((line, index) => {
      const row = createElement("div", "purchase-order-draft-row");
      const details = createElement("div", "procurement-line-detail");
      details.append(createElement("strong", "", line.name), createElement("small", "", `${line.quantity} ${line.unit} × ${formatCurrency(line.unitCost)}`));
      const removeButton = createElement("button", "procurement-remove-line", "Remove");
      removeButton.type = "button";
      removeButton.dataset.lineIndex = String(index);
      removeButton.title = `Remove ${line.name} from this order`;
      row.append(details, createElement("strong", "", formatCurrency(line.quantity * line.unitCost)), removeButton);
      draftLineList.append(row);
    });
    renderSupplierOptions();
  };

  const renderSuppliers = () => {
    supplierList.replaceChildren();
    if (!appData.suppliers.length) {
      supplierList.append(createElement("p", "procurement-empty", "No suppliers yet. Add a supplier to start creating purchase orders."));
      return;
    }
    appData.suppliers.slice().sort((a, b) => a.name.localeCompare(b.name)).forEach((supplier) => {
      const supplierOrders = appData.purchaseOrders.filter((order) => order.supplierId === supplier.id);
      const receivedSpend = appData.inventoryMovements
        .filter((movement) => movement.supplierId === supplier.id && movement.purchaseOrderId)
        .reduce((sum, movement) => sum + movement.quantity * (movement.unitCost || 0), 0);
      const card = createElement("article", "supplier-card");
      const detail = createElement("div", "supplier-card-detail");
      detail.append(createElement("strong", "", supplier.name), createElement("small", "", [supplier.contact, supplier.email, supplier.phone].filter(Boolean).join(" · ") || "No contact details"));
      card.append(detail, createElement("span", "supplier-card-meta", `${supplierOrders.length} orders`), createElement("strong", "supplier-card-spend", formatCurrency(receivedSpend)));
      supplierList.append(card);
    });
  };

  const getOrderTotals = (order) => order.lines.reduce((totals, line) => ({
    ordered: totals.ordered + line.quantity,
    received: totals.received + line.receivedQuantity,
    value: totals.value + line.quantity * line.unitCost
  }), { ordered: 0, received: 0, value: 0 });

  const renderOrders = () => {
    orderList.replaceChildren();
    const orders = appData.purchaseOrders.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    if (!orders.length) {
      orderList.append(createElement("p", "procurement-empty", "Purchase orders will appear here after you create one."));
      return;
    }
    orders.forEach((order) => {
      const supplier = appData.suppliers.find((record) => record.id === order.supplierId);
      const totals = getOrderTotals(order);
      const card = createElement("article", "purchase-order-card");
      const heading = createElement("div", "purchase-order-card-heading");
      const identity = createElement("div", "purchase-order-identity");
      const orderMeta = [supplier ? supplier.name : "Archived supplier", `Created ${formatDate(order.createdAt)}`, order.expectedAt ? `Due ${formatDate(order.expectedAt)}` : "No expected date"].join(" · ");
      identity.append(createElement("strong", "", order.number), createElement("small", "", orderMeta));
      if (order.notes) identity.append(createElement("small", "", order.notes));
      const status = createElement("span", `purchase-order-status is-${order.status}`, order.status.replaceAll("-", " "));
      heading.append(identity, status);
      const lines = createElement("div", "purchase-order-lines");
      order.lines.forEach((line) => {
        const lineRow = createElement("div", "purchase-order-line");
        lineRow.append(createElement("span", "", `${line.name} · ${line.sku}`), createElement("small", "", `${line.receivedQuantity}/${line.quantity} ${line.unit} received`));
        lines.append(lineRow);
      });
      const footer = createElement("div", "purchase-order-card-footer");
      footer.append(createElement("span", "", `${totals.received} of ${totals.ordered} units received`), createElement("strong", "", formatCurrency(totals.value)));
      card.append(heading, lines, footer);
      if (["ordered", "partially-received"].includes(order.status)) {
        const receiveButton = createElement("button", "button button-secondary procurement-receive-button", "Receive stock");
        receiveButton.type = "button";
        receiveButton.dataset.orderId = order.id;
        card.append(receiveButton);
      }
      orderList.append(card);
    });
  };

  const renderRecommendations = () => {
    recommendationList.replaceChildren();
    const recommendations = getReorderRecommendations(appData.inventoryItems);
    if (!recommendations.length) {
      recommendationList.append(createElement("p", "procurement-empty", "All catalogue items are above their reorder levels."));
      return;
    }
    recommendations.forEach((item) => {
      const row = createElement("article", "procurement-recommendation");
      const detail = createElement("div", "procurement-line-detail");
      detail.append(createElement("strong", "", item.name), createElement("small", "", `${item.onHand} ${item.unit} on hand · reorder level ${item.reorderLevel}`));
      const action = createElement("button", "procurement-reorder-button", `Add ${item.recommendedQuantity}`);
      action.type = "button";
      action.dataset.itemId = item.id;
      action.dataset.quantity = String(item.recommendedQuantity);
      row.append(detail, action);
      recommendationList.append(row);
    });
  };

  const renderAnalytics = () => {
    const metrics = getProcurementMetrics(appData);
    analyticsSpend.textContent = formatCurrency(metrics.monthlySpend);
    analyticsOrders.textContent = String(metrics.openOrders);
    analyticsUnits.textContent = String(metrics.receivedUnits);
    analyticsReorders.textContent = String(metrics.reorderCount);
  };

  const render = () => {
    renderSupplierOptions();
    renderItemOptions();
    renderDraftLines();
    renderSuppliers();
    renderOrders();
    renderRecommendations();
    renderAnalytics();
  };

  const saveTransaction = (previousState, title, description) => {
    if (!saveAppData(appData)) {
      appData.inventoryItems = previousState.inventoryItems;
      appData.inventoryMovements = previousState.inventoryMovements;
      appData.suppliers = previousState.suppliers;
      appData.purchaseOrders = previousState.purchaseOrders;
      render();
      return false;
    }
    activityCenter?.record({ title, description, kind: "inventory", notify: true });
    render();
    refreshApplicationViews?.();
    return true;
  };

  const snapshot = () => ({
    inventoryItems: appData.inventoryItems.map((item) => ({ ...item })),
    inventoryMovements: appData.inventoryMovements.map((movement) => ({ ...movement })),
    suppliers: appData.suppliers.map((supplier) => ({ ...supplier })),
    purchaseOrders: appData.purchaseOrders.map((order) => ({ ...order, lines: order.lines.map((line) => ({ ...line })) }))
  });

  supplierForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = supplierNameInput.value.trim();
    const email = supplierEmailInput.value.trim().toLowerCase();
    if (!name || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
      setMessage(supplierStatus, "Enter a supplier name and a valid email address, if provided.", true);
      return;
    }
    if (email && appData.suppliers.some((supplier) => supplier.email?.toLowerCase() === email)) {
      setMessage(supplierStatus, "That supplier email is already in the directory.", true);
      return;
    }
    const previousState = snapshot();
    const supplier = {
      id: createId("supplier"), name, contact: supplierContactInput.value.trim(), email,
      phone: supplierPhoneInput.value.trim(), address: supplierAddressInput.value.trim(),
      createdAt: new Date().toISOString()
    };
    appData.suppliers.push(supplier);
    if (saveTransaction(previousState, "Supplier added", `${name} was added to the supplier directory.`)) {
      supplierForm.reset();
      setMessage(supplierStatus, `${name} was saved.`);
    } else setMessage(supplierStatus, "The supplier could not be saved. Previous data was restored.", true);
  });

  orderItemSelect.addEventListener("change", () => {
    const item = appData.inventoryItems.find((record) => record.id === orderItemSelect.value);
    if (item) orderCostInput.value = String(item.unitCost);
  });

  addLineButton.addEventListener("click", () => {
    const item = appData.inventoryItems.find((record) => record.id === orderItemSelect.value);
    const quantity = Number(orderQuantityInput.value);
    const unitCost = Number(orderCostInput.value);
    if (!item || !Number.isSafeInteger(quantity) || quantity < 1 || !Number.isSafeInteger(unitCost) || unitCost < 0 || !Number.isSafeInteger(quantity * unitCost)) {
      setMessage(orderStatus, "Choose an item and enter a positive whole quantity and valid unit cost.", true);
      return;
    }
    if (draftLines.some((line) => line.itemId === item.id)) {
      setMessage(orderStatus, "That item is already in this order. Remove it first if you need to change its quantity or cost.", true);
      return;
    }
    draftLines.push({ itemId: item.id, sku: item.sku, name: item.name, unit: item.unit, quantity, receivedQuantity: 0, unitCost });
    orderItemSelect.value = "";
    orderQuantityInput.value = "1";
    orderCostInput.value = "0";
    setMessage(orderStatus, "Item added to the purchase order.");
    renderDraftLines();
  });

  draftLineList.addEventListener("click", (event) => {
    const removeButton = event.target.closest("button[data-line-index]");
    if (!removeButton) return;
    draftLines.splice(Number(removeButton.dataset.lineIndex), 1);
    renderDraftLines();
  });

  recommendationList.addEventListener("click", (event) => {
    const action = event.target.closest("button[data-item-id]");
    if (!action) return;
    const item = appData.inventoryItems.find((record) => record.id === action.dataset.itemId);
    if (!item) return;
    if (draftLines.some((line) => line.itemId === item.id)) {
      setMessage(orderStatus, `${item.name} is already in the current draft.`, true);
      return;
    }
    draftLines.push({ itemId: item.id, sku: item.sku, name: item.name, unit: item.unit, quantity: Number(action.dataset.quantity), receivedQuantity: 0, unitCost: item.unitCost });
    renderDraftLines();
    document.getElementById("purchase-order-form").scrollIntoView({ block: "center" });
    setMessage(orderStatus, `${item.name} was added using the suggested reorder quantity. Select a supplier before creating the order.`);
  });

  orderForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const supplier = appData.suppliers.find((record) => record.id === orderSupplierSelect.value);
    if (!supplier || !draftLines.length) {
      setMessage(orderStatus, "Choose a supplier and add at least one catalogue item.", true);
      return;
    }
    const previousState = snapshot();
    const now = new Date().toISOString();
    const year = new Date(now).getFullYear();
    const sequence = appData.purchaseOrders.filter((order) => order.number?.startsWith(`PO-${year}-`)).length + 1;
    const orderValue = draftLines.reduce((sum, line) => sum + line.quantity * line.unitCost, 0);
    if (!Number.isSafeInteger(orderValue)) {
      setMessage(orderStatus, "The purchase order total is too large to store safely. Reduce the quantity or unit cost.", true);
      return;
    }
    const order = {
      id: createId("purchase-order"), number: `PO-${year}-${String(sequence).padStart(4, "0")}`,
      supplierId: supplier.id, status: "ordered", createdAt: now,
      expectedAt: orderExpectedInput.value || "", notes: orderNotesInput.value.trim(),
      lines: draftLines.map((line) => ({ ...line }))
    };
    appData.purchaseOrders.unshift(order);
    if (saveTransaction(previousState, "Purchase order created", `${order.number} was placed with ${supplier.name} for ${formatCurrency(getOrderTotals(order).value)}.`)) {
      draftLines = [];
      orderForm.reset();
      render();
      setMessage(orderStatus, `${order.number} was created. Receive stock when the supplier delivers.`);
    } else setMessage(orderStatus, "The purchase order could not be saved. Previous data was restored.", true);
  });

  const openReceivingDialog = (orderId) => {
    const order = appData.purchaseOrders.find((record) => record.id === orderId);
    if (!order) return;
    receivingOrderId = order.id;
    receivingTitle.textContent = `Receive ${order.number}`;
    receivingFields.replaceChildren();
    order.lines.filter((line) => line.receivedQuantity < line.quantity).forEach((line) => {
      const remaining = line.quantity - line.receivedQuantity;
      const label = createElement("label", "form-field receiving-line");
      const caption = createElement("span", "", `${line.name} · ${remaining} ${line.unit} remaining`);
      const input = document.createElement("input");
      input.type = "number";
      input.min = "0";
      input.max = String(remaining);
      input.step = "1";
      input.value = "0";
      input.dataset.itemId = line.itemId;
      input.required = true;
      label.append(caption, input);
      receivingFields.append(label);
    });
    receivingDialog.showModal();
  };

  orderList.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-order-id]");
    if (button) openReceivingDialog(button.dataset.orderId);
  });

  receivingForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const order = appData.purchaseOrders.find((record) => record.id === receivingOrderId);
    if (!order) return;
    const inputs = [...receivingFields.querySelectorAll("input[data-item-id]")];
    const receipts = inputs.map((input) => ({ itemId: input.dataset.itemId, quantity: Number(input.value) }));
    if (!receipts.some((receipt) => receipt.quantity > 0) || receipts.some((receipt, index) => !Number.isSafeInteger(receipt.quantity) || receipt.quantity < 0 || receipt.quantity > Number(inputs[index].max))) {
      setMessage(orderStatus, "Enter at least one received quantity within the remaining order amount.", true);
      return;
    }
    const previousState = snapshot();
    const receiptResult = applyPurchaseOrderReceipt(appData, order.id, receipts);
    if (!receiptResult.success) {
      setMessage(orderStatus, receiptResult.message, true);
      return;
    }
    if (saveTransaction(previousState, "Purchase order stock received", `${order.number}: ${receiptResult.receivedUnits} of ${receiptResult.orderedUnits} units received.`)) {
      receivingDialog.close();
      receivingForm.reset();
      setMessage(orderStatus, `${order.number} receipt was saved and inventory balances were updated.`);
    } else setMessage(orderStatus, "The receipt could not be saved. Stock, movements and order quantities were restored.", true);
  });

  document.getElementById("close-purchase-order-receiving").addEventListener("click", () => receivingDialog.close());
  document.getElementById("cancel-purchase-order-receiving").addEventListener("click", () => receivingDialog.close());

  render();
  return { render };
};
