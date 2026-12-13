# PAMS project continuity and decisions

This file is the durable project handover record. Update it when requirements or implementation status change.

## Product
- Name: PAMS — PCA Assessment Management System.
- Intended use: customs post-clearance assessment workflows.
- Primary interface language: Dari/Persian, right-to-left.
- Target: Windows desktop application, with browser preview; desktop shortcut and installer.
- User preference: build the complete extensible application first, then provide simple step-by-step training. The user is not expected to manage code or GitHub operations.
- Main repository: https://github.com/fbh22446688-lang/PAMS-Assessment-Management (branch main).

## User-confirmed functional requirements
- Assessment supports single-item and multi-item declarations; user can choose quantity from 1 to 200.
- Each assessment must identify 1 to 20 involved/offending employees. Each employee record contains name, father's name, personnel/file number, related management, and department/section.
- Before saving an assessment, evidence must be attached (including camera capture where supported) or a written explanatory note must be recorded; if neither is supplied, do not save the assessment.
- Assessment evidence supports common office documents and images, with preview/archive.
- Fee comparison permits selecting all or individual fee lines; only selected lines are included in calculation.
- Duty comparison must distinguish undercharged, overcharged, equal and incomplete items; never silently treat missing amounts as zero.
- Correct recalculation depends on officially approved tariff/rules. Unconfirmed fee bases, units, rounding, and sample discrepancies must remain blocked/draft rather than guessed.
- Parameter values may be changed only by an authorized administrator; formula logic is not user-editable. Every future change must record actor, time, old/new values and reason. Current admin checks are not yet secure authentication.
- Global search should search across records and date ranges and let the user open the source record.
- Messaging requirement: manager can message users; users can message manager and each other; attachments should be supported.
- Interface: light/dark mode and six themes: navy, emerald, royal blue, turquoise, burgundy, grey.
- Offline-first design. Local offices should communicate peer-to-peer without a permanent central server. Remote offices on separate networks need a secure VPN/network route.
- Activity monitoring is restricted to PAMS app events; never capture unrelated OS activity, screenshots, or keystrokes.
- Application should remain extensible for future features.

## Architecture and security principles
- SQLite per desktop device; Electron renderer isolation, narrow preload API, main-process validation.
- Browser localStorage/demo roles are not secure multi-user authentication or access control.
- P2P architecture requires device pairing, trusted fingerprint confirmation, protected private keys, authenticated user identity, per-action authorization, replay protection, encrypted transport, durable message queue, delivery receipts, and audit logs.
- AES-256-GCM message helper and Ed25519/X25519 pairing/key-agreement foundations are code modules, not an operational messenger. Do not use real confidential customs data until end-to-end security and runtime tests are complete.
- A valid self-signature proves key possession only; it does not prove that a device belongs to an authorized employee or office.
- Keep backups distinct from synchronization. Sync requires idempotent event IDs, acknowledgements, conflict handling and resumable encrypted attachments.

## Development workflow
- Work against main and explicitly pass branch main on every GitHub create/update.
- Fetch current file and SHA before every update; verify resulting commit on main.
- Inspect GitHub Actions after changes. Never report tests passed until the run concludes success.
- Keep this file and README aligned with real implementation. Distinguish implemented, tested, design-only, and blocked features.
- Never claim PAMS is complete, secure, or production-ready without full verification.

## Current stage (2026-12-12)
- Core UI and modules exist, with multiple test suites.
- SQLite migrations and desktop bridge exist for several records.
- Tariff catalog is draft only; official calculation must await approved source material.
- Assessment offender employee range 1–20 and selected fee-line comparison are implemented in prior commits.
- Global search was implemented; confirm source-record navigation in runtime.
- P2P protocol and signed-envelope foundation exist.
- AES-256-GCM message encryption helper exists and its Actions run passed.
- Device pairing and X25519/HKDF key agreement helper plus tests/docs were added; the canonical numeric serialization fix passed CI.
- SQLite trusted-device registry added in migration 007: signed request registration as pending, public-key/fingerprint persistence, five-minute hashed one-time challenge, replay prevention, approval only after challenge consumption and exact full fingerprint, revocation with reason, and append-only audit events. GitHub Actions run 48965457523 completed successfully (68 tests passed).
- The trusted-device registry is not connected to Electron IPC/UI. Operational peer transport, OS-protected private-key persistence, and working messenger UI are still not implemented.
- Desktop local authentication foundation added: migration 008 adds user roles and persistent lockout fields; first-run single-admin setup, salted scrypt password hashing, 15-minute lockout after five consecutive failures, append-only login audit events, in-memory window-bound sessions with eight-hour idle expiry, and top-level local-frame/session guards on all current database IPC handlers. Browser demo remains unauthenticated.
- Authentication does not yet provide additional-user administration, password reset/change, or main-process role/per-module permission enforcement. All authenticated users currently share the same database IPC access. Legacy non-scrypt password hashes need a controlled reset path. Do not use confidential data yet.


## 2026-12-12 — Administrator user management and IPC permissions

Added persistent local user administration to the Electron desktop application:
- Administrator can create named user accounts with unique usernames and initial passwords.
- Roles are administrator, manager, and user. New accounts are manager or user; the initial administrator role is protected.
- Administrator can grant/revoke granular module permissions from the shared permission catalog, change manager/user role, activate/deactivate accounts, and reset another user's password.
- User changes are audited. Password reset and deactivation revoke active sessions for that account.
- Authentication responses and session objects carry permission snapshots. Main-process IPC refreshes role and permissions from SQLite on each protected operation and denies unauthorized operations.
- A user administration UI is available under the Users module in desktop mode; it supports permission groups, individual permission toggles, role/status controls, and password reset.
- Migration 009 adds user display names. Permission catalog is seeded into SQLite.
- Tests added: user management, UI permission catalog parity, JavaScript syntax and expanded IPC guard checks.
- GitHub Actions run 48967157167 passed all 85 tests before the UI parity test was added. The latest parity test still requires a fresh workflow run.
- Browser fallback remains a demo/non-secure account model; administrator account management is desktop-only.
- Permission enforcement currently covers database IPC handlers implemented so far. Many planned modules (messaging, task management, live activity, sync, reports, employee records, etc.) do not yet have their full persistent IPC services, so their catalog permissions do not mean those modules are implemented.
- UI permission snapshots can remain stale in an already-open renderer after an administrator changes another user's permissions; main-process checks remain authoritative. A session refresh/relogin UX should be added.
- Security is not production-certified. Electron runtime/manual multi-account tests and full Windows installer testing remain outstanding.


### Follow-up verification — 2026-12-12
- User permission editor now derives its groups from the same catalog definitions as the persisted permission keys; parity test confirms all catalog permissions appear exactly once.
- Global search is now filtered in the main process by the caller's permitted module pages. A user with dashboard search permission cannot retrieve companies, declarations, assessments, audit events, employees, violations, or payments unless the corresponding module-view permission is also granted. Administrator sees all indexed categories.
- GitHub Actions run 48967560263 completed successfully: 87 tests passed, 0 failed. This includes the permission catalog parity test and module-scoped global search test.
- This is automated Node/SQLite and static-source verification, not a manual Electron UI or multi-device network test.


## Authentication improvements (2026-12-12)
- Desktop authenticated sessions now use a 15-minute idle timeout; the renderer tracks pointer, keyboard, wheel, and touch activity and informs the main process. The main-process session expiry remains authoritative for guarded IPC.
- Login screen includes a password-recovery request form collecting username, full name, father's name, personnel/file number, management, and customs office.
- Requests are stored locally in SQLite and visible only to the administrator in User Management. Requests do not reveal whether a username exists and do not reset or transmit passwords.
- Administrator must verify the employee's identity, use the existing admin password-reset action to set a temporary password, deliver it in person, then mark the request as physically issued. Audit events record request and admin status changes.
- Migration 010 creates the password recovery request queue. The feature is desktop/SQLite only; browser preview has no secure account recovery.
- GitHub Actions run `48968365665` passed 91/91 automated tests, including the 15-minute session expiry and password recovery request lifecycle. Electron runtime/UI testing is still outstanding.
- Recovery requests are stored in each computer's local SQLite database. Until P2P message/sync transport is implemented, a request submitted on another workstation will not automatically appear on the administrator's workstation.


## Customs-office access control (2026-12-12)
- Migration 011 backfills declaration customs_office_id where the existing free-text office label exactly matches a registered office name; creating a matching office later also backfills legacy declarations.
- Admin can create customs offices and assign each non-admin account zero, one, or multiple active offices through User Management. Admin role implicitly sees all offices; no office assignment for a non-admin means deny all office-scoped records.
- Declaration create/edit/list/delete paths enforce allowed office IDs in the main-process IPC and database layer. Non-admin declarations require a registered active office selected from their assigned offices.
- Assessment snapshot list/get/save is restricted by the linked declaration's office. Non-admins cannot read unlinked legacy assessment records or create new unlinked assessment records.
- Global search filters declarations, assessment snapshots/items/attachments, violations and payments by office. Audit search is intentionally hidden from non-admin office-scoped accounts until audit events can be reliably linked to a customs office.
- Company master records remain shared across offices; employee search uses each employee's customs_office_id. Admin retains all-office access.
- Legacy admin declarations may remain unlinked if their old free-text office name does not match a registered office. They remain visible to admin, but are denied to non-admins until corrected/linked.
- Office assignment UI and database enforcement have automated coverage. Manual Electron desktop UI testing, real data migration testing and end-to-end authorization testing across separate Windows accounts remain outstanding.


