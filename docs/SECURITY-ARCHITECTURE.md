# PAMS Security Architecture

## Architecture decision

PAMS is being designed as an **offline-first, peer-to-peer (P2P) desktop system**. The approved project direction does not require a permanent central application server or cloud database. Each trusted installation stores its own local data and communicates directly with paired PAMS devices when a network path is available.

This document supersedes the earlier central-server deployment proposal for the target architecture. A VPN or other approved network path may be needed when offices are on separate networks; P2P does not bypass firewalls or network isolation.

## Current implementation status

The current Electron application is a prototype. The employee selector is not authentication, browser localStorage is not a protected database, and the permission catalogue is not an enforced security boundary.

**Do not use the current prototype with real personal, customs, declaration, or financial records.** P2P transport, encrypted storage, account authentication, device pairing, server-independent authorization, and production audit protection are not yet implemented.

## Trust boundaries and identities

PAMS must keep these identities separate:

- **User identity:** the person signing in with an individual PAMS account.
- **Device identity:** a cryptographic identity belonging to one installation.
- **Permission set:** the actions granted to the signed-in user.
- **Data scope:** the customs offices, cases, and records the user may access.

A paired device is not automatically trusted for every user or every action. A valid user account does not automatically authorize an unknown device.

## Authentication and authorization

1. Every person uses an individual account; no shared employee-selector login.
2. Passwords are processed with a reviewed password-hashing algorithm such as Argon2id. Never store plaintext passwords.
3. Sensitive local credentials and cryptographic keys must use the operating system's protected credential facilities where available.
4. Device pairing requires an explicit approval step and a one-time verification code or equivalent authenticated out-of-band check.
5. Store trusted device fingerprints and support revocation.
6. Deny access by default when a permission or data scope is missing.
7. Check permissions in the trusted application service for every operation, not only by hiding interface controls.
8. High-impact actions (finalizing assessments, changing approved formulas, recording or adjusting payments, granting administrator permissions) require explicit authorization and an audit event.
9. Do not treat a permission list received from another peer as authoritative without validating the authenticated sender and signed operation.

## Local data protection

- Use a transactional local database (SQLite is a candidate) rather than browser localStorage for operational records.
- Encrypt sensitive local data and backups using reviewed, maintained cryptographic libraries.
- Keep encryption keys separate from database files; protect keys with OS credential storage where possible.
- Use database constraints and transactions for financial and assessment records.
- Use append-only audit events for sensitive operations. Ordinary users must not be able to silently rewrite history.
- Backups must be encrypted, versioned, and tested for restoration.
- Define retention, export, and deletion policies with the responsible authority.

## P2P communication

- Discover peers on the local network using a bounded discovery protocol; provide manual address entry as a fallback.
- Authenticate each connection with pinned device identity and a reviewed secure transport (for example TLS with certificate pinning).
- Never accept unauthenticated commands or data.
- Apply message size limits, timeouts, replay protection, and rate limits.
- Sign or authenticate sync envelopes and validate schema versions before applying changes.
- Use unique event IDs and idempotent processing to prevent duplicate application.
- Queue permitted outgoing messages while peers are offline and retry safely after reconnection.
- Clearly show when information is stale, queued, delayed, or synchronized.

## Synchronization and conflict safety

- Keep an append-only change journal with event ID, entity ID, revision, schema version, origin device, actor, timestamp, and integrity/authentication data.
- Acknowledge received events and reject duplicates safely.
- Never silently overwrite a finalized assessment, payment, or other protected record.
- Resolve conflicts through an authorized review workflow. Corrections to protected financial records should use explicit reversal or adjustment entries with an audit trail.
- Do not assume device clocks are perfectly synchronized; use revision and causal metadata in addition to timestamps.

## Monitoring and privacy

Monitoring is limited to PAMS application events, such as sign-in/out, opening a module or case, creating or editing a record, saving a draft, finalizing an assessment, approving a record, messaging, and synchronization.

PAMS must not capture unrelated screen contents, keystrokes, or general operating-system activity. Display last-seen time and distinguish live events from delayed events received after reconnection. No live status is possible while devices cannot communicate.

## Electron security baseline

- Keep `nodeIntegration: false`, `contextIsolation: true`, and `sandbox: true`.
- Use a restrictive Content Security Policy.
- Do not expose broad filesystem, shell, or arbitrary IPC capabilities to the renderer.
- If a preload bridge is introduced, expose only narrowly scoped, validated functions.
- Deny unexpected navigation and new-window requests.
- Validate all IPC arguments in the main process.

## Release gates

Before operational use with real data, all of the following must pass:

- Individual user authentication and account recovery design.
- Device identity, explicit pairing, and revocation.
- Local encrypted database and protected key management.
- Per-operation permission and data-scope enforcement.
- Authenticated, encrypted P2P transport with replay and input validation.
- Conflict-safe synchronization and offline queue tests.
- Protected audit history and encrypted backup/restore tests.
- Security review and acceptance testing with sample data.
- Approval by the responsible IT/security authority.

## Network limitations

P2P requires a working route between devices. Devices on isolated networks need an approved VPN or equivalent network connection. When a peer is offline or unreachable, messages and sync changes remain queued locally; live monitoring and immediate delivery are unavailable until connectivity returns.
