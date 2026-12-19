# Security Regression Checks

These are manual checks for a disposable local/test environment. They were documented but **not executed**. Use test accounts and placeholder values only; never paste real secrets into shell history or reports.

Set placeholders in your own shell before use:

```text
BASE_URL=http://localhost:5000
TEST_EMAIL=<TEST_USER_EMAIL>
TEST_PASSWORD=<TEST_USER_PASSWORD>
DEVICE_ID=<REGISTERED_TEST_DEVICE_ID>
DEVICE_KEY=<RAW_TEST_DEVICE_KEY>
```

## Authentication and authorization

Public registration should be rejected:

```sh
curl -i -X POST "$BASE_URL/api/auth/sign-up/email" \
  -H "Content-Type: application/json" \
  -d '{"name":"Test User","email":"<TEST_USER_EMAIL>","password":"<TEST_USER_PASSWORD>"}'
```

An unauthenticated request to a protected endpoint should be rejected:

```sh
curl -i "$BASE_URL/api/me"
```

After signing in with a test account, verify its current role and permissions:

```sh
curl -i "$BASE_URL/api/me" \
  -H "Cookie: <TEST_SESSION_COOKIE>"
```

An Employee session should not access administrator-only routes:

```sh
curl -i "$BASE_URL/api/audit-log" \
  -H "Cookie: <EMPLOYEE_TEST_SESSION_COOKIE>"
```

First-admin setup without a valid bootstrap token should be rejected:

```sh
curl -i -X POST "$BASE_URL/api/setup-admin" \
  -H "Content-Type: application/json" \
  -d '{"email":"<TEST_ADMIN_EMAIL>","password":"<TEST_ADMIN_PASSWORD>"}'
```

## Attendance device authentication

Use a registered disposable test device. A valid key should be accepted only for an active employee; an invalid key should be rejected:

```sh
curl -i -X POST "$BASE_URL/api/attendance/device-punch" \
  -H "Content-Type: application/json" \
  -H "x-device-api-key: $DEVICE_KEY" \
  -d '{"deviceId":"<REGISTERED_TEST_DEVICE_ID>","employeeCode":"<ACTIVE_TEST_EMPLOYEE_CODE>","punchTime":"<ISO_TIMESTAMP>","punchType":"CHECK_IN","verifyMode":"FINGERPRINT"}'
```

Repeat with an intentionally invalid test key and confirm it is rejected. Do not use production employee records or device credentials.

## Attendance correction approval

Submit a correction as an authenticated test employee. The request should be pending and must not change attendance until an Admin/HR reviewer approves it:

```sh
curl -i -X POST "$BASE_URL/api/attendance/correction-request" \
  -H "Content-Type: application/json" \
  -H "Cookie: <EMPLOYEE_TEST_SESSION_COOKIE>" \
  -d '{"date":"<YYYY-MM-DD>","requestedCheckIn":"09:00","requestedCheckOut":"17:00","reason":"<TEST_CORRECTION_REASON>"}'
```

Confirm the request appears in the review queue, approve it with an Admin/HR test session, and then verify the attendance record reflects the approved correction. Confirm invalid times and future dates are rejected.

## Existing device-key migration

Before deploying digest-only device-key verification, back up the intended test database and run:

```sh
npm run migrate:device-api-keys
```

Review the command output for counts only. Do not query or print raw key values. No migration command or API request was executed while preparing this document.