## Local messaging implementation (2026-12-12)
- Migration 012 extends the existing conversation/message tables with conversation membership, update timestamps, sender compatibility, message attachments, and encrypted app-secret storage.
- Desktop UI now includes an internal messenger page, direct conversations, group creation, message history, unread counts, read timestamps, and manual refresh.
- Main-process IPC validates signed-in session, messaging permissions, and conversation membership for every list/read/send/download action. Renderer cannot submit arbitrary SQL.
- Message bodies use AES-256-GCM. The local 32-byte message key is stored only after encryption with Electron safeStorage (Windows OS-protected storage; other platforms require safeStorage availability). If OS encryption is unavailable, messaging fails closed.
- Attachments (PDF, common images, text, DOC/DOCX, XLS/XLSX) are encrypted before SQLite persistence, limited to 5 MiB each and 5 files per message / 10 MiB total; SHA-256 is verified after download.
- The current messenger is local to a single PAMS installation and its Windows user profile. It does not yet send messages between separate computers, has no UDP discovery/TLS peer transport, no cross-device key exchange, and no automatic background refresh/push notifications. The UI clearly labels this limitation.
- Group membership is fixed at creation in this first phase; member add/remove, announcements, message edit/delete, delivery receipts across peers, and real-time presence remain future work.
- Do not use confidential cross-office messaging as if it were networked or end-to-end synchronized. Validate Windows safeStorage behavior and attachment round-trips on a real desktop before operational use.

- Messaging validation: GitHub Actions run 48970882623 completed successfully with 99 tests passing and zero failures. This is an automated test baseline only; Electron safeStorage and file-picker round trips still require Windows desktop runtime testing.


## LAN discovery milestone (2026-12-12)
- Added `domain/lan-discovery.js`: strict, bounded discovery packet parser. Packet includes only protocol/version, random process instance UUID, generic device label, UTC timestamp and nonce; no username, employee data, office name, file, message or record content.
- Added `desktop/lan-discovery.js`: UDP IPv4 discovery listener/broadcaster on port 41234; enumerates local IPv4 subnet broadcast addresses and global broadcast, sends every five seconds, rejects self/stale/malformed packets, deduplicates nonces, and expires peers after 30 seconds.
- Main process starts and closes discovery service with app lifecycle. IPC listing is protected by `sync.view_peers`; renderer receives only a read-only list. New Network and Devices UI shows discovered peers as explicitly unverified and lists already registered device identities.
- This is **discovery only**, not a connection or pairing protocol. UDP packets are unauthenticated hints and can be spoofed. No TCP/TLS transport, peer handshake, message delivery, synchronization, or attachment transfer between computers is enabled. Never treat a discovered peer as trusted.
- Automated tests cover packet bounds, schema, UUID, self filtering, clock skew, broadcast address enumeration. Test discovery on separate Windows computers and segmented/guest Wi-Fi networks before operational use; Windows Firewall may require an approved inbound UDP rule for port 41234.


## Device identity and pairing request exchange (2026-12-12)
- Device Ed25519 signing and X25519 exchange private keys can now be serialized/restored by `domain/device-pairing.js`. Electron main process creates a persistent installation identity and protects the serialized private keys with OS-backed `safeStorage` before storing them in SQLite `app_secrets`. If OS encryption is unavailable, identity creation fails closed.
- Network UI lets an authorized operator create a signed public pairing request and copy its JSON to another computer. It can import a peer's signed public request and register that peer as pending. Pairing request schema, challenge encoding, signatures and unknown fields are validated; import is audited with the authenticated actor.
- The public pairing request contains public keys, fingerprint, random challenge and signature only. Private keys are not included.
- Important: importing a request does not approve the device. The registry leaves it pending; secure challenge-response over an authenticated transport, out-of-band fingerprint verification and explicit administrator approval are still required. No approve action is exposed yet.
- Current discovery and pairing-request exchange are separate from actual peer connectivity. No TCP/TLS or encrypted peer data transport is enabled.

 
## Single active account session policy (2026-12-12)
- User requirement: one account may be signed in from only one place at a time; a second simultaneous login must be denied.
- Implemented in the Electron main-process session manager: one active window/session per user ID within a single running PAMS installation. A second window/login receives USER_ALREADY_ACTIVE; logout, window destruction/navigation, and 15-minute idle expiry release the lock. The main process remains authoritative for guarded IPC.
- Automated unit tests cover concurrent login denial, logout release, idle-expiry release, window destruction, and replacement of a session in the same window.
- Important architecture boundary: each computer currently has its own local SQLite database and there is no operational peer-to-peer authentication/lease transport. Therefore this local implementation cannot yet guarantee one active login across separate computers/offices. Global enforcement requires a reachable coordination authority or a secure P2P session-lease protocol with authenticated user identity, signed leases, expiry/renewal, replay protection, and fail-closed behavior when connectivity/lease authority is unavailable. Until then, do not claim cross-computer single-login enforcement.
- Browser preview remains a demo and is not covered by this control. Multi-window Electron runtime and cross-device tests remain outstanding.


## Excel assessment-form decisions — user confirmed (2026-12-12)
The user supplied these decisions for mapping the uploaded Excel assessment workbook into PAMS:
- Electronic fee code 49: selectable option in each assessment (the operator selects the applicable form fee, attachment fee, or combination as configured); do not assume both automatically.
- Weight/scale fee and export wire-seal fee: calculate per vehicle; capture vehicle count and multiply by the applicable per-vehicle amount.
- Soil fee: calculate per vehicle; capture vehicle count and select the applicable local/foreign amount. The workbook's local/foreign amounts (2,500/5,000 AFN) remain sample draft values until officially confirmed.
- Rounding: nearest whole AFN (nearest integer; exact tie behavior should be explicitly tested/documented before production).
- Land fee (rasm-ul-arziya): calculate calendar-day difference from T1 registration date to exit date. Do not silently include both endpoints; default elapsed calendar-day difference is exit date minus registration date, and display the calculated day count for review.
- Additional user notes: none supplied.
- These choices define calculation behavior only; they do not approve the workbook's sample rates, bases, amounts, exemptions, or legal applicability. Unconfirmed catalog entries remain draft/disabled pending an authoritative approved source.


## Excel assessment rules — initial domain implementation (2026-12-12)
- Added `domain/excel-assessment-rules.js` with pure functions for: (1) selectable electronic fee components (none/form/attachment/both), (2) per-vehicle fixed fees using caller-supplied approved amounts and vehicle count, (3) nearest whole-AFN rounding from integer pul with half-up ties, and (4) elapsed calendar-day difference for ISO Gregorian dates.
- Added `tests/excel-assessment-rules.test.js` covering selection behavior, per-vehicle multiplication, nearest-AFN rounding, leap dates, and invalid date/range rejection.
- The module deliberately does not hardcode workbook sample rates/amounts. In particular, local/foreign soil-fee amounts remain unapproved inputs; electronic form/attachment amounts must come from an approved configuration.
- Important remaining integration work: connect these helpers to the assessment UI and persisted calculation snapshot; collect vehicle count and selectable electronic components; ensure the T1/exit date fields are stored and passed as Solar Hijri YYYY/M/D. The calendar helper now supports Solar Hijri dates directly and also supports Gregorian ISO dates only when calendar:"gregorian" is explicitly supplied. Confirm vehicle count semantics for each per-vehicle line during UI integration.
- The new test file has been committed, but a GitHub Actions run has not yet been confirmed for these commits. Do not report these tests as passing until CI completes.

- Follow-up: the calculation module now includes direct Solar Hijri conversion for dates such as 1404/1/1, defaults to Jalali mode to match the workbook, and has an explicit Gregorian mode. The browser export is guarded for both Node tests and renderer use, and index.html loads the module before app.js.
- UI fields and persisted assessment integration are not yet connected. Automated tests have been committed but no Actions run for this new test suite has been located/confirmed; treat the module as unverified until tests execute.

- Land-fee helper added: `calculateLandFee` takes the approved item-product base and daily rate as explicit inputs, computes elapsed Solar Hijri calendar days, then rounds the final amount to the nearest whole AFN. The workbook's sample 0.5% daily rate is not hardcoded or activated; it appears only in a test as a supplied example input.
- The nearest-AFN helper uses BigInt arithmetic and rejects rounded results outside the safe integer range. Tests now include a Solar Hijri 60-day example and land-fee arithmetic.

