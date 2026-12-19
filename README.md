# FieldFlow

FieldFlow is a frontend portfolio project for a field service operations dashboard. It demonstrates how a service team can review job volume, today's visits, technician workloads, and customer activity in one workspace.

## Current milestone

The dashboard is connected to a structured browser-only demo data model. Its visible operational figures and lists are rendered from the same job, technician, and customer records.

### Features

- Responsive dashboard layout for desktop, tablet, and mobile.
- Mobile hamburger navigation that closes on navigation selection, outside click, and Escape, without a page overlay.
- Light and dark themes with a saved browser preference.
- Dynamic job totals, in-progress jobs, completed jobs, unassigned jobs, due-today jobs, and urgent job counts.
- Seven-day scheduled-visit chart calculated from job schedule dates.
- Today's schedule sorted by visit time.
- Recent jobs table with customer, technician, schedule, priority, and status.
- Technician workload and availability summaries.
- Recent customer list with service request counts.
- Customer profiles with contact details, service history, invoice totals, recorded payment history, and outstanding balances.
- Advanced customer profiles with structured addresses, multiple service locations, internal notes, and account status.
- Customer interaction timeline with calls, emails, meetings, site visits, messages, editing and deletion.
- Customer retention intelligence using completed-service history to identify repeat customers, inactive accounts and repeat-service opportunities.
- Technician profiles with assigned jobs, completed jobs, active workload, and completion-rate metrics.
- Relative demo dates so the dashboard remains relevant when opened on a different day.
- Defensive localStorage handling and a schema-version check for demo data.
- Empty states for lists that contain no records.
- Job management with create, edit, delete, search, and status filtering.
- Job form validation for titles, categories, customer references, technician references, status, priority, and schedule dates.
- Job changes saved to browser storage and reflected in dashboard metrics and operational lists.
- Reports workspace with date-range filtering, job outcome breakdowns, service category summaries, technician workload, and CSV export.
- Estimated service-value reporting using clearly labelled illustrative NGN category rates, not actual collected revenue.
- Invoice creation from completed jobs, with unique invoice references, line items, issue dates, due dates, and printable invoice previews.
- Partial and full payment recording, outstanding-balance calculations, overdue status, invoice search and filtering, and invoice CSV export.
- Reports include recorded demo payments collected and outstanding balances from invoices issued in the selected period.
- Confirmation before a job is permanently deleted from the local demo data.
- Global search across jobs, customers, and technicians, with direct navigation to matching records.
- Advanced job filtering by status, priority, category, and creation-date range, with sorting, pagination, and filtered CSV export.
- Customer and technician directory sorting while preserving directory search.
- Notification centre with unread counts, individual read states, and mark-all-read behavior.
- Activity timeline for successful job, customer, technician, invoice, and payment changes.
- Operational notifications for job creation, job status changes, appointment updates, invoice creation, and recorded payments.
- Daily technician dispatch board with date selection, priority-sorted assignments, and inline technician assignment or reassignment.
- Technician workload summaries showing assigned job count, planned duration, and estimated utilization against an eight-hour planning day.
- Assignment conflict prevention using the existing technician appointment-overlap validation.
- Assignment changes recorded in the activity timeline, with notifications when a job is assigned or reassigned.
- Service completion workflow with work-performed notes, customer-facing summaries, actual labour minutes, and multiple material or part lines.
- Service reports saved directly on their existing job records, with report review and update support.
- Inventory catalogue with unique SKUs, stock movement history, low-stock indicators and stock valuation.
- Service report material allocation that validates stock and posts each tracked deduction once.
- Supplier directory, purchase order creation, partial goods receiving, linked stock receipts and procurement analytics.
- Phase 16 business intelligence with monthly recorded-payment and procurement-receipt trends, current inventory valuation, low-stock exposure, parts issued, open purchase-order commitments, and average completion time.
- Print-ready management reports and expanded reporting notes that distinguish recorded payments from illustrative service-value estimates.
- Completion confirmation that validates service details before changing an in-progress job to completed.

## Technologies

