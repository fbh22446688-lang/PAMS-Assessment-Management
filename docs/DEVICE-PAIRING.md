# PAMS device pairing and key agreement foundation

## Implemented

- Each device can generate an Ed25519 signing identity and an X25519 key-agreement identity.
- Pairing requests carry public keys, a random challenge, a SHA-256 fingerprint, and an Ed25519 signature.
- Verification checks the fingerprint, key encodings, and signature.
- After a user has independently verified and trusted the remote fingerprint, both devices can derive the same 256-bit conversation key with X25519 and HKDF-SHA-256. The derivation is bound to the conversation ID and sorted device IDs.

## Required before operational use

This module does not persist private keys, protect them with Windows DPAPI/OS keychain, maintain a trusted-device registry, prevent replay by itself, or provide a user interface for comparing fingerprints. A user/administrator must compare the full fingerprint through a separate trusted channel before accepting a peer. Do not automatically trust a device merely because its request has a valid signature: a self-signed key proves possession, not organizational authorization.

The module does not create sockets or transport. Use a reviewed TLS transport with pinned peer identity, authenticated users, per-action authorization, replay tracking, and audit logging before connecting devices. Do not use this as a complete secure messaging system yet.