- CI verification update: GitHub Actions run 48974395374 executed 116 tests; 115 passed and one failed because a test expected one day between Jalali 1403/12/29 and 1404/1/1, but 1403 is a leap year and the correct elapsed difference is two days. The test expectation was corrected in commit 663a27c24dfbee22a3689da6902b561a198f799a. A fresh CI result for the corrected commit has not yet been found; do not mark the suite green until rerun.

- Second CI attempt (run 48974455108): 115/116 passed. The remaining failure was an incorrect test case: Jalali month 2 has 31 days, so 1404/2/31 is valid. The invalid-date test was corrected to 1404/7/31 (Jalali months 7–11 have 30 days) in commit d697b7635257175473df789f8ff1e1a96a519b45. A fresh run for this corrected test commit is pending discovery.

- Corrected CI verification: GitHub Actions run 48974507309 completed successfully. All 116 automated tests passed, zero failed, including the Solar Hijri date validation and land-fee calculation tests. This verifies automated Node tests only; the assessment UI integration and Electron runtime remain untested.


## Assessment fee form and SQLite integration — 2026-12-12
- Added an assessment-form section for vehicle count, per-vehicle scale/weight fee, wire-seal fee, local/foreign soil-fee choice and per-vehicle amount, selectable electronic form/attachment components, Solar Hijri T1 registration/exit dates, land-fee base and daily percentage rate.
- The form normalizes Persian/Arabic numerals in dates and sends raw inputs to the shared `calculateAssessmentFeeData` domain function. It previews per-fee totals and combined AFN total; incomplete or invalid T1/rate/vehicle inputs block finalization.
- Electron main process independently recalculates the fee bundle before accepting the assessment record; renderer-provided calculated totals are not trusted.
- Added migration 013 (`assessment_fee_json`) and updated SQLite save/list/get paths to persist and return the fee calculation snapshot. Audit metadata now records the total, vehicle count, soil selection, electronic selection and land calendar days.
- Assessment draft persistence now includes the new input fields; final confirmation and assessment history display the combined entered fee total.
- The amounts are operator-entered values pending approved tariff configuration. Workbook sample amounts are not automatically populated and must not be treated as official. No automatic rate catalog, admin approval workflow, or independent legal validation has been implemented yet.
- Automated tests added: shared fee-bundle cases and static integration checks for renderer/main/database syntax, form controls, main-process recalculation and SQLite migration wiring. First integration CI run exposed an argument-name mismatch in the per-vehicle helper; corrected in commit `8901db05818578aba9be1eb5755b93c9f57f68f8`. GitHub Actions run 48975247607 on commit `224647503d5d9a38c9de2e8792e1909523892a85` completed successfully: 121 tests passed, zero failed.
- Manual Electron UI testing, migration against an existing user database, and an end-to-end save/reopen check remain outstanding.


## T1 exemption-day handling — 2026-12-12
- Added an explicit exempt-days input to the assessment form. T1 elapsed calendar days, exempt days, and chargeable days are stored separately in the fee snapshot.
- Land-fee calculation now uses chargeable days = elapsed calendar-day difference (exit minus registration) − exempt days. It rejects an exemption count greater than elapsed days. T1 dates may also be recorded and day-counted without calculating a land fee, provided both dates are supplied.
- Added an in-memory SQLite test that executes the complete migration chain 001–013, verifies the `assessment_fee_json` column/default, and writes/reads a sample fee snapshot. GitHub Actions run 48975481615 for commit `cdbce40fed79732411939c081d4156c50d76497c` completed successfully: 122 tests passed, zero failed. This is an in-memory migration test; an actual existing user database and Electron runtime still require manual verification.
- GitHub Actions run 48975414075 for commit `5f07b2487f609228d5ce470d71fa5271090ae1a2` completed successfully: 122 tests passed, zero failed. This includes the exempt-day arithmetic and in-memory SQLite migration check.


## T1 service fee calculation (2026-12-12)
- Added a separate T1 service-fee input and T1 count. The calculation is per T1: operator-entered amount per T1 multiplied by entered T1 count.
- The workbook sample lists 1,000 AFN per T1. The UI does not prefill this value; operator enters the rate and count. It remains a draft input pending official tariff confirmation.
- T1 service fee is distinct from land/warehouse fee and contributes separately to the assessment fee total. Main-process recalculation and SQLite snapshot persistence use the shared fee calculation result.
- Automated unit coverage verifies multiplication, inclusion in total, and invalid count/amount rejection. Electron UI runtime verification remains outstanding.


## Education-aid and tire/axle fee calculations (2026-12-12)
- Added education-aid fee as a single per-declaration amount and tire/axle fee as an operator-entered per-pair amount multiplied by the entered tire-pair quantity.
- The workbook sample shows 200 AFN per declaration for education aid and 250 AFN per tire pair. The UI defaults all amounts and quantities to zero; sample rates are explanatory only and are not automatically charged pending official confirmation.
- Both fees are included in the shared calculation bundle, independently recalculated in Electron main process, and persisted with the assessment fee snapshot.
- Automated tests cover quantity multiplication, bounds, and inclusion in the assessment total. Electron runtime verification remains outstanding.

- Verification note: workflow run 48976632164 (on an earlier intermediate commit) failed because the calculation bundle did not yet return/include the new fee objects. The shared calculation function was subsequently rewritten to include T1 service, education-aid and tire-pair amounts in its returned calculation snapshot and total. A fresh CI result for the corrected head commit is still pending; do not treat this milestone as CI-passed yet.


## Conditional HSC/TSC comparison section (2026-12-12)
- Added violation type selection: none, other, HSC, TSC.
- HSC/TSC selection reveals two comparison panels: processed/declared and reviewed. Each captures tariff code, TC, percentage and price, based on the workbook example.
- Shared domain validation requires all eight comparison values for HSC/TSC. It records tariff-code and TC match flags and numeric percentage/price differences (reviewed minus processed).
- No tax, penalty or debt is inferred from these differences. Official tariff/legal formulas are still required before any such calculation.
- Comparison data is included in the assessment fee data snapshot and therefore follows existing main-process recalculation and SQLite persistence. Automated tests were added; current CI status and Electron runtime testing remain unverified.

- UI follow-up: comparison preview now validates independently of unrelated fee/T1 inputs. Reset returns the violation selector to none and clears HSC/TSC text and numeric fields. Integration assertions cover the conditional controls and shared comparison rule.
- CI status: no workflow run was returned for the latest HSC/TSC commits, so these new tests have not yet been confirmed by GitHub Actions. Electron/manual runtime verification remains outstanding.


## Administrator tariff versioning foundation (2026-12-12)
- Added SQLite migration 014 with versioned tariff records: fee code, label, unit, amount in pul, effective date, draft/approved status, version number, creator/approver and timestamps.
- Added database functions to create admin-only drafts, approve drafts, list all versions and retrieve approved tariffs effective on a given date.
- Draft creation and approval create audit events. Approved versions are immutable through this API; a later revision is a new version.
- Exposed the functions through Electron main-process IPC and preload. Draft creation, approval and version listing require an active administrator; authenticated users can read the effective approved tariff list.
- Added an automated lifecycle test covering admin-only creation, draft invisibility to effective tariff lookup, approval, effective dates, invalid values and repeat-approval rejection.
- Important limitation: this is a backend foundation only. There is not yet an administrator tariff screen, and approved tariff values are not yet wired into the assessment form's amount inputs. No workbook sample rates were seeded or assumed to be official.
- CI and Electron runtime verification for migration 014 and the tariff lifecycle test remain pending.


## 2026-12-12 — Tariff administration interface
- Added a desktop-only administrator tariff management screen under System Settings.
- The screen creates tariff drafts with fee code, label, unit, AFN amount, effective date and source/decision notes.
- Amounts are converted to integer pul units before calling the existing main-process API.
- Drafts and approved versions are displayed with version/status; approval requires explicit confirmation.
- Main-process IPC and database continue to enforce administrator-only creation/approval; the UI is not treated as a security boundary.
- The screen warns that a draft is not an official tariff and unverified workbook sample values must not be approved.
- The tariff catalogue is not yet wired into assessment calculations. No sample workbook amounts have been seeded as official.
- Electron runtime verification and CI for this UI change remain outstanding.

- The assessment form now captures TIN, AIN, declaration registration date, T1 registration date and optional exit date at header level.
- Each item form now captures its violation type, write-off amount in USD and AFN, payment confirmation and remarks. Each item inherits the assessment's offender employee list as its associated offender details.
- One finalization action passes a single header and one child row per saved item to SQLite.