- HTML5
- CSS3, design tokens, responsive layouts, and reduced-motion support
- Vanilla JavaScript ES modules
- Browser localStorage for non-sensitive demo data and theme preference

## Run locally

Open the project folder in VS Code and start `index.html` with Live Server or another local static server. The app uses ES modules, so use an HTTP local server rather than opening the file directly with `file://`.

To run the Phase 15 procurement/migration tests and Phase 16 business-intelligence tests with Node.js 20 or later, run `node --experimental-default-type=module --test tests/*.test.js` from the project folder.

## Project structure

```text
FieldFlow/
├── index.html
├── README.md
├── .gitignore
├── css/
│   ├── tokens.css
│   ├── base.css
│   ├── layout.css
│   ├── components.css
│   ├── dispatch.css
│   ├── service.css
│   ├── inventory.css
│   ├── procurement.css
│   └── responsive.css
├── js/
│   ├── app.js
│   ├── global-search.js
│   ├── customers/
│   │   ├── customer-directory.js
│   │   ├── customer-interactions.js
│   │   └── follow-ups.js
│   ├── analytics/analytics.js
│   ├── analytics/business-intelligence.js
│   ├── data/demo-data.js
│   ├── invoices/invoices.js
│   ├── inventory/
│   │   ├── inventory.js
│   │   ├── procurement.js
│   │   └── stock-transactions.js
│   ├── profiles/profiles.js
│   ├── reports/reports.js
│   ├── service/service-records.js
│   ├── dispatch/dispatch.js
│   ├── activity/activity-center.js
│   ├── state/
│   │   ├── jobs.js
│   │   ├── people-manager.js
│   │   ├── people.js
│   │   ├── schedule.js
│   │   └── storage.js
│   ├── ui/dashboard.js
│   └── utils/formatters.js
└── tests/
    ├── customer-interactions.test.js
    ├── customer-follow-ups.test.js
    ├── customer-crm.test.js
    ├── business-intelligence.test.js
    └── procurement.test.js
```

## Data model

- **Job:** stable ID, title, category, customer ID, status, priority, technician ID, creation date, scheduled date, optional completion date, and optional service report.
- **Service report:** version, created and updated timestamps, completion timestamp, technician ID at completion, work performed, customer-facing summary, actual labour minutes, and an array of material or part lines.
- **Technician:** stable ID, name, and specialty.
- **Customer:** stable ID, name, and creation date.
- **Invoice:** stable invoice ID, related job and customer IDs, issue and due dates, line items, total, and creation timestamp.
- **Payment:** stable payment ID, invoice ID, amount, payment date, method, optional reference, and creation timestamp.
- **Inventory item:** stable part ID, unique SKU, name, category, unit, on-hand quantity, reorder level, unit cost, and timestamps.
- **Inventory movement:** stable movement ID, item ID, movement type, quantity or target count, resulting balance, reason, optional related job or purchase-order and supplier IDs, optional unit cost, and timestamp.
- **Supplier:** stable supplier ID, business name, optional contact person, email, phone and address, and creation timestamp.
- **Purchase order:** stable order ID and number, supplier ID, status, creation and optional expected-delivery dates, notes, and item lines. Each line stores the catalogue item ID, SKU/name/unit snapshot, ordered quantity, received quantity and agreed unit cost.

Relationships use IDs instead of duplicating customer and technician details in each job. The dashboard resolves those IDs when it renders each view.

## Browser storage

The app stores demo data under `fieldflow.app-state`, the selected theme under `fieldflow.theme`, and local activity/notification state under `fieldflow.activity-state`. The current app-data schema is version 7. Phase 16 adds derived reporting calculations only, so it does not require a storage-schema migration. Activity and notification records use a separate storage key. Service reports remain optional nested fields on existing job records. Version 5 data is upgraded by adding empty inventory collections, then version 6 data is upgraded with empty supplier and purchase-order collections. Existing jobs, people, invoices, payments, service reports and stock records are preserved. Older version 3 and 4 data continues through the existing billing and inventory migration steps before reaching version 7. Missing, malformed, or unsupported data falls back to the demo dataset.

