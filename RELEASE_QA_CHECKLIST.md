# FieldFlow Phase 20: Manual QA and Release Checklist

## Purpose

This checklist is the manual browser verification companion to the automated Phase 19 audit. Complete it against the extracted Phase 20 project using a current Chromium-based browser. The automated Node.js tests do not replace these checks.

## Test setup

1. Extract the complete `FieldFlow` folder.
2. Open the folder in VS Code.
3. Start the project with Live Server, or run `python -m http.server 8000` from the project folder.
4. Open the local address shown by the server.
5. Open Developer Tools and keep the Console visible.
6. Use a fresh browser profile or clear the site's local storage before the first clean-install test.
7. Record the browser name/version, operating system, viewport size, date, and tester.

Do not use real customer details, passwords, payment credentials, or secrets. The application is a local frontend demo.

## A. First load and dashboard

- [ ] App loads without a blank screen.
- [ ] Dashboard heading and workspace navigation are visible.
- [ ] Job, in-progress, completed, and unassigned metrics render.
- [ ] Chart and today's schedule render with sensible empty states where applicable.
- [ ] No uncaught JavaScript errors appear in the Console.
- [ ] No required CSS, JavaScript, or image requests return 404.

## B. Navigation and responsive behaviour

Desktop:
- [ ] Every primary navigation link reaches the correct section.
- [ ] Active navigation state updates correctly.
- [ ] Settings and theme controls are reachable.

Mobile:
- [ ] Test at 390px wide and at 768px wide.
- [ ] Hamburger opens and closes the navigation.
- [ ] Selecting a navigation link closes the menu.
- [ ] Clicking outside the menu closes it.
- [ ] Escape closes the menu when it is open.
- [ ] Menu does not create a page overlay.
- [ ] Main content has no horizontal page overflow.
- [ ] Buttons and form controls remain usable without precision tapping.

Keyboard:
- [ ] Tab order is understandable.
- [ ] Buttons and links can be activated with the keyboard.
- [ ] Focus remains visible.
- [ ] Escape behaviour works for open navigation and dismissible panels.

## C. Jobs and scheduling

- [ ] Create a job with valid data.
- [ ] Attempt to submit a job with missing required data and confirm inline validation.
- [ ] Edit the job and verify the updated values.
- [ ] Search and filter jobs by status, priority, and category.
- [ ] Sort and paginate the job list.
- [ ] Clear filters and confirm the full list returns.
- [ ] Export filtered jobs to CSV and open the downloaded file.
- [ ] Delete a test job only after confirming the confirmation prompt.
- [ ] Schedule a job and verify it appears on the selected date.
- [ ] Attempt a conflicting technician appointment and confirm the conflict is rejected.

## D. Dispatch and service records

- [ ] Assign an unassigned job to a technician.
- [ ] Reassign a job and verify the new technician appears.
- [ ] Confirm the dispatch board reflects the selected date.
- [ ] Record service work, labour, and material lines on a test job.
- [ ] Confirm invalid service details prevent completion.
- [ ] Complete a valid in-progress job and verify its status changes.
- [ ] Confirm tracked material deductions are posted once, not duplicated by reopening or reviewing the report.

## E. Customers and CRM

- [ ] Open a customer profile and verify contact information.
- [ ] Confirm the profile shows only that customer's jobs and invoices.
- [ ] Add and edit a customer interaction.
- [ ] Create a follow-up, edit it, reschedule it, complete it, and cancel a separate test follow-up.
- [ ] Add feedback and verify the rating appears against the correct customer.
- [ ] Verify feedback linked to a job cannot be attached to another customer's job.
- [ ] Confirm retention indicators update from completed job history.
- [ ] Confirm archived customers are handled according to the existing retention rules.

## F. Invoices and payments

- [ ] Create an invoice from an eligible completed job.
- [ ] Verify invoice line items, reference, issue date, and due date.
- [ ] Record a partial payment and verify the outstanding balance.
- [ ] Record the remaining payment and verify the invoice is paid.
- [ ] Confirm invalid or excessive payment amounts are rejected.
- [ ] Print or save the invoice preview.
- [ ] Export invoices to CSV and inspect the downloaded file.

## G. Inventory and procurement

- [ ] Create or edit a test inventory item.
- [ ] Record a stock movement and verify the stock balance and movement history.
- [ ] Confirm low-stock indicators respond to the configured reorder level.
- [ ] Create a purchase order with valid supplier and item references.
- [ ] Record a partial receipt and verify stock and order quantities.
- [ ] Record the remaining receipt and verify the order state.
- [ ] Attempt to receive more than the outstanding quantity and confirm it is rejected.
- [ ] Confirm service material deductions and purchase receipts do not double-post.

## H. Reports, notifications, and activity

- [ ] Change report date ranges and verify the displayed period changes.
- [ ] Export report data to CSV and inspect the output.
- [ ] Open and print a management report.
- [ ] Mark one notification as read.
- [ ] Mark all notifications as read.
- [ ] Confirm unread counts update.
- [ ] Verify successful job, customer, invoice, payment, and assignment changes appear in activity history.

## I. Themes, storage, and refresh

- [ ] Switch to dark mode and inspect text, controls, tables, dialogs, and status labels.
- [ ] Switch back to light mode.
- [ ] Refresh the page and verify the theme preference remains.
- [ ] Create a disposable test record, refresh, and verify it persists.
- [ ] Edit the test record, refresh, and verify the edit persists.
- [ ] Delete the disposable record and verify it remains deleted after refresh.
- [ ] Test a fresh storage state and confirm the demo data initializes correctly.
- [ ] If testing migration, use a copy of the browser data and never overwrite the only copy of real data.

## J. Release security review

- [ ] Search the project for API keys, access tokens, passwords, and private credentials.
- [ ] Confirm `.env` remains ignored by Git.
- [ ] Confirm no sensitive values are written to the browser console.
- [ ] Confirm user-entered text is rendered as text, not injected HTML.
- [ ] Confirm no sensitive customer information is used in demo data.
- [ ] Confirm README clearly describes the frontend-only/local-storage limitation.

## Test record

| Field | Value |
|---|---|
| Browser and version | Not yet recorded |
| Operating system | Not yet recorded |
| Desktop viewport | Not yet recorded |
| Mobile viewport | Not yet recorded |
| Tester and date | Not yet recorded |
| Blocking defects | Not yet recorded |
| Non-blocking defects | Not yet recorded |

## Exit criteria

Phase 20 can be marked manually verified only when the relevant browser checks above have been executed and results recorded. Any critical or high-severity defect must be fixed and retested before GitHub publication. Do not mark a checkbox complete based only on static source inspection.

## Current execution status

- Automated test suite: 48 passed, 0 failed.
- JavaScript syntax checks: 27 modules passed.
- HTML, local assets, module imports, labels, and CSS structure: static checks passed.
- Browser-driven interaction testing: not completed in this environment because browser navigation to the local app was blocked by the execution environment.
- Desktop and mobile visual inspection: pending.