## Assessment register history milestone — 2026-12-12
- Reworked the finalized assessment history into a register table with parent/header columns: assessment number, company, TIN, AIN, declaration registration date, T1 registration date and exit date.
- Each assessment now renders one child row per item for item number, goods description, violation type, associated offender details, write-off USD/AFN, payment confirmation and remarks. Header and evidence-action cells span the number of child rows; empty exit dates display as an em dash.
- Desktop SQLite history listing now returns normalized child rows from `pams_assessment_register_items`, not just the assessment header. Browser-only preview uses a best-effort fallback from locally archived draft item data.
- Main-process assessment IPC validates register header field lengths, item-row count and field lengths, decimal-only USD/AFN amounts, and offender details associated with every item. The effective tariff read IPC now requires administrator authorization, matching the security-baseline test.
- Fixed malformed literal escape sequences in the settings renderer that caused `app.js` syntax checks to fail.
- Added automated coverage for migration 015 header/child-table persistence and the register history columns/rendering. GitHub Actions verification is pending for this commit; do not claim the tests pass until the run completes.
- Per-item offender assignment is now available: select one or more of the assessment-level offender employees for each item; selection is retained in the recoverable draft and persisted as the item-specific offender JSON. At least one offender is required per item. Existing drafts without an item-specific selection retain a compatibility fallback to all assessment offenders. The write-off amounts are recorded as entered and are not inferred from fee totals. Electron runtime, real database migration upgrade, and multi-item end-to-end save/reopen tests remain outstanding.

- Register header dates now use Solar Hijri text entry. T1 registration and exit dates are synchronized with the corresponding land-fee date inputs so the register and fee snapshot do not silently diverge. TIN, AIN, declaration date, T1 date and exit date are included in recoverable drafts.

- Legacy compatibility: assessments created before migration 015 do not have normalized child rows. History/list and detail reads now reconstruct display rows from the existing `items_json` snapshot, so older records remain visible in the new register instead of appearing blank.
- GitHub Actions run 48979504926 completed successfully: 127 automated tests passed, zero failed. This run includes the register migration/history tests, Jalali header-date controls, draft recovery assertions, and per-item offender-selection checks. The later legacy-history fallback change still requires its own CI run.

- Follow-up verification: GitHub Actions run 48979598886 completed successfully on the legacy-history compatibility test commit. All 127 automated tests passed, zero failed. This confirms the new register history tests and legacy JSON-to-display fallback at the automated test level; it does not replace Electron runtime or real-user-database migration testing.

## Assessment register follow-up — 2026-12-12
- Aligned the SQLite persistence layer with the form and Electron IPC: assessments can now contain up to 200 items, matching the user-facing selector (previously the DB layer stopped at 100).
- Added a separate required “detailed goods description” field for every item. It is retained in drafts, restored when editing, passed into normalized register rows, and shown in history; short item title remains separate.
- Fixed invalid duplicated closing `</select>` markup in the item-count selector and corrected the item form's line-break markup.
- After saving a temporary item, the next item's default offender selection is now persisted, avoiding restoration of the previous item's selection as the new current selection.
- Added a real SQLite integration test that initializes all migrations, saves a 200-item assessment, reads it through both history list and detail APIs, and checks item-level descriptions, offender details, write-off values, remarks, and header fields. The test is awaiting a clean CI run after a test-assertion syntax correction.
- Main-process validation now ensures each item's selected offenders are a subset of the assessment-level offender roster and prevents duplicate offender associations within an item.
- Electron interactive runtime and Windows installer testing remain outstanding.

- CI verification: GitHub Actions run 48980033448 completed successfully with 128 tests passed and zero failures. It includes a live SQLite initialization/save/list/detail test for one assessment containing 200 register items, plus item-specific offender association validation. A later browser-archive rendering adjustment is covered by a follow-up test run still pending.

## Offline database backup milestone — 2026-12-12
- Desktop backup button now creates a consistent SQLite snapshot using `VACUUM INTO`, verifies the snapshot with `PRAGMA integrity_check`, checks required PAMS tables and schema version, and saves it through the native Windows file dialog.
- Desktop restore is administrator-only. It validates the selected backup before changing the active database, stages a copy, preserves the current database as a pre-restore rollback file, reopens/migrates the restored database, invalidates existing sessions, and requires users to sign in again.
- If restore initialization fails, the handler attempts to restore the pre-restore database and reopen it. The previous database file is retained after successful restore as an additional recovery copy.
- Browser preview keeps its separate JSON/localStorage backup behavior; desktop backup operates on the SQLite database.
- Backup files contain sensitive business data and are not encrypted in this version. The UI warns users to store them securely. OS-protected device/messaging keys may not be portable to a different Windows account or computer.
- Automated backup tests verify SQLite snapshot creation, integrity/schema validation, rejection of invalid files, and administrator-only IPC exposure. GitHub Actions run 48980425678 passed 131 tests with zero failures.
- Important remaining verification: native Windows file dialogs, actual restore/rollback behavior, and end-to-end backup/restore against a real Electron profile still require a Windows runtime test. Do not treat backup/restore as production-certified yet.

- Follow-up restore verification: the restore/rollback sequence has been extracted into a database-layer helper and is now exercised against a real temporary SQLite profile. The test confirms the selected snapshot replaces post-backup schema/data changes, preserves the pre-restore database file, and blocks selecting the active database itself as the restore source. GitHub Actions run 48980618748 passed 132 tests with zero failures.
- Restore path comparison also resolves filesystem aliases before allowing replacement. Native Windows dialog interaction and restore against a user's live Electron profile remain manual verification items.

- Backup UI follow-up: desktop backup/restore buttons are hidden for non-admin users as well as being protected by main-process admin checks. Export prevents selecting the active SQLite database as the destination, resolves existing destination symlinks, and only permits an overwrite when the native save dialog has confirmed the selected existing file (extension-appended collisions are rejected). GitHub Actions run 48980991774 passed 132 tests with zero failures.

- Register date behavior refinement: a T1 registration date may be saved without an exit date when no land-fee calculation applies; an exit date without its T1 registration date is rejected, and land-fee inputs still require both dates. This matches the requested dash/blank exit-date behavior for non-land-fee assessments. The Solar Hijri calculator now accepts Persian and Arabic-Indic numerals as well as ASCII digits, matching the Dari/Persian date-entry examples.

- CI verification for the date refinements: GitHub Actions run 48981367517 passed 132 tests with zero failures. Coverage includes T1 registration date without exit date when land fee is absent, rejection of exit date without registration date, and Persian/Arabic-Indic Solar Hijri digits.

- Existing-database upgrade verification: a new automated test constructs a genuine schema-v14 SQLite profile, inserts a legacy assessment, runs the normal initialization path, and verifies migration 015 upgrades it to schema 15 without losing the old assessment. GitHub Actions run 48981610545 passed 133 tests with zero failures.

- Cross-platform test check: on the Windows runner, GitHub Actions run 48981898782 passed the automated test step after normalizing CRLF line endings in the permission-catalog parity test. The same run is continuing with the NSIS installer build; installer success is not yet confirmed.

## Windows installer build verification — 2026-12-12
- Added automatic Windows installer workflow on main-branch changes affecting application, desktop, domain, database, tests, or package configuration. The workflow runs the automated suite, packages an x64 NSIS installer, and uploads the executable as a 14-day artifact.
- First successful Windows packaging run: GitHub Actions run 48982114802. Windows test step passed all 133 tests; `electron-builder --win nsis --publish never` completed and artifact upload succeeded.
- Artifact: `PAMS-Windows-Installer`, 91,558,189 bytes, expires 2026-12-26. Installer filename reported by electron-builder: `PAMS Setup 1.0.0.exe`. SHA-256 artifact ZIP digest: `a5ab782210c11a24c57246ba13b25d097d68bc6e6952f97a6bbe94e5537126bb`.
- Installer is currently unsigned because no code-signing certificate is configured, and electron-builder uses its default Electron icon because no PAMS application icon asset is configured. A Windows SmartScreen warning may appear. This build proves packaging, not full interactive Electron acceptance or production readiness.
- The first packaging attempt produced the installer but failed when electron-builder tried implicit GitHub publishing without a token. The build script now explicitly uses `--publish never`; the successful run above confirms artifact-only packaging works without a publishing token.

## Electron renderer-origin hardening (2026-12-12)
- Added a shared strict renderer URL validator that permits only the exact packaged `index.html` path (including same-page hash navigation), rejects sibling/local lookalike HTML files and remote URLs, and normalizes Windows path case.
- Electron IPC frame validation and navigation allowlisting now use this exact-path check rather than a broad `file://` plus `index.html` substring match.
- Added automated tests for the trusted entry point, hash navigation, local lookalikes, remote URLs, malformed input and wrong expected paths.
- This hardens the renderer boundary; it does not certify the whole application or replace manual Electron runtime/security testing.

## Company deactivation permission alignment (2026-12-12)
- Found a UI/permission-catalog mismatch: the company list checked the nonexistent `companies.delete` permission while the catalog and Electron main-process IPC correctly used `companies.deactivate`.
- Updated the renderer check to `companies.deactivate` so delegated staff can use the action when explicitly granted that permission; main-process enforcement remains authoritative.
- Added a regression test verifying the renderer check, catalog key and absence of the obsolete permission key.
- Admins continue to bypass individual permission checks under the existing admin policy.