To reset the demo, clear those three localStorage keys for the local site in browser developer tools.

## Security and limitations

This is a frontend demonstration, not a production service. Browser storage is visible and editable by the person using the browser. Do not enter real customer information, passwords, API tokens, or other secrets. There is no real authentication, authorization, backend validation, database, GPS tracking, server-backed audit log, cross-device activity or inventory sync, live notification service, customer report delivery, electronic signature capture, payment processor, or accounting integration. Activity history and notifications are browser-local convenience features, not tamper-proof records or real-time alerts. Payment entries are simulated records and do not transfer money. Any future production version must enforce authentication, ownership, validation, and access control on a server.

## Next development steps

1. Add role-aware workflows and notification preferences when the project has a real authentication model.
2. Connect activity history, notifications, invoicing, and payments to a secure backend before using real customer billing data.
3. Complete final browser QA before publishing to GitHub and deploying to Netlify.

## Author

Built as a frontend development portfolio project by CDS.


## Phase 7: Customer and technician profiles

- Open customer profiles from the customer directory to review contact details, service history, invoice totals, recorded payments, and outstanding balances.
- Open technician profiles from the field-team directory to review contact details, assigned jobs, completed jobs, active workload, and completion rate.
- Profile information is derived from the existing customer, technician, job, invoice, and payment records. No duplicate profile data is stored.
- The storage schema is now version 5. Existing version 4 records are preserved and upgraded without changing jobs, people, invoices, or payments.

### Profile metric definitions

- Customer active jobs include pending, scheduled, and in-progress jobs.
- Technician completion rate is completed jobs divided by non-cancelled assigned jobs. Cancelled jobs are excluded from the denominator.
- Customer outstanding balance is total invoiced minus recorded payments, with the displayed balance prevented from going below zero.

Profiles are read-only summaries in this phase. Existing directory controls remain responsible for creating, editing, and deleting people.

## Phase 8: Operational insights and performance analytics

- Added a dedicated analytics calculation module at `js/analytics/analytics.js`.
- Expanded the existing Reports workspace with current active backlog, unassigned active jobs in the selected period, active jobs at least three days old, repeat-customer activity, all-time invoice/payment totals, and technician activity ranking.
- Existing date-range reports, job breakdowns, technician table, and CSV export remain in place.
- Operational backlog and aged-job counts are current snapshots. Repeat-customer and unassigned-job counts use the selected job reporting period. Financial totals are all-time totals from existing invoice and payment records.
- Technician ranking uses active assignments first, then completed jobs. Completion rate excludes cancelled jobs from its denominator.
- No new stored data or schema migration is required. All analytics are derived from existing records.

### Phase 8 metric definitions

- **Active backlog:** all jobs currently in `new`, `scheduled`, or `in-progress` status.
- **Unassigned in period:** selected-period active jobs without a technician ID.
- **Aged jobs:** currently active jobs with a creation date at least three days before the calculation date.
- **Repeat customers:** customers with more than one job in the selected reporting period.
- **All-time outstanding:** recorded invoice totals less recorded payments, floored at zero.

## Phase 9: Advanced search, filtering and data management

- Added a global search across jobs, customers, and technicians, with direct navigation to matching records.
- Expanded job search to filter by status, priority, category, and creation-date range.
- Added sorting by newest, oldest, priority, title, and scheduled date.
- Added configurable page sizes and previous/next pagination for the job table.
- Added filtered job CSV export. Exported values are quoted, and spreadsheet formula prefixes are neutralized before download.
- Added customer directory sorting by name or creation date, and technician sorting by name or specialty. Existing directory search remains available.
- Added a clear-filters action that restores default job search, sort, and page-size settings.
- Search and filtering are performed in memory against existing records. No schema migration or additional dependency is required.

### Phase 9 data handling notes

