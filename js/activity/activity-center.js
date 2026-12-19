const ACTIVITY_STORAGE_KEY = "fieldflow.activity-state";
const MAX_ACTIVITY_ITEMS = 100;
const MAX_NOTIFICATIONS = 50;

const readState = () => {
  try {
    const storedValue = window.localStorage.getItem(ACTIVITY_STORAGE_KEY);
    if (!storedValue) return { activities: [], notifications: [] };
    const parsed = JSON.parse(storedValue);
    const activities = Array.isArray(parsed.activities) ? parsed.activities : [];
    const notifications = Array.isArray(parsed.notifications) ? parsed.notifications : [];
    return {
      activities: activities.filter((item) => item && typeof item.id === "string" && typeof item.title === "string" && typeof item.createdAt === "string").slice(0, MAX_ACTIVITY_ITEMS),
      notifications: notifications.filter((item) => item && typeof item.id === "string" && typeof item.title === "string" && typeof item.createdAt === "string" && typeof item.read === "boolean").slice(0, MAX_NOTIFICATIONS)
    };
  } catch {
    return { activities: [], notifications: [] };
  }
};

const createId = () => window.crypto?.randomUUID?.() || `event-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
const formatTimestamp = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown date";
  return new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }).format(date);
};

export const initializeActivityCenter = () => {
  const notificationToggle = document.getElementById("notification-toggle");
  const notificationPanel = document.getElementById("notification-panel");
  const notificationList = document.getElementById("notification-list");
  const notificationCount = document.getElementById("notification-count");
  const markAllReadButton = document.getElementById("mark-all-notifications-read");
  const activityList = document.querySelector("[data-activity-list]");
  const state = readState();

  const saveState = () => {
    try {
      window.localStorage.setItem(ACTIVITY_STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch {
      return false;
    }
  };

  const createElement = (tagName, className, text) => {
    const element = document.createElement(tagName);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  };

  const renderNotifications = () => {
    const unreadCount = state.notifications.filter((item) => !item.read).length;
    notificationCount.textContent = unreadCount > 9 ? "9+" : String(unreadCount);
    notificationCount.hidden = unreadCount === 0;
    notificationList.replaceChildren();

    if (!state.notifications.length) {
      notificationList.append(createElement("p", "notification-empty", "You're all caught up. New operational updates will appear here."));
      return;
    }

    state.notifications.slice(0, 12).forEach((item) => {
      const row = createElement("button", `notification-item${item.read ? " is-read" : " is-unread"}`);
      row.type = "button";
      row.dataset.notificationId = item.id;
      const copy = createElement("span", "notification-item-copy");
      copy.append(createElement("strong", "", item.title), createElement("small", "", item.description));
      row.append(copy, createElement("time", "", formatTimestamp(item.createdAt)));
      notificationList.append(row);
    });
  };

  const renderActivity = () => {
    activityList.replaceChildren();
    if (!state.activities.length) {
      activityList.append(createElement("p", "activity-empty", "No activity recorded yet. Successful changes will appear here."));
      return;
    }

    state.activities.slice(0, 12).forEach((item) => {
      const row = createElement("article", "activity-entry");
      const marker = createElement("span", `activity-marker activity-marker-${item.kind || "general"}`);
      const copy = createElement("div", "activity-entry-copy");
      copy.append(createElement("strong", "", item.title), createElement("p", "", item.description));
      row.append(marker, copy, createElement("time", "", formatTimestamp(item.createdAt)));
      activityList.append(row);
    });
  };

  const render = () => {
    renderNotifications();
    renderActivity();
  };

  const record = ({ title, description, kind = "general", notify = false }) => {
    const createdAt = new Date().toISOString();
    const activity = { id: createId(), title, description, kind, createdAt };
    state.activities.unshift(activity);
    state.activities = state.activities.slice(0, MAX_ACTIVITY_ITEMS);

    if (notify) {
      state.notifications.unshift({ id: activity.id, title, description, createdAt, read: false });
      state.notifications = state.notifications.slice(0, MAX_NOTIFICATIONS);
    }

    saveState();
    render();
    return activity;
  };

  notificationToggle.addEventListener("click", () => {
    const isOpen = notificationPanel.hidden;
    notificationPanel.hidden = !isOpen;
  });

  markAllReadButton.addEventListener("click", () => {
    state.notifications.forEach((item) => { item.read = true; });
    saveState();
    renderNotifications();
  });

  notificationList.addEventListener("click", (event) => {
    const itemButton = event.target.closest("button[data-notification-id]");
    if (!itemButton) return;
    const notification = state.notifications.find((item) => item.id === itemButton.dataset.notificationId);
    if (!notification) return;
    notification.read = true;
    saveState();
    renderNotifications();
  });

  document.addEventListener("pointerdown", (event) => {
    if (!notificationPanel.hidden && !notificationPanel.contains(event.target) && !notificationToggle.contains(event.target)) {
      notificationPanel.hidden = true;
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !notificationPanel.hidden) {
      notificationPanel.hidden = true;
      notificationToggle.focus();
    }
  });

  render();
  return { record, render };
};
