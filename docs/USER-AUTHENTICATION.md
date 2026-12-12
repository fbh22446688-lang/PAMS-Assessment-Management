# PAMS local user authentication foundation

## Implemented in the Windows/Electron desktop application

- On a new local database, the first-run screen allows creation of one initial administrator account.
- Usernames are normalized to lowercase and limited to 3–40 ASCII letters, digits, dots, underscores and hyphens.
- Passwords must be 12–128 characters. Passwords are stored as salted scrypt hashes (random 16-byte salt, 64-byte derived key); plaintext passwords are never stored.
- Five consecutive failed attempts lock that account for 15 minutes. A successful login resets the failure counter. Login successes and failures are written to the append-only audit log.
- The renderer receives a session identity, not a password hash or database handle. Sessions are held in main-process memory, bound to the originating Electron window, expire after eight hours of inactivity, and are cleared on main-frame navigation or window destruction.
- Every current database IPC handler checks that the caller is the trusted top-level local app frame and has an active session. The login/setup/status/logout IPC methods are the only unauthenticated entry points.
- The active demo-operator selector is hidden in the desktop app after login. The browser-only demo remains a non-secure prototype.

## Not yet implemented

- Creating, editing, disabling and resetting additional user accounts.
- Enforcing role-based and per-module permissions in the main process. The role column is present, but the current IPC layer only requires a valid session; all signed-in accounts currently have the same database IPC access.
- Password change and administrator-assisted password reset.
- OS-protected key storage, device-bound credentials, multi-factor authentication, and full threat-model/runtime security testing.

## Important deployment boundary

This is an authentication foundation, not a production security certification. Do not enter confidential customs information until account administration, main-process role/permission enforcement, secure backup handling, key protection and runtime security tests are complete. The browser version still uses demo/local browser storage and has no real login. Existing legacy user rows whose password hashes are not in the new scrypt format cannot log in until a controlled password reset/migration path is implemented. Keep the first administrator password in a safe password manager; PAMS cannot recover a forgotten password yet.