- Job date filters use the job creation date, not the scheduled appointment date. The scheduled-date sort is a separate control.
- Pagination is applied after filtering and sorting so the page count reflects the matching result set.
- CSV export uses the full filtered and sorted result set, not only the currently visible page.
- Formula-like CSV values beginning with `=`, `+`, `-`, or `@` are prefixed before export to reduce spreadsheet formula-injection risk.


## Phase 10: Notifications and activity history

- Added `js/activity/activity-center.js` as a separate module for local activity and notification state.
- Added a notification centre in the top bar with an unread badge, individual read states, and a mark-all-read action.
- Added an Activity history section and navigation link. The timeline shows the latest successful changes with timestamps.
- Activity entries are recorded after the corresponding job, customer, technician, invoice, or payment change has been saved successfully.
- Notifications are generated for new jobs, job status changes, appointment updates, invoice creation, and recorded payments. Directory maintenance and job deletion are logged in the activity timeline without generating an alert.
- Activity and notification state is stored under `fieldflow.activity-state`, separately from the existing version 5 app-data schema. The module retains up to 100 activity entries and 50 notifications, and displays the latest 12 of each.
- No new package, backend, database, or migration is required. These records remain local to the current browser and can be edited or deleted by the user.
- The existing mobile navigation behavior is preserved: the menu closes on navigation selection, outside click, Escape, and desktop resize, with no overlay.

### Phase 10 verification notes

- All JavaScript modules pass `node --check`.
- Activity-centre checks cover initial empty state, event rendering, local persistence, unread count, and mark-all-read behavior.
- HTML checks confirm unique IDs and valid internal navigation anchors.
- Static checks confirm that event recording is placed after successful save paths and that the existing mobile menu close handlers remain present.
- Automated Chromium interaction testing was attempted, but the execution environment blocked browser navigation. A manual desktop/mobile browser review is still required before publishing.


## Phase 11: Technician dispatch and workload management

- Added a dedicated Dispatch board workspace with a date selector and priority-first list of active appointments for the selected day.
- Added inline technician assignment, reassignment, and unassignment. Assignment changes update the existing job's `technicianId`; no second assignment collection is created.
- Reused `findTechnicianConflict` from the existing job state module to prevent overlapping appointments for the same technician. A rejected assignment restores the previous selection and explains the conflict.
- Added daily metrics for scheduled jobs, assigned jobs, unassigned jobs, and existing schedule conflicts.
- Added technician workload cards showing assignment count, planned duration, and estimated utilization against an eight-hour planning day. Workload over 100% is visibly flagged.
- Missing job durations use the existing 60-minute planning default. Utilization is a planning estimate and does not represent live availability or location.
- Successful assignment, reassignment, and unassignment actions are saved through the existing app-data storage function and recorded in the activity centre. Assignment and reassignment also generate a notification.
- Added a separate `js/dispatch/dispatch.js` module and `css/dispatch.css` stylesheet. No dependency, backend, database, or app-data schema migration is required.
- Existing schedule, job, customer, technician, invoice, report, notification, theme, and mobile navigation modules remain in place.

### Phase 11 verification notes

- All JavaScript modules pass `node --check`.
- Dispatch metric tests cover daily job totals, assigned and unassigned counts, technician workload, and overlapping appointment detection.
- Assignment validation tests confirm that an overlapping appointment is rejected by the shared conflict checker.
- HTML checks confirm unique IDs and valid internal navigation anchors.
- Security scan checks for raw HTML insertion, `eval`, console logging, and obvious embedded API keys.
- Manual browser review is still required for final desktop and mobile visual verification before publishing.


## Phase 12: Service completion and job documentation

- Added a Service records workspace for jobs that are in progress or completed. The queue supports filtering by job status and opening an existing report for review or update.
- Added required work-performed notes and a customer-facing service summary, plus actual labour time recorded in minutes. Actual labour is stored separately from the planned job duration.
- Added repeatable materials and parts rows with item name, whole-number quantity, unit, and optional notes. A report can contain up to 30 material lines, and an unused line is ignored.
- Added a completion confirmation checkbox. A job cannot be completed through this workflow until the report fields validate and the user confirms the work is finished.
- Saved the report as an optional `serviceReport` object on the existing job record. The job is updated through the existing `updateJob` function, and successful saves use the existing browser storage, activity history, and notification modules.
- Editing an existing report preserves its original creation timestamp and updates its last-updated timestamp. A failed browser-storage write restores the job's previous status, completion timestamp, planned duration, and service report.
- Added `js/service/service-records.js` and `css/service.css`. No new package, backend, database, or schema migration is required.
- Kept the Phase 11 dispatch workflow and the shared mobile navigation handlers in place.

