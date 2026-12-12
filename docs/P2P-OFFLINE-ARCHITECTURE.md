# PAMS Peer-to-Peer Offline Architecture (Decision Record)

## Decision

PAMS will target a **serverless local-network peer-to-peer (P2P) architecture** for multi-computer operation. There will be no required cloud host, internet service, or permanently running central server.

This is a design decision, not a completed network feature. A local Electron messenger has since been implemented with OS-protected local key storage, AES-256-GCM message/attachment encryption, SQLite persistence, and membership/permission checks. It still does not connect separate computers. Do not use it for real confidential operational data until peer transport, cross-device key exchange, synchronization, backup, recovery, and end-to-end runtime testing are implemented and reviewed.

A first, transport-independent protocol foundation now exists in `domain/peer-protocol.js`, with automated tests in `tests/peer-protocol.test.js`. It validates versioned event envelopes and Ed25519 signatures and requires ciphertext-shaped payloads for messages, attachments, and record changes. It does not yet implement encryption, key protection, pairing, sockets, discovery, replay storage, user authentication, or delivery.


## Current local messaging milestone (December 2026)

The desktop app now supports local direct conversations and groups between accounts on the same PAMS installation. Message bodies and attachment bytes are encrypted with AES-256-GCM before SQLite persistence. The local messaging key is wrapped by Electron safeStorage; the app fails closed when OS-backed encryption is unavailable. Conversation membership and per-action messaging permissions are checked in the Electron main process.

This milestone is **not peer-to-peer delivery**. Messages do not leave the current computer, are not delivered to other office computers, and do not synchronize when devices reconnect. The messenger UI labels this explicitly. Attachments are limited to 5 MiB each and five files per message. Group membership is fixed at creation in this milestone.

## Important meaning of "serverless"

Each installed PAMS desktop application will run a small local peer service while the application is open. A peer can initiate and accept authenticated connections from other trusted PAMS peers on the same LAN. No single computer is the permanent source of truth.

This is not "no network service at all": direct computer-to-computer communication requires a listening peer process on each participating computer. It avoids a central server.

## Desktop-only networking boundary

The current Electron desktop shell is the intended host for networking. A normal browser tab or GitHub Pages static site cannot reliably accept inbound peer connections. The browser UI must communicate with the local Electron process through a narrow, validated preload bridge. Never enable Node integration in the renderer.

## Network discovery and pairing

1. Discover peers on the same LAN using UDP multicast/broadcast announcements, with manual IP/port entry as a fallback.
2. Announcements contain only a protocol version, random device ID, display name, and connection port; never send employee records or message contents in discovery packets.
3. First-time devices must be explicitly paired by an administrator or trusted user. Pairing verifies a one-time code/fingerprint and stores a device public key.
4. After pairing, establish encrypted authenticated connections (TLS with pinned device certificates/public keys or an equivalently reviewed authenticated channel).
5. Reject unknown devices, unsupported protocol versions, replayed messages, and untrusted certificates.

## Peer identity and permissions

- Every installation has a unique device identity; every person signs in with an individual PAMS account.
- Device pairing is not user authentication. Both checks are required.
- The local authorization layer must verify the signed-in user and the specific permission for every operation.
- Permission changes are signed/audited events and must be replicated to peers. A peer must fail closed if its permission state is stale or cannot be verified for a sensitive action.
- Never trust a username, role, permission list, employee ID, or record scope supplied by another peer without cryptographic authentication and validation.
- Administrator actions such as granting permissions, disabling accounts, or approving/finalizing assessments require explicit authorization and audit records.

## Live activity monitoring

Peers publish structured application activity events, not screenshots or hidden operating-system surveillance. Examples:
- user signed in / signed out / heartbeat;
- opened a permitted module or case;
- started, saved, submitted, approved, or finalized an operation;
- sent/received a message or attachment.