## SQLite-based offender reporting (2026-12-12)
- Added `listAssessmentViolationEntries` to derive report rows from saved assessment register items in SQLite, using the per-item offending-employee selections, violation type, write-off AFN amount, declaration number, assessment date, and linked company identifiers/TIN/AIN.
- Added two authenticated IPC report endpoints: employee report requires `employees.view`; company report requires `companies.view`. Both apply the current user's customs-office scope through the existing scoped assessment query.
- Added employee offender report under the Employees module: name, father's name, personnel number, declaration number, date, violation/item description, per-row AFN amount, grouped offence count and total AFN amount.
- Added company offender report under the Companies module: company name, TIN, AIN, distinct assessment count, offence-row count, total AFN amount, and declaration/date/item detail rows.
- Amounts are sourced only from each register item's `writeOffAfn`; missing values contribute zero to totals rather than substituting the overall assessment difference. Offence counts are register rows with a violation type, offending employee, or positive AFN amount.
- Added regression test `tests/offender-reports.test.js` for SQLite source, required fields, permission gates, customs-office scoping, preload bridge and UI.
- Reports are read-only and do not create duplicate offender records. Existing browser-only employee/company records are not merged into the SQLite offender reports.
- Follow-up correctness guard: offender reports use only each register row's explicit `offenderEmployees` selection; they do not copy the assessment-wide offender list onto every item. Legacy assessments continue to use the existing per-row fallback created by `listAssessmentRecords`.
- Grand-total safeguard: the employee report's overall offence count and AFN sum are calculated once per register item, not by adding each employee's assigned item amount; this avoids double-counting a single item when multiple employees are named. Per-employee subtotals still show the full amount associated with that employee's recorded item.

## Company offender report field simplification (2026-12-12)
- Reworked the Companies offender report into one flat row per saved offending assessment-register item, rather than separate company summary and detail tables.
- Displayed fields are serial number, company name, TIN (identification number), AIN, declaration number, declaration registration date, and write-off amount in AFN.
- Removed the separate case-count, offence-type, and company grouping columns from this report.
- The two headline totals are the number of offending register rows and the sum of their AFN write-off amounts.
- Added an explicit `declarationRegistrationDate` data field sourced only from `assessment.declarationRegisteredAt`; the company report no longer substitutes assessment save time for declaration registration date.
- Updated regression assertions for the exact requested columns and date source.

\n## Employee offender report: multiple employees on one violation item (2026-12-12)
- The employee offender report displays exactly one table row per offending assessment-register item, even when two or more employees are linked to that item.
- The employee cell lists every linked employee's name, father's name, and personnel number together; a single item is no longer expanded into duplicate rows or separate per-employee summary entries.
- Violation count and total AFN amount are calculated once per register item, preventing double-counting when multiple employees are involved.
- Search checks all linked employees' names, father's names, and personnel numbers.
- Added regression assertions for the single-row-per-item design and combined employee details.


## Company offender report column adjustment (2026-12-12)
- Removed the AIN column from the company offender report table.
- Renamed the declaration-number column heading to «نمبر ثبت اظهارنامه».
- Kept the remaining company report fields, date, and violation amount unchanged; updated the empty-table column span and regression tests.

## Offender report refinements and Windows package verification — 2026-12-12
- Employee offender report refinement: each offending register item appears once; all linked employees' names, fathers' names, and personnel numbers are shown together. The violation count and amount are counted once per item.
- Company offender report refinement: removed AIN from the displayed columns and renamed the declaration column to «نمبر ثبت اظهارنامه». Remaining fields and totals are unchanged.
- Latest commit verified by CI: `4fb43b335eb492d30bce80afe8dc4c0456d49123`.
- GitHub Actions test run `48983987708` completed successfully. Windows installer run `48983987699` also completed successfully, including its automated test step, NSIS build, and artifact upload.
- Installer artifact: `PAMS-Windows-Installer` (91,559,846 bytes), expires 2026-12-26. SHA-256 ZIP digest: `c3d72823b1a23e7dc582777024348052fbaad34285e695432526e29ad1b80e77`.
- This verifies automated tests and packaging only. Manual Electron UI, real Windows account, backup/restore, and end-to-end workflow checks remain necessary before production use.


## Assessment database layout aligned with uploaded workbook (2026-12-12)
- Reviewed the uploaded `1.xlsx` workbook: 18 columns covering assessment serial/company identifiers and dates, then per-item goods/violation, offender identity, write-off amounts, payment confirmation, unpaid amounts, and remarks.
- Existing normalized SQLite design already stores assessment/company/TIN/AIN/declaration/T1/exit data on the assessment header, and item number/goods/violation/offender details/personnel number/management/write-off USD and AFN/payment confirmation/remarks on each item row. Multiple employees remain stored together in the item offender JSON.
- Added migration 016 with a dedicated `unpaid_amounts` column on each assessment register item, plus an input on the assessment form. The value is retained through save, history/detail reads, edit, and draft reset flows.
- No workbook sample records were imported; the workbook is used as the target structure only. Legacy records migrate with an empty unpaid-amount field.
- Automated CI and Windows installer verification are required before considering this change verified.

- Backup compatibility follow-up: the SQLite backup validator's supported schema ceiling is advanced to version 16 alongside migration 016, so newly upgraded databases remain eligible for backup/restore validation.


## Terminology update — declaration registration number replaces AIN (2026-12-12)
- The assessment form, finalized assessment register, company offender report search, and report data now use the single field «نمبر ثبت اظهارنامه» (the existing declaration number) wherever the old AIN identifier was previously shown.
- TIN remains a separate tax-identification field and is not renamed.
- The legacy SQLite `ain` column from migration 015 is retained only for backward compatibility with existing database files; the current UI, save flow, report queries, and new assessment records no longer capture, display, or use it.


## رابط گفتگو با همکاران
- نام ماژول و عنوان ناوبری به «گفتگو با همکاران» تغییر کرد.
- نوار بالایی شامل انتخاب حالت حضور چهاررنگ (آماده/سبز، مشغول/سرخ، در جلسه/زرد، بیرون از دفتر/فولادی)، کلید بی‌صدا/فعال‌سازی صدا و خروج از صفحه گفتگو است.
- سه زبانه «گفتگوها»، «آنلاین» و «اطلاعیه» افزوده شد. تنظیم حالت حضور و بی‌صدا بودن فعلاً در همین دستگاه ذخیره می‌شود؛ وضعیت آنلاین زنده همکاران و توزیع اطلاعیه‌ها تا تکمیل همگام‌سازی شبکه‌ای فعال نیست.

 
## Payment reporting to central office — 2026-12-12
- Added a per-payment action «به مرکز راپور داده شد» in the payments module. Confirming it records `reportedToCenter` and `reportedToCenterAt`; it removes the payment only from the pending-report list, not from storage or payment history data.
- The payments module now lists only payments not yet reported to the center. Legacy payment records without the new fields are treated as unreported.
- Added a dashboard section/card showing the count, total amount, and itemized list of payments still awaiting central reporting. The card refreshes when the dashboard opens and after a payment is created or marked reported.
- All recorded payments, including those reported to the center, remain included in paid totals and in the calculation of outstanding violation balances. Unpaid balances are not cleared by reporting a payment.
- This change is currently in browser/localStorage payment UI, not a new SQLite payment workflow. Cross-device synchronization is not implied.


## ساعت، تاریخ و تقویم دوگانه رابط اصلی — 2026-12-12
- کنترل تغییر حالت روشن/تاریک از قبل در نوار بالایی موجود بود و تنظیم آن در دستگاه کاربر ذخیره می‌شود؛ همان کنترل حفظ شده است.
- ساعت دیجیتال زنده با کلیک بین نمایش ۱۲ و ۲۴ ساعته تغییر می‌کند؛ انتخاب ۱۲/۲۴ ساعته در localStorage همان دستگاه حفظ می‌شود.
- ساعت عقربه‌ای در کنار ساعت دیجیتال افزوده شد و هر ثانیه با منطقه زمانی کابل تازه می‌شود.
- تاریخ نوار بالا نام روز هفته و تاریخ شمسی و میلادی را نشان می‌دهد.
- پنجره تقویم دوگانه اجازه انتخاب تاریخ میلادی از تقویم ورودی و تبدیل خودکار به شمسی، یا واردکردن تاریخ شمسی (سال/ماه/روز) و تبدیل به میلادی را می‌دهد. ارقام فارسی، عربی و انگلیسی در ورودی شمسی پشتیبانی می‌شوند.
- این قابلیت‌ها محلی و آفلاین‌اند و برای تبدیل تاریخ از تقویم فارسی پشتیبانی‌شده در موتور JavaScript استفاده می‌کنند؛ آزمون تقویم روی تاریخ‌های کبیسه و نسخه‌های هدف Electron/Windows لازم است.