### Phase 12 verification notes

- All JavaScript modules pass `node --check`.
- Service workflow checks cover queue rendering, job selection, report validation, completion updates, browser persistence, activity recording, notification creation, and rollback when storage fails.
- HTML checks cover unique IDs, internal navigation targets, stylesheet paths, and JavaScript module paths.
- Regression checks cover Phase 11 dispatch metrics and conflict detection, Phase 8 analytics calculations, Phase 10 activity storage and notifications, and existing job create/update/delete behavior.
- Browser-based visual review still needs to be completed manually on desktop and mobile before publishing.


## Phase 13: Inventory management

- Added a parts catalogue with unique SKUs, category, unit, on-hand quantity, reorder level and unit cost.
- Added inventory summary metrics for catalogue size, total units, estimated stock value and low-stock items.
- Added stock receipts, issues and count adjustments. Every successful change creates a movement record with the item, reason, optional related job ID, resulting balance and timestamp.
- Added catalogue search and category filtering, low-stock indicators, and a recent movement history.
- Added schema version 6. Existing schema version 5 data is migrated by adding empty inventory collections, preserving existing jobs, people, invoices, payments and service reports. Older schema 3 and 4 migrations continue through the version 5 step before version 6.
- Inventory updates use the existing local storage helper. If a write fails, the previous item and movement collections are restored. Successful changes are added to the existing activity and notification centre.
- Added `js/inventory/inventory.js` and `css/inventory.css`. The existing responsive navigation behavior remains unchanged.
- Inventory is currently a local-browser catalogue and stock ledger. A job ID can be recorded as a reference, but stock is not yet automatically deducted from service report materials. This avoids accidental deductions or duplicate deductions until an explicit catalogue-to-service-report allocation workflow is added and tested.

### Phase 13 verification notes

- JavaScript syntax checks pass for all application modules.
- Storage migration checks cover schema versions 3, 4 and 5, including preservation of existing job and billing data.
- Inventory logic checks cover unique SKU validation, receipt, issue, absolute count adjustment, low-stock calculation, stock-value calculation, movement history and rollback on storage failure.
- HTML checks cover unique IDs, internal navigation targets, stylesheet paths and JavaScript module paths.
- Existing mobile navigation handlers and prior service, dispatch, billing, analytics and activity modules remain in the project.
- Browser-based visual review is still recommended at desktop and mobile widths before publishing.


## Phase 14: Service report and inventory integration

- Service material rows now support selecting a catalogue item by its stable inventory item ID. The selected item's name and unit are populated from the catalogue and made read-only to prevent mismatched descriptions.
- The existing free-text material path remains available as an untracked material. Untracked lines are documented on the report but do not change inventory.
- Before saving a report, all tracked material quantities are validated against current stock. Repeated lines for the same SKU are aggregated before validation and create one stock issue movement per SKU.
- The service report stores each material's inventory item ID, quantity, unit cost and line cost, plus a material cost total in NGN.
- A successful service completion saves the job, service report, inventory balances and stock ledger in one local-storage write. If the write fails, the job and inventory changes are restored in memory.
- Stock issue movements retain the job ID and service report ID for audit traceability.
- Reports store an inventory-processing timestamp and movement IDs. On later edits, tracked item IDs and quantities are locked to prevent duplicate deductions or silent stock changes. Previously saved legacy reports without inventory-processing metadata can be linked once through the new workflow.
- Added `js/inventory/stock-transactions.js` to keep validation and stock movement planning separate from DOM code.
- Existing schema version 6 is retained because the new report properties are optional fields nested inside existing job records. Existing Phase 12 service reports and Phase 13 inventory records remain readable.