Each event includes a unique event ID, actor user ID, device ID, event type, target record ID where permitted, timestamp, and sequence number. The manager dashboard displays last-seen/online status and recent activity. A missed heartbeat changes status to "connection lost/offline"; it must not claim a person is currently active.

Sensitive content should not be broadcast to every peer. Peers receive only events they are authorized to see. The activity feed must clearly distinguish live events from delayed events received after reconnection.

## Messaging and attachments

- Support private conversations, authorized groups, manager-to-user messages, user-to-user messages, and manager announcements.
- Messages have immutable IDs, conversation IDs, sender, creation time, content, and delivery/read receipts.
- Attachments are transferred as encrypted chunks with size/type limits, integrity hashes, and resumable transfer.
- Store messages and attachments locally in an encrypted application data store where feasible; protect encryption keys using OS-protected storage.
- A sender keeps an outgoing queue until recipients acknowledge delivery. Peers may exchange queued messages when they reconnect.
- Define retention, export, deletion, and backup policies with the responsible authority. Do not promise guaranteed delivery if all copies of a queued message are lost or all relevant devices remain unavailable.

## Data synchronization and conflict handling

- Every record has a globally unique ID, schema version, revision, updated timestamp, and change/event ID.
- Use an append-only change journal/outbox and idempotent event processing so the same change can be received more than once without duplicate application.
- Exchange missing changes using per-peer sequence cursors and acknowledgements.
- Do not use "last write wins" for assessments, payments, approvals, permission changes, or other high-impact records.
- For concurrent edits, create an explicit conflict requiring an authorized user to compare and resolve versions. Preserve both versions and audit the resolution.
- Financial/payment entries and finalized assessments are append-only; corrections use authorized reversal/amendment events, never silent overwrite.
- Backups are separate from synchronization. Provide encrypted export/restore and test recovery.

## Offline and availability behavior

- Every peer can continue permitted local work while disconnected, subject to local authorization and conflict-sensitive restrictions.
- Local changes are durably queued and synchronized when a trusted peer becomes reachable.
- A peer cannot display truly live activity from an unreachable device.
- For resilience, replicate authorized data to more than one trusted device and provide scheduled encrypted backups. P2P alone does not guarantee availability if all copies are offline, lost, or damaged.
- Define how a newly installed or reset device is securely re-paired and restored.

## Proposed implementation stages

1. **Foundation:** introduce a desktop-only peer service, local encrypted identity, device pairing, LAN discovery, connection health, and protocol versioning.
2. **Presence and audit:** heartbeat, online/offline state, structured activity events, manager activity dashboard, append-only audit journal.
3. **Messaging:** private/group conversations, announcements, delivery receipts, encrypted attachment transfer, resumable queue.
4. **Data synchronization:** change journal, acknowledgements, idempotency, conflict detection/resolution, peer recovery.
5. **Hardening:** threat modelling, automated tests, penetration/security review, backup/restore drills, multi-device acceptance tests.

## Acceptance tests

- Two or more Windows computers communicate on the same LAN with internet disconnected.
- Unknown devices cannot pair or read data.
- A manager sees a connected employee's PAMS activity within a target of a few seconds; delayed events are labelled as delayed.
- A network interruption does not erase local work; queued messages and changes resume after reconnection.
- Duplicate/replayed events do not create duplicate records or messages.
- Simultaneous edits to a protected record create a conflict instead of silently overwriting data.
- Revoked users/devices lose access after revocation reaches the relevant peers; stale or unverifiable permission state fails closed for sensitive actions.
- Encrypted backup can be restored to an authorized replacement device.
- No screenshots, keystrokes, or unrelated computer activity are collected.

## Scope and limitations

This architecture provides LAN-only peer-to-peer collaboration. It does not provide automatic connectivity between physically separate networks or offices without a network path. Connecting remote offices later requires an approved VPN or another secure network bridge; that still need not be a PAMS application server, but it is infrastructure outside the PAMS application.

The current app does not yet implement these capabilities. The existing browser localStorage data and demo user selector are not secure multi-user storage or authentication.
