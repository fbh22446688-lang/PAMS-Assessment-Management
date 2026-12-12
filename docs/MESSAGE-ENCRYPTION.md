# PAMS local message encryption foundation

## Implemented

`domain/message-crypto.js` provides AES-256-GCM authenticated encryption for message text. Every message uses a fresh 96-bit random nonce. The conversation ID is authenticated as additional data, so ciphertext cannot be moved to another conversation and still decrypt. The packed Base64 value contains nonce, authentication tag, and ciphertext. The helper enforces a 32-byte key and a 180 KiB plaintext limit.

The module is transport-independent and does not open sockets, store messages, manage users, or distribute keys.

## Key-management boundary

The caller must supply a cryptographically random 32-byte conversation key. This module does not generate a shared group key, exchange keys, protect keys with the operating system, rotate/revoke keys, or prove who is a conversation member. Do not hardcode keys or store them in renderer localStorage. Do not use real confidential employee or customs data until key establishment, OS-backed key protection, user authentication, main-process authorization, and peer transport have been implemented and independently reviewed.

## Tests

Automated tests cover round-trip encryption, fresh nonces, tampering, wrong keys, conversation binding, invalid key sizes, and oversized messages. These tests do not constitute a complete security audit.
