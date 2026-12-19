# Leave Management

HRMS provides employee leave requests, organization policy configuration, period-based balances, and an HR/Admin review workflow.

## Roles and access

- **Employees** view their own leave policy, balance, work schedule, and request history, and submit requests for themselves.
- **HR and Admin** can view all leave requests and process pending items in the review queue.
- **HR and Admin with `manageLeaveBalance`** can edit the organization leave policy.

The API is mounted at `/api/leave`; review actions use `/api/review-queue`. Server checks enforce access in addition to the frontend page guards. See [RBAC.md](RBAC.md).

## Default leave policy

The initial policy contains:

| Leave type | Paid | Allowance | Period | Minimum notice |
| --- | --- | ---: | --- | ---: |
| Casual leave | Yes | 12 days | Yearly | 2 days |
| Medical leave | Yes | 10 days | Yearly | None |
| Earned leave | Yes | 18 days | Yearly | 2 days |
| Unpaid leave | No | Unlimited | Unlimited | None |

These are application defaults, not a statement of legal entitlement. HR/Admin should configure the policy to match the organization's rules. Each leave type can be active or inactive and has a name, paid/unpaid flag, allowance, period (`yearly`, `monthly`, or `unlimited`), request-window settings, and restriction behavior.

## Employee request flow

1. The employee opens **Leave Request**, selects an active leave type and date range, chooses full day or first/second half, and provides a reason. Handover details, emergency contact, and attachment metadata may also be included.
2. The system calculates working days using the employee's assigned shift/off day, applies the leave type's request-window rules, and rejects overlapping pending, approved, or rejected requests.
3. For limited allowances, the requested days are reserved against the appropriate balance period when the request is submitted. Insufficient balance prevents submission. Unpaid/unlimited leave does not consume a limited allowance.
4. The request starts as `PENDING` and appears in the Admin/HR review queue.

## Review and balances

An Admin or HR reviewer can approve or reject a pending request and optionally include review notes. The system records the reviewer and review time. Approval finalizes the reserved balance; rejection releases reserved days. The queue also handles other review types, so select/filter for leave when needed.

Request statuses are `PENDING`, `APPROVED`, `REJECTED`, and `CANCELLED`. The application supports cancellation of approved leave through the review workflow; balance restoration is handled by the service.

## Policy changes

Use the **Leave Management** page to edit leave types and allocations. The API validates non-negative allowances and notice windows, unique IDs, unique names among active leave types, and requires at least one active type.

Some changes are blocked while they would invalidate in-flight requests or balances:

- A leave type with pending requests or future-approved requests cannot be removed; deactivate/archive it instead.
- A period cycle cannot change while pending or future-approved requests use the type.
- An allowance cannot be lowered below already used or reserved days for current/future periods.

Review current requests and balances before changing policy. The update is audited.

## API reference

| Method | Path | Purpose | Access |
| --- | --- | --- | --- |
| `GET` | `/api/leave/policy` | Read active organization policy | Authenticated |
| `PUT` | `/api/leave/policy` | Update policy | `manageLeaveBalance` |
| `GET` | `/api/leave/balances` | Read current user's balances | Authenticated |
| `GET` | `/api/leave/my-requests` | Read current user's request history | Authenticated |
| `GET` | `/api/leave/work-schedule` | Read current user's weekly-off schedule | Authenticated |
| `POST` | `/api/leave/apply` | Submit a leave request for current user | Authenticated |
| `GET` | `/api/leave/all` | Read organization requests | Admin or HR |
| `GET` | `/api/review-queue` | List pending review items | Admin or HR |
| `POST` | `/api/review-queue/leave/:id/process` | Approve/reject/cancel a leave item | Admin or HR |

List endpoints accept pagination parameters. Use the UI for normal workflows rather than writing leave records directly to MongoDB.