## آزمون تبدیل تقویم شمسی و میلادی — 2026-12-12
- آزمون‌های خودکار جداگانه برای آغاز سال شمسی در چند سال، طول ماه‌ها، اعتبار روز ۳۰ حوت در سال کبیسه، رد تاریخ نامعتبر، رفت‌وبرگشت تبدیل و ارقام فارسی/عربی/انگلیسی افزوده شد.
- این آزمون‌ها منطق واقعی تبدیل تاریخ در `app.js` را اجرا می‌کنند و به‌جای حدس‌زدن قاعده کبیسه، از تقویم فارسی موتور JavaScript استفاده می‌کنند.
- این آزمون‌ها صحت منطق تبدیل را بررسی می‌کنند؛ آزمایش بصری پنجره تقویم و نسخه‌های نصب‌شده Electron/Windows همچنان لازم است.


## Authentication and network security documentation correction — 2026-12-12
- Corrected `docs/USER-AUTHENTICATION.md` to match the current Electron implementation: 15-minute idle session timeout, one active session per local account, administrator-managed user accounts/roles/permissions, main-process permission enforcement, customs-office scoping, and session revocation on user disable/password reset.
- Documented the current password-recovery boundary: requests are stored/reviewed locally and do not notify another computer.
- Clarified that LAN discovery and signed pairing requests are foundations only. Discovery is unverified; imported pairing requests remain pending; secure peer handshake and cross-device data transport are not active.
- Retained the production-use warning: no MFA, no completed P2P transport, and no certified encrypted portable backup/key recovery. OS-protected secrets may not be portable to another Windows account or device.
- No application behavior or permission logic was changed in this documentation correction.


## خوانایی فونت و اندازه متن رابط — 2026-12-12
- حذف بارگذاری اجباری فونت از Google Fonts تا رابط در حالت آفلاین به درخواست اینترنتی برای فونت وابسته نباشد.
- تعریف زنجیره فونت محلی/سیستمی سازگار با ویندوز و متن فارسی/دری: Segoe UI، Tahoma و Arial.
- افزایش اندازه متن پایه، سرعنوان‌ها، جدول‌ها، برچسب‌ها و تب‌های گفتگو همراه با line-height مناسب برای خوانایی بهتر.
- این تغییر فقط تایپوگرافی و خوانایی را بهبود می‌دهد؛ انتخاب مجموعه رنگی چهارگانه هنوز منتظر تأیید کاربر است تا با درخواست قبلی شش رنگ اشتباه نشود.


## بازطراحی داشبورد و کارت‌های آماری — 2026-12-12
- کارت‌های آماری به ابتدای محتوای داشبورد منتقل شدند تا شاخص‌های اصلی پیش از جستجوی جامع دیده شوند.
- کارت‌ها با ارتفاع و فاصله منظم، نوار رنگی ظریف، آیکون برجسته، عدد خوانا، سایه ملایم و حالت hover بازطراحی شدند.
- چیدمان دسکتاپ چهارستونه، تبلت و موبایل دو ستونه و نمایشگرهای بسیار باریک تک‌ستونه است.
- پنل جستجوی جامع، پرداخت‌های راپور‌نشده، نمودارها و جدول پرونده‌های اخیر حفظ شده‌اند؛ داده‌ها و منطق کاری تغییر نکرده است.
- این مرحله تغییر ظاهری HTML/CSS است و هنوز آزمون اجرای واقعی روی مرورگر/ویندوز انجام نشده؛ داده‌های آماری نمایشی فعلی همچنان نمونه هستند و نباید به‌عنوان آمار واقعی استفاده شوند.


## پیاده‌سازی رابط داشبورد مرجع تصویری — 2026-12-12
- نوار کناری به سمت چپ منتقل و با رنگ سرمه‌ای، برند PAMS و ناوبری فشرده بازآرایی شد؛ در موبایل منو به‌صورت کشویی از راست باز می‌شود.
- سربرگ آبی تیره، کنترل‌های مدیریتی، ساعت/تقویم، تم روشن/تاریک و هویت کاربر در همان سربرگ نگه داشته شدند.
- هشت کارت شاخص در بالای داشبورد قرار گرفتند و ظاهر آن‌ها با آیکون، رنگ شاخص، عدد درشت و گوشه‌های گرد هماهنگ شد.
- جستجوی جامع، پرداخت‌های راپور‌نشده، نمودارها، فعالیت‌های اخیر و جدول پرونده‌ها حفظ شدند.
- مقادیر کارت‌ها از API محلی SQLite برای شرکت‌ها، اظهارنامه‌ها و سنجش‌ها (در صورت موجود بودن) و از داده‌های محلی تخلفات/پرداخت‌ها خوانده می‌شوند؛ ارقام ثابت نمونه از کارت‌ها حذف شدند.
- فعالیت‌های اخیر از رویدادهای محلی ثبت‌شده پر می‌شود. وضعیت آنلاین کارمندان و پخش اطلاعیه‌ها هنوز به همگام‌سازی امن شبکه نیاز دارد و در این داشبورد جعلی نمایش داده نمی‌شود.
- نمودارها و جدول پرونده‌های قدیمی هنوز بخش‌هایی از داده‌های نمونه/نمایشی دارند و باید در مرحله بعد به داده‌های SQLite وصل شوند؛ داشبورد کاملِ عملیاتی محسوب نمی‌شود تا آن اتصال و آزمون ویندوز تکمیل شود.


## اتصال نمودارها و پرونده‌های داشبورد به SQLite — 2026-12-12
- داشبورد از APIهای مجاز preload برای فهرست شرکت‌ها، اظهارنامه‌ها، سنجش‌ها و اقلام دارای تخلف استفاده می‌کند.
- نمودار روند ماهانه از تاریخ ذخیره سنجش‌ها ساخته می‌شود و انتخاب ۶/۱۲ ماه آن را تغییر می‌دهد.
- نمودار حلقوی از نوع تخلف ثبت‌شده در اقلام سنجش گروه‌بندی می‌شود؛ نام و تعداد نوع‌ها از داده واقعی می‌آید.
- نمودار گمرک‌ها از نام گمرک در اظهارنامه‌ها و سنجش‌های موجود محاسبه می‌شود؛ هیچ ولایت یا رقم نمونه‌ای نمایش داده نمی‌شود.
- جدول پرونده‌های اخیر اکنون از سنجش‌های SQLite تغذیه می‌شود و جستجوی جدول روی شماره پرونده، نمبر ثبت اظهارنامه، شرکت و تاریخ عمل می‌کند.
- فعالیت‌های اخیر فعلاً آخرین سنجش‌های ذخیره‌شده را نشان می‌دهد، نه تمام audit events؛ API امن برای داشبورد هنوز لازم است.
- مبالغ تأییدشده از اقلام ارزیابی و مبالغ پرداخت‌نشده از فیلد unpaidAmounts محاسبه می‌شوند. پرداخت‌ها هنوز در localStorage هستند و جمع پرداخت‌شده صرفاً همان داده محلی را نشان می‌دهد؛ این مورد با SQLite همگام نیست.
- اگر داده‌ای موجود نباشد، نمودارها و جدول پیام خالی نشان می‌دهند؛ داده‌های نمایشی قبلی حذف شده‌اند.


## یکپارچه‌سازی تایپوگرافی و آیکون‌های خطی — 2026-12-12
- آیکون‌های منوی کناری از کاراکترهای متفرقه به SVGهای خطی داخلی با stroke یکسان تبدیل شدند؛ بدون وابستگی به CDN یا اینترنت.
- نشان برند PAMS و آیکون‌های هشت کارت آماری نیز با همان زبان بصری خطی هماهنگ شدند.
- فونت رابط با اولویت Vazirmatn، سپس IRANSans، Segoe UI و Tahoma تعریف شد تا در صورت نبود فونت محلی، fallback مناسب داشته باشد؛ هیچ دانلود فونت خارجی لازم نیست.
- اندازه و وزن عنوان‌ها، متن‌ها، جدول‌ها، دکمه‌ها، فاصله خطوط و حالت focus صفحه‌کلید یکپارچه شد.


## یکسان‌سازی آیکون کارت‌ها و ظاهر ماژول‌ها — 2026-12-12
- کاراکترهای متفرقه در هشت کارت شاخص داشبورد با SVGهای خطی اختصاصی جایگزین شدند؛ ضخامت خط، گردی انتها و اندازه در همه کارت‌ها یکسان است.
- برای SVGها از فایل داخلی HTML استفاده می‌شود؛ به فونت آیکون، CDN یا اتصال اینترنت وابستگی وجود ندارد.
- ظاهر عمومی صفحه ماژول‌ها، پنل‌های ثبت، سرعنوان فرم‌ها، ورودی‌ها، جدول‌ها و دکمه‌های عملیاتی با فاصله‌گذاری و اندازه متن هماهنگ شد.
- حالت تاریک برای پنل‌های ماژول و فرم‌ها نیز پوشش داده شد؛ ساختار داده و منطق محاسباتی این مرحله تغییر نکرد.
- فونت Vazirmatn و IRANSans در اولویت CSS قرار دارند، اما تا زمانی که فایل فونت در بسته برنامه تعبیه نشده باشد، نمایش آن‌ها وابسته به نصب بودن فونت در ویندوز است؛ fallbackهای Segoe UI، Tahoma و Arial حفظ شده‌اند.


