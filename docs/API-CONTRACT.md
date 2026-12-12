# PAMS Backend API Contract (Draft)

This contract describes the first server endpoints needed to replace browser-only demo storage. No backend is deployed yet. All endpoints must use HTTPS and a server-validated session cookie.

## Conventions

- Base path: `/api/v1`
- Request/response: JSON, UTF-8.
- Authentication: secure HttpOnly session cookie; never accept a user identity from request JSON as proof of identity.
- Authorization: check permission and customs scope on every request.
- Errors: `{ "error": { "code": "...", "message": "..." } }`
- Pagination: `?page=1&page_size=25`; enforce a server-side maximum.
- Financial values: decimal strings plus explicit currency code.

## Authentication

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/auth/login` | Verify credentials and issue session cookie |
| POST | `/auth/logout` | Revoke current session |
| GET | `/auth/me` | Return current user's profile and effective permissions |
| POST | `/auth/password/change` | Change password after verifying current password |
| POST | `/auth/password/reset/request` | Start approved reset process |
| POST | `/auth/password/reset/complete` | Complete single-use, expiring reset token |

Login responses must not disclose whether a username or password alone was incorrect. Apply rate limiting and record failed attempts.

## Users and permissions

| Method | Endpoint | Required permission |
|---|---|---|
| GET | `/users` | users.view |
| POST | `/users` | users.create |
| PATCH | `/users/{id}` | users.edit |
| POST | `/users/{id}/disable` | users.edit |
| PUT | `/users/{id}/permissions` | users.permissions |
| GET | `/permissions` | users.view |

The server must validate every permission key against its catalog and record who granted or revoked it.

## Employees, companies, declarations

| Method | Endpoint | Purpose |
|---|---|---|
| GET/POST | `/employees` | List/create employee records |
| GET/PATCH | `/employees/{id}` | Read/update employee |
| GET/POST | `/companies` | List/create companies |
| GET/PATCH | `/companies/{id}` | Read/update company |
| GET/POST | `/declarations` | List/create declarations |
| GET/PATCH | `/declarations/{id}` | Read/update declaration |

Use server-side validation and database uniqueness constraints for personnel codes, company identifiers, and declaration identifiers.

## Assessment, violations, payments

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/assessments` | Create assessment draft |
| PUT | `/assessments/{id}/items/{item_id}` | Save or update an item |
| POST | `/assessments/{id}/finalize` | Validate and finalize assessment transactionally |
| GET | `/violations` | List violations within permitted scope |
| POST | `/violations` | Create violation |
| POST | `/violations/{id}/review` | Record review decision |
| POST | `/violations/{id}/confirm` | Confirm violation with required permission |
| GET | `/payments` | List payment ledger entries |
| POST | `/payments` | Record a payment transactionally |

A payment must reference a confirmed violation, use a positive decimal amount and currency, and pass a transaction-safe outstanding-balance check. Never edit or delete historical payment ledger entries; use reversal/adjustment entries with audit records.

Assessment finalization must use only approved and versioned official rules. Until the official codes, coefficients, and formulas are supplied and verified, the backend must not calculate statutory duties or penalties.

## Reports and audit

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/reports/summary` | Summary totals within user scope |
| GET | `/reports/assessments` | Filtered assessment report |
| GET | `/audit-events` | Search permitted audit records |

Exports must be generated server-side from the same authorized query scope as the report. Audit events must be written by the server and must not be editable through ordinary application endpoints.

## Mandatory server-side checks

Every endpoint must:
1. Resolve the authenticated user from the validated session.
2. Check the required permission.
3. Apply customs-office and assigned-case scope before reading or changing data.
4. Validate input and enforce database constraints.
5. Write an audit event for sensitive actions.
6. Return only fields the caller is authorized to see.

## Not yet implemented

This is a contract only. It does not create authentication, an API server, a database, hosting, or a secure production system. Those require selecting and configuring an approved backend/database host and implementing server code.
