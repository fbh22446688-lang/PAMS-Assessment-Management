# Calculation parameter governance

## Editable inputs
PAMS separates adjustable source values from the calculation algorithm. The following values are parameter inputs, not editable formulas:

- Duty and other percentage rates (stored as basis points; 10% = 1,000).
- USD unit prices per kilogram, litre, or item (stored as integer micro-USD).
- Weight per unit (stored as integer grams).
- USD/A​​FN exchange rate (stored as integer micro-AFN per USD).
- An explicit exchange-rate adjustment percentage, where an approved rule requires it.

The application must show the display unit and precision when editing each value. A value must never be silently reinterpreted between kg, litre, and unit.

## Locked calculation logic
The formula implementation, tax-base selection logic, order of operations, quantity conversion, rounding implementation, comparison statuses, and audit rules are source-controlled code. Ordinary users cannot edit these. Formula changes require a reviewed software release by authorized maintainers; they are not editable fields in the application.

## Admin-only governance
Every parameter write must be authorized in Electron's main process against a verified, authenticated admin identity. Never trust a role, actor ID, or permission supplied only by renderer input. Until secure login and main-process authorization are implemented, parameter writes must remain disabled; a renderer-side hidden button is not security.

For every accepted change, persist an immutable audit record containing parameter key, previous value, new value, unit, reason, authenticated admin ID, timestamp, and parameter-set version. Preserve historical parameter versions and attach the exact version to each finalized assessment and comparison snapshot. Do not retroactively recalculate finalized assessments when a parameter changes.

## Current implementation boundary
`domain/calculation-parameters.js` defines the allow-list and validates parameter values and the required admin audit context. This validation is not authentication. The live database write path and secure admin session are deliberately not exposed until main-process authentication exists. The generic fee calculator still receives explicit inputs and does not choose official rates or tax bases.
