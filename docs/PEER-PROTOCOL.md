# PAMS peer protocol v1

## Purpose and current boundary

This document and the pure protocol module establish a testable message-envelope contract. A separate UDP LAN discovery service now advertises only minimal unauthenticated device hints and lists nearby PAMS installations. Discovery does **not** create a trusted connection, pair devices, authenticate people, encrypt message content, or deliver messages. PAMS remains local-only until secure peer transport and synchronization are implemented and tested.

## Envelope

Each event contains a protocol version, globally unique event ID, sender device ID, optional recipient device ID, event kind, monotonically increasing sender sequence, UTC creation timestamp, payload, and Ed25519 signature. The signature covers a deterministic canonical JSON representation of every field except the signature itself.

Supported event kinds: heartbeat, message, attachment_chunk, change, and ack. Unknown versions, kinds, fields, malformed IDs, invalid sequences, oversized payloads, and invalid signatures are rejected.

## Encryption boundary

Message bodies, attachment chunks, and synchronized record changes are accepted only as Base64-encoded ciphertext. This module validates the ciphertext envelope shape; it does not encrypt or decrypt content and does not prove that a peer used a secure key-exchange protocol. Never send plaintext operational or employee information over a peer connection.

Heartbeats contain only a small presence state. Acknowledgements identify an event ID. Attachment chunks carry transfer ID, chunk index/count, ciphertext, and SHA-256 integrity metadata.

## Required next layers

1. Generate and protect a unique Ed25519 device key pair on each installation.
2. Pair devices through an explicit out-of-band verification code/fingerprint; pin the trusted public key.
3. Establish an authenticated encrypted transport (TLS with pinned device identity or an independently reviewed equivalent).
4. Add durable sequence/replay tracking and idempotent event storage.
5. Add real user authentication and main-process authorization for every action. Device identity alone is not a person identity.
6. Implement LAN discovery and resumable transfer with interruption/reconnection tests.
7. Perform security review before real confidential data is used.

## Offline delivery semantics

A sender may queue a signed event locally while the recipient is unavailable. A delivered state must only be recorded after a verified acknowledgement from the intended paired device. A local queue is not proof of delivery. Delayed events must retain their original timestamps and be labelled as delayed when displayed.
