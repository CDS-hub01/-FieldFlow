import { loadAppData, loadTheme, saveAppData, saveTheme } from "./state/storage.js";
import { renderDashboard } from "./ui/dashboard.js";
import { initializeJobManager } from "./state/jobs.js";
import { initializePeopleManager } from "./state/people-manager.js";
import { initializeScheduleManager } from "./state/schedule.js";
import { initializeReports } from "./reports/reports.js";
import { initializeInvoices } from "./invoices/invoices.js";
import { initializeProfiles } from "./profiles/profiles.js";
import { initializeGlobalSearch } from "./global-search.js";
import { initializeActivityCenter } from "./activity/activity-center.js";
import { initializeDispatch } from "./dispatch/dispatch.js";
import { initializeServiceRecords } from "./service/service-records.js";
import { initializeInventory } from "./inventory/inventory.js";
import { initializeProcurement } from "./inventory/procurement.js";
import { initializeOperationalAutomation } from "./automation/operational-automation.js";
import { initializeCustomerCRM } from "./customers/customer-directory.js";
import { initializeFollowUps } from "./customers/follow-ups.js";

// Keep DOM references together so the event layer stays easy to audit.
const sidebar = document.querySelector(".sidebar");
const navigation = document.querySelector(".primary-nav");
const themeToggle = document.getElementById("theme-toggle");
const themeToggleIcon = document.getElementById("theme-toggle-icon");
const themeToggleLabel = document.getElementById("theme-toggle-label");
const menuToggle = document.querySelector(".menu-toggle");
const dateChip = document.querySelector('[data-dashboard="topbar-date"]');
const weekdayLabel = document.querySelector('[data-dashboard="weekday-label"]');
const pageTitle = document.getElementById("page-title");
const appData = loadAppData();
const activityCenter = initializeActivityCenter();
let activeTheme = loadTheme();

const closeMobileMenu = () => {
  sidebar.classList.remove("is-open");
  menuToggle.classList.remove("is-active");
  menuToggle.title = "Open navigation";
};

const openMobileMenu = () => {
  sidebar.classList.add("is-open");
  menuToggle.classList.add("is-active");
  menuToggle.title = "Close navigation";
};

const updateActiveNavigation = () => {
  const currentHash = window.location.hash || "#overview";
  document.querySelectorAll(".nav-link").forEach((link) => {
    link.classList.toggle("is-active", link.getAttribute("href") === currentHash);
  });
};

const applyTheme = (theme) => {
  activeTheme = theme;
  document.documentElement.dataset.theme = theme;
  const nextThemeIsLight = theme === "dark";
  themeToggleLabel.textContent = nextThemeIsLight ? "Switch to light mode" : "Switch to dark mode";
  themeToggleIcon.classList.toggle("fa-sun", nextThemeIsLight);
  themeToggleIcon.classList.toggle("fa-moon", !nextThemeIsLight);
  themeToggle.title = themeToggleLabel.textContent;
  saveTheme(theme);
};

const updateDateAndGreeting = () => {
  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const formattedDate = new Intl.DateTimeFormat("en-NG", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  }).format(now);

  pageTitle.firstChild.textContent = `${greeting}, Alex `;
  dateChip.textContent = formattedDate;
  weekdayLabel.textContent = `${new Intl.DateTimeFormat("en-NG", { weekday: "long" }).format(now).toUpperCase()} OPERATIONS`;
};

menuToggle.addEventListener("click", () => {
  if (sidebar.classList.contains("is-open")) {
    closeMobileMenu();
    return;
  }

  openMobileMenu();
});

sidebar.addEventListener("click", (event) => {
  if (event.target.closest("a")) closeMobileMenu();
});

document.addEventListener("pointerdown", (event) => {
  const clickedInsideSidebar = sidebar.contains(event.target);
  const clickedMenuButton = menuToggle.contains(event.target);

  if (sidebar.classList.contains("is-open") && !clickedInsideSidebar && !clickedMenuButton) {
    closeMobileMenu();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeMobileMenu();
});

window.addEventListener("resize", () => {
  if (window.innerWidth > 700) closeMobileMenu();
});

window.addEventListener("hashchange", updateActiveNavigation);
themeToggle.addEventListener("click", () => {
  applyTheme(activeTheme === "light" ? "dark" : "light");
});

applyTheme(activeTheme);
updateActiveNavigation();
updateDateAndGreeting();
renderDashboard(appData);
let refreshSchedule = () => {};
let refreshDispatch = () => {};
let refreshServiceRecords = () => {};
let refreshReports = () => {};
let refreshInventory = () => {};
let refreshProcurement = () => {};
let refreshAutomation = () => {};
let refreshCustomerCRM = () => {};
let refreshFollowUps = () => {};
const refreshApplicationViews = () => {
  renderDashboard(appData);
  refreshSchedule();
  refreshDispatch();
  refreshServiceRecords();
  refreshReports();
  refreshInventory();
  refreshProcurement();
  refreshAutomation();
  refreshCustomerCRM();
  refreshFollowUps();
};
const jobManager = initializeJobManager(appData, refreshApplicationViews, activityCenter);
const customerCRM = initializeCustomerCRM(appData, saveAppData, activityCenter);
refreshCustomerCRM = customerCRM.render;
const followUps = initializeFollowUps(appData, saveAppData, activityCenter, () => refreshCustomerCRM());
refreshFollowUps = followUps.render;
initializePeopleManager(appData, refreshApplicationViews, activityCenter);
const scheduleManager = initializeScheduleManager(appData, jobManager.openEditDialog, refreshApplicationViews);
refreshSchedule = scheduleManager.renderAppointments;
const dispatchManager = initializeDispatch(appData, activityCenter, refreshApplicationViews);
refreshDispatch = dispatchManager.render;
const serviceRecordsManager = initializeServiceRecords(appData, activityCenter, refreshApplicationViews);
refreshServiceRecords = serviceRecordsManager.render;
const reportsManager = initializeReports(appData);
refreshReports = reportsManager.render;
initializeInvoices(appData, refreshReports, activityCenter);
initializeProfiles(appData);
initializeGlobalSearch(appData);
const inventoryManager = initializeInventory(appData, activityCenter, refreshApplicationViews);
refreshInventory = inventoryManager.render;
const procurementManager = initializeProcurement(appData, activityCenter, refreshApplicationViews);
refreshProcurement = procurementManager.render;
const automationManager = initializeOperationalAutomation(appData, activityCenter);
refreshAutomation = automationManager.render;
saveAppData(appData);