## بهبود رابط صفحه سنجش و ارزیابی — 2026-12-12
- صفحه سنجش کلاس مستقل assessment-page گرفت تا استایل‌های آن به سایر فرم‌ها سرایت نکند.
- سلسله‌مراتب بخش‌های مشخصات پرونده، کارمندان متخلف، اقلام، محاسبات و ضمایم با سرعنوان‌های مرحله‌ای و حاشیه تأکیدی روشن‌تر شد.
- کارت هر کارمند، ورودی‌ها، انتخاب کارمندان مربوط به هر قلم، جدول اقلام و خلاصه محاسبات خواناتر و منظم‌تر شدند.
- جدول اقلام در نمایشگر کوچک اسکرول افقی دارد و در حالت تاریک نیز رنگ‌بندی خوانا دارد.
- منطق ثبت، فرمول‌ها، داده‌ها و اعتبارسنجی این مرحله تغییر نکرده است؛ تغییرات فقط رابط کاربری و CSS است.


## بهبود رابط شرکت‌ها، اظهارنامه‌ها، تخلفات و گزارش‌ها — 2026-12-12
- ماژول‌های شرکت‌ها، اظهارنامه‌ها، تخلفات و گزارش‌ها شناسه ظاهری مستقل دریافت کردند تا سبک‌بندی دقیق و بدون اثر جانبی ممکن باشد.
- سرعنوان‌ها، فرم‌های ثبت، جستجوها، جدول‌ها و کارت‌های آماری گزارش‌ها هماهنگ شدند.
- نمایش جدول‌ها در حالت تاریک و صفحه‌های کوچک نیز تنظیم شد.
- هیچ تغییری در مدل داده، قواعد تأیید تخلف، ذخیره پرداخت یا محاسبه گزارش‌ها انجام نشد.
- داده‌های تخلفات، پرداخت‌ها و گزارش‌ها در این ماژول‌ها همچنان از ذخیره‌سازی محلی مرورگر استفاده می‌کنند؛ این مرحله آن‌ها را به SQLite یا شبکه منتقل نکرده است.


## بهبود رابط پرداخت‌ها و مدیریت کارمندان — 2026-12-12
- ماژول پرداخت‌ها و عواید دارای شناسه ظاهری مستقل شد؛ فرم ثبت، جدول تراز پرداخت‌ها و فهرست راپورهای منتظر هماهنگ شدند.
- ماژول مدیریت کارمندان دارای شناسه ظاهری مستقل شد؛ گروه‌بندی صلاحیت‌ها، انتخاب همه صلاحیت‌های هر بخش، ابزار اعطای/حذف همه صلاحیت‌ها و جدول کارمندان بازآرایی شدند.
- حالت تاریک و صفحه‌های کوچک برای این دو بخش تنظیم شد.
- هیچ منطق پرداخت، تراز بدهی، صلاحیت یا ذخیره اطلاعات در این مرحله تغییر نکرد.
- پرداخت‌ها و فهرست کارمندان همچنان در localStorage مرورگر نگهداری می‌شوند؛ انتقال آن‌ها به SQLite در مرحله جداگانه و همراه با مهاجرت امن داده‌ها لازم است.


## پایه SQLite برای پرداخت‌ها و دفتر کارمندان — 2026-12-12
- مهاجرت دیتابیس شماره 17 افزوده شد و دو جدول مستقل `pams_employees` و `pams_payments` ایجاد می‌کند.
- عملیات فهرست/ثبت/ویرایش کارمند، تغییر وضعیت فعال، ثبت پرداخت و علامت‌گذاری راپور به مرکز در لایه دیتابیس و IPC اصلی اضافه شد.
- برای هر عملیات، مجوزهای مربوطه در Main Process بررسی می‌شوند و رویدادهای ثبت/تغییر در audit_events درج می‌گردند.
- مبلغ پرداخت در SQLite به شکل متن عددی ذخیره می‌شود تا دقت مقدار اعشاری در ذخیره‌سازی کاهش نیابد؛ هنگام خواندن برای UI به عدد تبدیل می‌شود.
- این مرحله فقط زیرساخت امن دیتابیس و API را آماده کرده است؛ صفحه‌های فعلی هنوز به APIهای جدید وصل نشده‌اند و همچنان از localStorage می‌خوانند/می‌نویسند. مهاجرت خودکار سوابق مرورگر هنوز انجام نشده و نباید داده واقعی وارد یا حذف شود تا مرحله اتصال و انتقال با پشتیبان‌گیری کامل شود.


## اتصال صفحات کارمندان و پرداخت‌ها به SQLite — 2026-12-12
- صفحات «مدیریت کارمندان» و «ثبت و پیگیری پرداخت‌ها» در نسخه دسکتاپ اکنون داده‌ها را از APIهای SQLite می‌خوانند و ثبت/ویرایش/تغییر وضعیت را از طریق IPC محدود و کنترل‌شده انجام می‌دهند.
- ثبت پرداخت، راپور به مرکز، ثبت/ویرایش کارمند و فعال/غیرفعال‌سازی از رابط دسکتاپ دیگر در localStorage ذخیره نمی‌شود؛ حالت مرورگرِ نمایشی همچنان fallback محلی دارد.
- داشبورد و گزارش‌هایی که از دفتر پرداخت استفاده می‌کنند، پس از بارگذاری داده‌های SQLite از cache مشترک استفاده می‌کنند.
- افزوده شد: ورود یک‌باره و اتمیک سوابق legacy کارمندان و پرداخت‌ها از localStorage به SQLite، فقط با حساب مدیر؛ ورود تکراری بر اساس شناسه/شماره پرسونل تشخیص داده می‌شود و سوابق اصلی localStorage حذف نمی‌گردند. وضعیت قبلی راپور به مرکز و زمان آن نیز حفظ می‌شود.
- واردسازی در صورت وجود رکورد نامعتبر در یک تراکنش rollback می‌شود تا بخشی از اطلاعات به شکل خاموش وارد نشود.
- این مرحله اتصال دفتر اطلاعات را تکمیل می‌کند، اما صلاحیت‌های ثبت‌شده در پروفایل کارمند هنوز به حساب ورود واقعی کاربر وصل نشده‌اند. حساب‌های ورود و مجوزهای امنیتی Main Process همچنان مرجع واقعی دسترسی هستند.
- سوابق تخلفات و مبالغ تأییدشده در این مرحله همچنان از منبع محلی قبلی خوانده می‌شوند؛ این تغییر فقط دفتر پرداخت و دفتر کارمندان را به SQLite منتقل می‌کند.
- تست‌های جدید برای واردسازی idempotent/atomic و اتصال UI/IPC اضافه شده‌اند. قبل از استفاده عملی باید CI و نصب‌کننده ویندوز همین commit موفق شوند.


## اتصال پروفایل کارمند به حساب ورود و تطبیق صلاحیت واقعی — 2026-12-12
- مهاجرت دیتابیس نسخه 18 ستون اختیاری `linked_user_id` و شاخص یکتای حساب مرتبط را به دفتر کارمندان اضافه می‌کند.
- مدیر سیستم می‌تواند پروفایل کارمند را به یک حساب ورود فعال (غیرمدیر اصلی) وصل کند.
- هنگام ذخیره پروفایل متصل، صلاحیت‌های انتخاب‌شده در همان تراکنش SQLite روی جدول `user_permissions` حساب واقعی اعمال می‌شوند؛ ثبت پروفایل و تغییر صلاحیت‌ها با هم commit یا rollback می‌شوند.
- تغییر صلاحیت‌های حساب از طریق این مسیر فقط توسط مدیر سیستم ممکن است؛ فهرست حساب‌های ورود نیز فقط برای مدیر نمایش داده می‌شود.
- حساب‌های مدیر اصلی قابل اتصال نیستند. یک حساب نمی‌تواند به بیش از یک پروفایل کارمند وصل شود.
- اگر اتصال یک پروفایل قطع شود، صلاحیت‌های قبلی حساب ورود خودکار حذف نمی‌شوند تا دسترسی کاربر بدون تصمیم صریح مدیر تغییر نکند؛ مدیر باید آن‌ها را در بخش مدیریت کاربران بررسی کند.
- پروفایل کارمندِ بدون حساب ورود همچنان صرفاً یک رکورد دفتر کارمندان است و صلاحیت‌های ذخیره‌شده در آن تا زمان اتصال، مجوز عملیاتی ورود نیست.
- نسخه پشتیبان/اعتبارسنجی و آزمون ارتقای دیتابیس باید با schema v18 همگام باشد.


