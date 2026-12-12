# PAMS Local Database Schema (Design Draft)

## Architecture status

The selected target is an offline-first P2P desktop application with a local transactional database on each installation; a permanent central database server is not required. SQLite is the current candidate for the local database. This document is a logical data-model draft, not an implemented or deployed database. The earlier PostgreSQL/server proposal is not the selected deployment model. Any migration to a shared central service would require a separate architecture decision.

## Core entities (logical model)

### employees
- id: UUID primary key
- personnel_code: unique, required
- full_name: required
- job_title: nullable
- customs_office_id: nullable foreign key
- is_active: boolean, default true
- created_at, updated_at: timestamps

### users
- id: UUID primary key
- employee_id: nullable foreign key to employees
- username: unique, required
- password_hash: required; Argon2id/bcrypt output only
- is_active: boolean, default true
- last_login_at: nullable timestamp
- created_at, updated_at: timestamps

### permissions
- key: text primary key (for example assessment.finalize)
- label: text
- module: text

### user_permissions
- user_id: UUID foreign key to users
- permission_key: text foreign key to permissions
- granted_by: UUID foreign key to users
- created_at: timestamp
- primary key (user_id, permission_key)

### customs_offices
- id: UUID primary key
- office_code: unique, required
- name: required
- is_active: boolean, default true

### user_customs_scope
- user_id: UUID foreign key to users
- scope_type: assigned_cases | one_customs | selected_customs | all_customs
- customs_office_id: nullable foreign key to customs_offices
- primary key (user_id, scope_type, customs_office_id)

### sessions
- id: UUID primary key
- user_id: UUID foreign key to users
- session_token_hash: unique, required (never store raw token)
- expires_at: timestamp
- revoked_at: nullable timestamp
- created_at: timestamp

### audit_events
- id: UUID primary key
- actor_user_id: nullable UUID foreign key to users
- action: required text
- entity_type: required text
- entity_id: nullable UUID
- outcome: success | denied | failure
- request_id: nullable text
- metadata: JSONB, exclude passwords and session tokens
- created_at: timestamp

## Additional P2P entities required

The local model must also define device identities and pairing approvals, encrypted account credential metadata, customs-office scopes, change-journal events, peer acknowledgements, sync cursors, conflict cases, message conversations, message delivery receipts, attachment manifests/chunks, and backup metadata.

Business tables must include declarations, declaration_items, assessments, violations, payments, companies/importers, tasks, and attachments. Define official fields, relationships, retention rules, and calculation rules from approved customs source documents before implementation. Do not infer statutory rates, coefficients, penalties, or formulas from sample data.

## Integrity requirements

- Use foreign keys and database constraints for relationships.
- Use decimal/numeric types, never floating point, for financial amounts.
- Store currency explicitly for every monetary value.
- Use transactions for assessment finalization and payment recording.
- Prevent overpayment with a transaction-safe server-side balance check.
- Keep payment records append-only; corrections should be reversal/adjustment entries with an audit trail.
- Store timestamps in UTC and display in the user's local time zone.
- Add indexes for personnel_code, username, declaration identifiers, customs office, status, and created_at as query patterns require.

## Local data protection

- Use least-privilege database credentials.
- Encrypt backups and restrict backup access.
- Define retention and deletion rules with the responsible authority.
- Do not import real operational records until access controls, backups, and audit logging have passed acceptance tests.


## Implementation warning

The current prototype still uses browser localStorage for some data. This schema has not yet been implemented in SQLite, encrypted, migrated, or tested. Do not import real operational data until the local database, key management, permissions, synchronization, backup, and restore controls have passed security review.
