# PAMS local authentication and authorization status

## Implemented in the Windows/Electron desktop application

- First-run setup creates the initial administrator account. Additional accounts can be created by an administrator.
- Usernames are normalized to lowercase and limited to 3–40 ASCII letters, digits, dots, underscores and hyphens.
- Passwords are 12–128 characters and stored as salted scrypt hashes (random 16-byte salt and 64-byte derived key); plaintext passwords are not stored.
- Five consecutive failed attempts lock an account for 15 minutes. Successful login resets the failure counter. Login successes and failures are audited.
- Sessions are held in Electron main-process memory, bound to the originating window, and expire after **15 minutes of inactivity**. Only one active desktop session per user account is allowed by this local installation.
- The renderer receives a session identity, not password hashes or a database handle. Main-process IPC handlers validate the trusted top-level local renderer and require an active session.
- Main-process authorization enforces the permission catalog for individual operations. Administrators bypass individual permission checks under the current administrator policy. User roles, active status and per-user permissions are managed through administrator-only IPC actions.
- Disabling a user or resetting their password revokes that user's active session.
- Customs-office scope is enforced for scoped declaration and assessment queries and changes.
- Password recovery requests can be submitted and reviewed locally by an administrator. The workflow does not send requests to another computer; cross-device notification is not available until peer networking is completed.
- Messaging and device-identity secrets are wrapped with Electron `safeStorage`; the application fails closed if OS-backed encryption is unavailable.

## Device and network trust status

- The application creates a per-installation Ed25519 signing identity and X25519 key-exchange identity, protected through Electron `safeStorage`.
- LAN discovery broadcasts only a device identifier/name and short-lived discovery metadata. A discovered peer is explicitly marked unverified.
- Pairing requests are signed and carry a fingerprint for out-of-band comparison. A request imported into the local database remains pending.
- The secure peer handshake, challenge consumption over a live authenticated connection, cross-device session authentication, and message/data transport are not yet complete. A pending or discovered device must not be treated as connected or trusted for data exchange.

## Not yet implemented / not yet certified

- Multi-factor authentication.
- A reviewed end-to-end peer transport and cross-device authorization protocol.
- Cross-device password recovery, session revocation propagation, and permission-state synchronization.
- A complete threat-model review, independent security assessment, penetration testing, and full Windows runtime acceptance testing.
- Encrypted portable backup/recovery with a tested key-recovery process. The current SQLite backup contains sensitive application data; OS-protected secrets may not be portable to another Windows account/device.

## Deployment boundary

This is a locally authenticated desktop application, not a production security certification. Do not enter confidential customs information until peer networking (if used), backup encryption/recovery, Windows account/device controls, and end-to-end operational security tests have been reviewed and accepted by the responsible authority. The browser-only prototype remains non-secure and must not be used for confidential records. Keep administrator credentials in a secure password manager. If an account password is forgotten, an administrator can perform a local password reset; PAMS cannot recover the original password.