### ایمن‌سازی غیرفعال‌سازی کارمند متصل
- غیرفعال‌کردن پروفایل کارمند متصل به حساب ورود، در یک تراکنش همان حساب ورود را نیز غیرفعال می‌کند و نشست‌های فعال آن حساب در Main Process لغو می‌شوند.
- فعال‌سازی دوباره پروفایل کارمند، حساب ورود را خودکار فعال نمی‌کند؛ مدیر باید حساب را جداگانه در مدیریت کاربران فعال کند تا از بازگشت ناخواسته دسترسی جلوگیری شود.
- این عملیات برای پروفایل‌های متصل فقط با دسترسی مدیر سیستم مجاز است و هر دو رویداد در audit_events ثبت می‌شوند.


## SQLite violation records and report integration (2026-12-12)
- Added schema migration 019 with a dedicated `pams_violation_records` table. It preserves the UI's company/declaration labels, violation type, review/confirmed status, optional confirmed amount, date, note, timestamps and customs-office scope.
- Desktop violation list/save now uses SQLite through narrow preload IPC methods. The main process enforces signed-in sessions, `violations.view/create/review/confirm/amount` permissions, company/declaration consistency and customs-office scope. Non-admin users must link each new record to a declaration assigned to one of their permitted offices; unscoped legacy records remain visible to administrators only.
- Legacy `pams_violations_v1` localStorage records are imported by an administrator in one transaction. Import is idempotent by record ID, retains the browser copy, and rolls back the complete batch if malformed data is encountered. Historical company/declaration text is retained even when the old local IDs no longer exist in SQLite.
- Reports now load violation and payment data from the desktop database before calculating totals. Browser preview continues to use localStorage.
- Automated coverage added for migration 019, save/update, office scoping, idempotent import, rollback and IPC/UI wiring. Schema version is now 19.
- Important: manual testing with a real existing Windows profile/database, separate office-scoped user accounts, and actual legacy localStorage records remains required. The browser preview is not a secure production environment. Cross-computer synchronization remains unimplemented.


## Bilingual PAMS brand, logo and typography refresh (2026-12-12)
- Added a custom scalable SVG emblem at `assets/pams-logo.svg`, using a shield, inspection eye and restrained navy/teal/gold palette. The same emblem is used on the login screen and main sidebar; SVG is also the app favicon.
- Standardized the English product name as **PAMS — Post-Clearance Audit Management System** and the Dari product name as **سیستم مدیریت نظارت پس از ترخیص اموال گمرک**. The acronym PCA is retained in the top-bar descriptor.
- Refined brand hierarchy, bilingual text sizing/direction, navigation icon geometry, mobile menu icon, line height, font weights, keyboard focus rings and responsive brand sizing.
- Kept the interface offline-first: no remote font or icon CDN was introduced. Font stack now prioritizes Vazirmatn / IRANSans when installed, then Segoe UI, Tahoma and Arial. Font files are not yet bundled, so exact typography may vary by Windows installation.
- Added `assets/**/*` to the Windows packaging allowlist so the emblem is included in the installed application.
- The Windows executable/shortcut icon (.ico) is not yet supplied; the SVG is currently used inside the application and as favicon. A dedicated Windows icon asset and a bundled licensed Persian font remain future packaging refinements.


## 2026-12-12 — Offline typography and Windows icon packaging
- Added the pinned production dependency `@fontsource/vazirmatn@5.3.0` under the SIL Open Font License 1.1. Only the Arabic/Persian and Latin WOFF2 subsets at regular and bold weights are referenced by local CSS; the app does not request fonts from a CDN.
- The app's Content Security Policy already permits same-origin font files. Electron Builder packages production dependencies, so the local WOFF2 URLs resolve from the packaged application. Confirm this by opening the packaged installer on a clean Windows machine with no network.
- Added `scripts/create-windows-icon.ps1`, which generates `assets/pams.ico` as a 256px PNG-backed Windows icon from the PAMS navy/teal/gold emblem. `prebuild:win` generates it before Electron Builder runs; `win.icon` now points to that file.
- Windows build workflow now runs when the icon generator or assets change.
- Verification pending: run npm tests and Windows installer build after these changes; verify the produced installer and installed shortcut show the icon and that Dari text uses the bundled font offline. The previous installer artifact predates these changes and must not be presented as containing the new font/icon.


## 2026-12-12 — Dashboard charts, KPI cards and color refinement (no installer build)
- User explicitly requested continued design work on charts, graphs and KPI cards, and explicitly instructed not to build the app yet.
- Updated dashboard KPI cards with a consistent eight-card executive layout, restrained multi-accent palette (blue, green, violet, amber, teal, rose and orange), softer tinted surfaces, stronger numeric hierarchy, consistent icon tiles, hover feedback and responsive breakpoints.
- Rebalanced dashboard analytics into a two-column desktop grid; improved trend chart spacing, grid, labels, gradient fill, line weight and point markers. Trend chart colors now read CSS theme variables so light/dark mode stay legible.
- Improved violation donut: top four categories plus an aggregated “سایر موارد” segment now represent the full total rather than leaving an uncolored remainder; legend shows matching totals.
- Corrected customs-office chart aggregation to count assessments only, matching its heading, instead of adding declaration counts and assessment counts together.
- Refined office bars, legend, activity rows and unreported-revenue card; added chart accessibility labels and corrected the donut heading so it no longer calls real data a sample.
- Added dashboard visual regression assertions.
- Changes are on branch `design/dashboard-polish`. No installer/build command has been run for this dashboard-design task. Do not start a Windows build until the user explicitly asks.
- Validation: automated tests passed on the draft pull request (166/166, run 48999486261). No installer build step ran for this dashboard task. Visual inspection at desktop/tablet/mobile widths and both themes remains pending.

## Dashboard theme-switch chart refresh — 2026-12-12
- Follow-up inspection found that the canvas trend chart read light/dark CSS variables only when it was first drawn or resized; changing the theme did not redraw the canvas, so its grid/labels/line could retain the previous theme colors.
- `applyThemeSettings` now redraws the dashboard trend chart after applying the selected theme/palette. Added a regression assertion for this behavior.
- This is a small UI-only correction. No database, assessment calculation, or packaging behavior changed. No installer build was run.

## Dashboard tablet/mobile layout refinement — 2026-12-12
- Responsive review identified that the donut chart's fixed diameter could exceed its first grid track on narrow phones, and two analytics panels could be cramped on small tablets.
- Analytics panels now stack below 900px; the donut and legend stack vertically below 420px with a bounded legend width. Added reduced-motion handling for card and bar transitions.
- Added regression assertions for the tablet breakpoint, narrow-phone donut layout, and reduced-motion preference. No build or installer job was run.

## Dashboard responsive breakpoint CI correction — 2026-12-12
- The post-merge Windows workflow exposed a regression-test failure: the stylesheet did not contain the intended 900px tablet stacking and 420px narrow-phone donut/legend rules, although the test expected them.
- Added the missing breakpoints to `styles.css`: analytics panels stack below 900px; below 420px the donut and legend stack vertically and the legend is capped at 280px.
- This is a CSS-only correction; no application build or installer was run manually. The automated push workflow will re-run validation and may proceed to the Windows installer only after tests pass.

## Dashboard breakpoint regression-test hardening — 2026-12-12
- The Windows build workflow failed again at the dashboard responsive test even though the intended 900px and 420px CSS rules were present. The test compared raw CSS with brittle exact whitespace strings.
- Replaced exact string comparisons with whitespace-tolerant regular-expression assertions and corrected regex escaping. The assertions now verify the actual media-query rules without depending on formatting.
- Previous failure was isolated to the test assertion; 165 of 166 tests passed. The 900px and 420px responsive CSS rules remain in place.
- Re-run CI on the latest main commit before treating this as resolved. Do not claim a successful installer until its workflow completes and the artifact is available.


## LAN discovery memory hardening — 2026-12-12\n- Bounded the in-memory discovered-peer registry to 128 entries and the recent nonce replay cache to 2,048 entries. Oldest entries are evicted when limits are reached; normal TTL pruning remains in place.\n- Added regression coverage for burst input so unauthenticated LAN discovery cannot grow these maps without bound. Discovered peers remain explicitly unverified and this change does not enable messaging or authorize network connections.\n- This is a defensive resource-control improvement only; authenticated transport, strict replay guarantees across cache eviction, and multi-device runtime tests remain outstanding.\n

## 2026-12-13 — Dashboard visual alignment with supplied reference
- Reworked the dashboard welcome area to place the existing digital/analog clock and dual-calendar shortcut inside a wide blue greeting banner.
- Added a compact announcement strip, two expandable report shortcut rows, and a local-data status note to reproduce the reference screen's hierarchy.
- Applied a dark navy/slate visual system to the sidebar, top toolbar, dashboard cards, charts, borders, and controls; KPI cards use a slim green top accent.
- Kept existing dashboard data IDs, KPI cards, charts, search, calendar controls, theme toggle, and other module functionality intact.
- First-run theme now defaults to dark navy; a previously saved user theme choice remains respected and can still be changed with the theme control.
- Added visual regression assertions for the new dashboard structure and dark styling. Automated tests/build have not yet been confirmed for this change.
- The recently viewed/favorites rows are currently informative expandable placeholders, not yet connected to a persisted recent/favorites report model.