### Phase 14 verification

- JavaScript syntax checks passed for all modules.
- Stock transaction tests passed for duplicate SKU aggregation, insufficient-stock rejection, missing-item rejection, non-mutating planning, deduction application and report linkage.
- Service report validation tests passed for tracked material IDs and quantity constraints.
- HTML checks passed for unique IDs, internal navigation targets and local assets.
- CSS structural checks passed.
- Browser visual testing and end-to-end form interaction still need to be checked in Live Server at desktop and mobile widths before publishing.


## Phase 15: Procurement and inventory analytics

- Added a supplier directory with contact person, email, phone and address fields. Supplier email addresses are checked for duplicates when supplied.
- Added purchase order creation with a supplier, optional expected delivery date, notes, catalogue item lines, ordered quantities and agreed unit costs. A catalogue item can appear only once per order to keep line-level receiving unambiguous.
- Added purchase order statuses for ordered, partially received and fully received orders. Each order tracks ordered and received quantities independently.
- Added partial and complete goods receiving. A receipt validates the remaining quantity, updates stock, creates a linked inventory receipt movement and updates the order status in one local-storage transaction. Failed storage writes restore the previous stock, movement, supplier and purchase-order collections.
- Receipt movements retain purchase order and supplier references plus unit cost. Inventory unit cost is updated using a weighted average of the previous stock value and the newly received stock value.
- Added supplier order counts and received purchasing totals, current-month received spend, open order count, units received this month and low-stock recommendations. Monthly spend uses received quantities rather than the full value of unreceived orders.
- Reorder suggestions target twice the configured reorder level, or at least one unit above the current stock count. This is a simple planning rule, not a demand forecast.
- Added schema version 7. Existing version 6 data gains empty supplier and purchase-order collections; prior jobs, service reports, inventory items, movements, invoices and payments are retained.
- Added `js/inventory/procurement.js` and `css/procurement.css`. The existing inventory and service-report stock deduction flows remain separate and continue to use the shared inventory ledger.
- All procurement and supplier records remain browser-local. This phase does not connect to real suppliers, send purchase orders, process payments or synchronize data between devices.

### Phase 15 verification

- JavaScript syntax, schema migration, purchase-order receipt calculations, weighted-average unit cost, reorder recommendations, monthly spend and HTML/CSS structure checks are included in the phase validation.
- Manual browser testing is still required for the full supplier, order creation and partial-receipt interaction on desktop and mobile.


## Phase 17: Operational workflow automation

- Added an operational control centre that evaluates existing job, inventory and procurement records.
- Detects active jobs scheduled in the past, unassigned urgent/high-priority jobs, inventory at or below reorder level, and purchase orders that remain open for at least seven days.
- Added independently configurable monitoring rules, manual checks, alert dismissal, and links to the relevant existing workspace sections.
- New alerts can be added to the existing local activity and notification centre once per active condition. Dismissals and rule preferences are stored separately in browser local storage.
- Checks run when the app opens, when relevant workspace views refresh after successful edits, and when the user selects Run checks. There is no background execution while the browser is closed and no email/SMS integration.
- Added `js/automation/operational-automation.js` and `tests/operational-automation.test.js`.
- Schema version 7 is retained. Phase 17 adds no fields to core app data; automation preferences and alert state are stored separately.
- Security boundary: browser storage is local to this device and can be edited by its user. These alerts are operational convenience signals, not a tamper-proof audit log or server-enforced workflow.

### Phase 17 verification

Run all automated tests from the project folder:

`node --experimental-default-type=module --test tests/*.test.js`

Browser visual and end-to-end interaction checks should still be completed in Live Server at desktop and mobile widths before publishing.


## Phase 18.1: CRM foundation and customer directory

