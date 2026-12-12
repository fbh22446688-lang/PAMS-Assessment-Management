# PAMS Security Architecture

## Status

This document defines the production security design. The current PAMS browser application is a prototype: its data and selected operator are stored in the browser and can be modified by the browser user. The current employee selector is not authentication.

**Do not use the current local-only prototype to store real personal, customs, declaration, or financial records.**

## Required production architecture

- Frontend: existing responsive PAMS interface.
- Backend: HTTPS API. All trusted decisions happen on the server.
- Database: PostgreSQL (recommended) with automated backups.
- Authentication: server-verified username/password; passwords hashed on the server with Argon2id (or bcrypt with a strong work factor).
- Sessions: secure, HttpOnly, SameSite cookies; session expiry and revocation.
- Authorization: server checks every read and write request using the authenticated user, permission key, and customs scope.
- Audit: append-only server-side audit events for sign-in, failed access, create, edit, approval, payment, export, and administrative changes.

## Authorization rules

1. Never trust a user ID, role, permission list, amount, or customs scope supplied by the browser.
2. Resolve the user from the server-validated session.
3. Check permission for every API endpoint, not only by hiding buttons in the interface.
4. Apply customs scope in database queries before returning records and before writes.
5. Deny access by default when a permission or scope is missing.
6. Only an authorized administrator may assign permissions or change account status.
7. Record who performed each sensitive action, when, and which record was affected.
8. Never store plaintext passwords, session tokens, or secrets in localStorage or source code.

## Account lifecycle

- Create account: administrator creates a named account and links it to an employee record.
- First sign-in: user sets a password through a time-limited one-time setup link.
- Sign-in: server verifies password and creates a session.
- Disable account: administrator revokes all active sessions immediately.
- Password reset: time-limited, single-use reset flow; never reveal an existing password.
- Permission changes: apply on the server and invalidate or refresh affected sessions/authorization caches.

## Suggested permission keys

Use the existing frontend permission groups as the starting catalog. The backend must independently enforce each key, including dashboard, declarations, assessment, companies, violations, payments, employees, reports, tasks, audit, users, and settings actions.

## Deployment gates

Before real operational use, all of the following are required:

- Backend and database deployed to an approved HTTPS environment.
- Server-side authentication and authorization implemented and tested.
- Customs scope enforced by server-side queries.
- Database backups and a tested restore procedure.
- Audit log protected from ordinary user modification.
- TLS, secure cookie settings, rate limiting, and login lockout/throttling.
- Review by the responsible IT/security authority.
- Test accounts and sample data used for acceptance testing before importing real records.

## Current prototype limitations

The current static GitHub repository can host frontend files, but GitHub Pages alone cannot securely authenticate users or protect a database. A visual login form or a password saved in browser storage would not solve this. The next implementation step is to connect the frontend to a real backend service and database, then remove the demo operator bypass.
