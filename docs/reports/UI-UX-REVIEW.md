# HRMS UI/UX Review

## Improvements made

- Login no longer attempts automatic first-admin setup; redirect handling is constrained to local paths.
- Protected pages now check the session, password-change requirement, and available route permissions.
- Navigation reflects role permissions and supports a mobile drawer with close controls.
- Shared dialogs support dialog semantics, Escape-to-close, focus trapping, and focus restoration.
- Notification load/update errors are shown to the user instead of silently appearing as empty content.
- Attendance corrections now show a pending-review confirmation and are processed from the existing Admin/HR review queue.
- The attendance correction form uses the shared accessible dialog component and announces success/error feedback with status semantics.
- Employee, Admin, and HR dashboards, profile, leave-request workflow, and task list now use the shared English/Bangla language context with localized dates/numbers where applicable.
- Employee-directory filters, onboarding/edit forms, and activity headings are now localized; the selected locale is used for employee dates.
- Department and department-assignment screens are localized, and failed assignment loads now display an error instead of misleadingly showing no results.
- Role-management surfaces now localize their headings, forms, permission counts, and dates.
- Shared status badges now translate common account and workflow states.
- Shift-management controls are localized, and department-loading failures during shift setup are shown to the user.
- Holiday, asset, attendance, payslip, report, resignation, offboarding, support, audit-log, recycle-bin, and system-settings screens now use the shared language context. Report CSV labels and added date/number displays follow Bangla locale settings.
- The attendance calendar now reports data-loading failures rather than silently ignoring them; common tables and confirmation dialogs also localize their default labels.
- The task list now translates labels and localizes dates/numbers, and its icon-only task controls and collapsible sections are keyboard/screen-reader accessible.
- Leave-request fields now have explicit labels, the file chooser is keyboard-operable, and validation/submission feedback is announced accessibly.
- Removed text-selection suppression from the leave form and clarified that selecting a supporting file currently saves only its filename; file contents are not uploaded.
- Password reset messaging now clearly states that self-service reset is unavailable.

## Remaining UX issues

- Generated payslip PDF labels and user-entered/backend-provided content remain untranslated; those require a separate localization/data-formatting pass.
- The payroll and payslip routes still render "Coming soon"; the existing employee payslip component is not mounted there.
- The Admin system-settings form currently updates only local component state and displays a success message; it does not persist through the available system-settings service.
- Leave-request file contents are not uploaded. The UI now discloses this, but secure attachment storage and retrieval still need a separately designed implementation.
- Several workflows still need keyboard/screen-reader review beyond the shared dialog, navigation, and leave-request improvements.
- The route guard is client-side UX only; server authorization remains essential and must be independently maintained.

## Verification limitations

No browser, accessibility, build, or interaction testing was run. Findings and changes were reviewed from source only.