- Added a dedicated CRM workspace and navigation entry without replacing the existing customer management screen.
- Added customer search by name, email and phone, plus repeat-customer, one-time-customer and no-service segments.
- Added derived customer metrics and a profile panel showing existing contact details, linked job history and invoice history.
- The CRM reads existing `customers`, `jobs` and `invoices` collections. It does not duplicate customer records or add new persisted fields.
- Customer and job records continue to be managed by the existing people and job modules. CRM summaries refresh through the existing application refresh path.
- Added `js/customers/customer-directory.js` and `tests/customer-crm.test.js`.
- Schema version 7 remains unchanged. No migration is required for Phase 18.1.

Run the full test suite:

`node --experimental-default-type=module --test tests/*.test.js`


## Phase 18.2: Advanced customer profiles

- Extended customer records with a structured primary address, additional service locations, internal notes and account status (`active`, `inactive`, `archived`).
- Added schema version 8 migration from version 7. Existing customer IDs, job links, invoice links and contact fields are retained; new fields receive safe defaults.
- New customer records created through the existing people manager receive the same Phase 18.2 defaults.
- Added profile editing for name, email, phone and address; account status can be changed from the CRM profile.
- Added multiple service-location records with add/remove actions. The first location is marked as the default; if the default is removed, the first remaining location becomes default.
- Added dated internal notes with add/remove actions.
- Added account-status filters to the CRM directory.
- Changes are persisted through the existing `saveAppData` storage layer. Failed saves restore the in-memory record state for the edited operation.
- Customer profile rendering continues to use DOM text nodes and `textContent` for user-supplied content.
- Added migration and profile data tests. Updated the existing migration test to assert schema version 8.

Run the complete suite:

`node --experimental-default-type=module --test tests/*.test.js`

### Frontend-only limitation

Customer notes and locations are stored in this browser's local storage. They are not shared between devices, protected by server-side access controls, or suitable for sensitive customer data until a backend and authentication layer are introduced.


## Phase 18.3: Customer interaction timeline

- Added customer-specific interaction records for phone calls, emails, meetings, site visits, messages and other contact.
- Added interaction subjects, details, occurrence date/time, creation timestamps, editing and deletion.
- Timeline entries are sorted newest first and stored on the existing customer record.
- Added validation for interaction type, subject length, details length and date/time.
- Added rollback when browser storage cannot save a change.
- Added schema version 9 migration to initialize interaction arrays for existing customers without changing customer IDs, jobs, invoices or profile data.
- New customers receive an empty interaction history.
- Added `js/customers/customer-interactions.js` and `tests/customer-interactions.test.js`.

Run the complete automated suite:

`node --experimental-default-type=module --test tests/*.test.js`


## Phase 18.4: Customer follow-up management

- Added a dedicated customer follow-up workspace with due-today, overdue, upcoming and completed metrics.
- Added follow-up creation, customer association, date/time, priority, notes and validation.
- Added edit/reschedule, completion and cancellation workflows.
- Added customer profile summaries linking to the follow-up workspace.
- Added activity-centre records for successful follow-up changes and rollback when local storage saves fail.
- Added schema version 10 migration with a separate `followUps` collection, preserving existing customers, jobs, invoices and interaction histories.
- Follow-ups are local-only; automatic notifications and cross-device sync are not implemented.
- Added `js/customers/follow-ups.js` and `tests/customer-follow-ups.test.js`.

Run the complete automated suite:

`node --experimental-default-type=module --test tests/*.test.js`


## Phase 18.5: Customer feedback management

- Added an independent `customerFeedback` collection linked to existing customers and optionally to their completed jobs.
- Added customer satisfaction ratings from 1 to 5 and categories for service quality, communication, timeliness, value for money and overall experience.
- Added feedback comments, editing and deletion with confirmation.
- Added per-customer average rating, positive feedback and low-rating counts in the customer profile.
- Added validation for customer references, rating range, category, comment length and completed-job ownership.
- Added rollback when browser storage cannot save feedback changes.
- Added schema version 11 migration without replacing customer, job, invoice, interaction or follow-up records.
- Added `js/customers/customer-feedback.js` and `tests/customer-feedback.test.js`.

Run the complete automated suite:

`node --experimental-default-type=module --test tests/*.test.js`


