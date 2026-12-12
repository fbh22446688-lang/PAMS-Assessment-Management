# PAMS trusted-device registry foundation

## Implemented and tested in SQLite

- Migration 007 stores the public signing and key-agreement keys for registered peers.
- A verified, signed pairing request can be recorded as a pending device. Duplicate device IDs and fingerprints are rejected.
- Pairing challenges are stored only as SHA-256 hashes, expire after five minutes, and can be consumed once to block replay.
- An active local user record and exact full fingerprint are required by the database approval function before a pending device becomes paired.
- Revocation requires an active user record and a non-empty reason. Pairing request, approval, and revocation create audit events.
- Device listing returns identifiers, display names, fingerprints and status/timestamps; it does not return private keys.

## Important security boundary

These are database/domain foundations, not a completed pairing screen or secure authorization system. The approval/revocation functions are deliberately not exposed through Electron IPC or the renderer because PAMS does not yet have real authenticated sessions or main-process role enforcement. An active user row supplied to a function is not proof that the caller is that user. Do not use this registry to authorize network traffic until secure login, OS-protected private-key storage, IPC authorization, challenge exchange over an authenticated transport, and runtime tests are complete.