## Phase 18.6: Customer retention intelligence

- Calculates repeat customers from customers with at least two completed jobs.
- Flags inactive customers with no completed service in the last 90 days, including customers with no completed service history.
- Identifies repeat-service opportunities when a repeat customer has gone at least 60 days since their latest completed service.
- Displays retention metrics and a short list of customers to review in the CRM workspace.
- Retention insights are derived from existing customer and job records; no new persistent data or schema migration is required.
- Thresholds are explicit defaults in `js/customers/customer-retention.js`, not machine-learning predictions.


## Phase 18.7: CRM integration and regression audit

- Verified customer profile joins against existing job and invoice collections.
- Verified customer-linked interaction, follow-up and feedback creation across the CRM modules.
- Added integration tests for customer ownership boundaries and retention calculations.
- Re-ran the complete test suite after integration checks.
- Checked all JavaScript files for syntax errors and all relative JavaScript imports for missing targets.
- Checked HTML IDs, in-page navigation anchors, stylesheet/script references and CSS brace balance.
- Checked that the existing mobile navigation still has outside-click, Escape-key and navigation-link close handlers.
- Checked for raw `innerHTML`, `eval`, console logging and missing `.env` ignore rules.
- Checked for responsive CSS, dark-theme selectors and reduced-motion support.
- No new database collection or schema migration was required in this integration stage.

### Final CRM integration test

Run:

`node --experimental-default-type=module --test tests/*.test.js`

The Phase 18.7 suite contains 48 passing tests.

### Release and security notes

FieldFlow remains a frontend-only demo application. Browser storage is local to the current browser profile and is not a secure multi-user database. Client-side validation improves data quality but does not replace server-side validation, authentication, authorization or record ownership checks. Do not store passwords, secrets or sensitive customer information in this demo. A backend release will need server-side access controls and per-user data isolation.


## Phase 19: Complete application audit and release readiness

- Reviewed the full application scope, including dashboard, jobs, scheduling, dispatch, service records, technicians, CRM, invoices, inventory, procurement, automation, activity history, reports, global search and settings.
- Re-ran the existing automated suite: 48 passed, 0 failed.
- Syntax-checked 27 JavaScript modules and all test files.
- Checked HTML IDs, in-page anchors, static assets, literal DOM ID references and relative JavaScript imports.
- Checked CSS brace balance, responsive breakpoints, dark-theme overrides and reduced-motion rules.
- Checked for raw `innerHTML`, `eval()`, console logging and `.env` ignore rules.
- Confirmed the existing mobile navigation handlers remain present.
- Added `RELEASE_AUDIT.md` with results, release limitations and required manual QA.

### Test command

`node --experimental-default-type=module --test tests/*.test.js`

### Release status

Static checks and automated tests pass. Manual browser QA at desktop and mobile sizes is still required before deployment. FieldFlow remains a frontend-only demonstration, not a secure multi-user production system.


## Phase 20: Manual QA and release preparation

- Added `RELEASE_QA_CHECKLIST.md` with step-by-step desktop, mobile, navigation, forms, jobs, dispatch, service, CRM, invoices, inventory, procurement, reports, notifications, themes, storage, and security checks.
- Added `RELEASE_AUDIT.md` documenting the automated checks and remaining manual browser test limitations.
- Re-ran the automated Node.js test suite: 48 passed, 0 failed.
- Rechecked JavaScript syntax, HTML IDs and labels, in-page anchors, local assets, relative imports, CSS structure, and front-end security patterns.
- Manual browser interaction and visual testing must be completed on a local machine before release publication.


## Phase 20.1: Sidebar scrolling and theme control fix

- Added Font Awesome 6.7.2 icons to the theme switcher (moon for switching to dark mode, sun for switching to light mode).
- Made the sidebar navigation independently vertically scrollable on desktop and mobile.
- Kept Settings, the theme switcher, and workspace identity in the bottom control area.
- Preserved the existing saved theme preference and hamburger close behaviours.
- Font Awesome is loaded from cdnjs, so an internet connection is required for its icon font stylesheet.
