# Customs fee rule approval workflow

The transcribed fee catalog is a draft and is not loaded into official calculations. This governance module provides validation and immutable-in-memory snapshots only; it does not grant legal approval, activate rates, or change historical assessments.

## Required approval evidence

Each rule must have an accountable approver ID and name, approval reference, source reference, effective date, explicit tax-base definition, unit definition, and one supported rounding mode: exact, down, up, or half_up. Percentage rules need a non-negative rate; fixed rules need a non-negative AFN amount. Category-dependent rules must define both category amounts.

Rows marked incomplete or conflicting are not approvable. In particular, the sample tire row remains blocked because 8 pairs multiplied by 250 AFN implies 2,000 AFN while the supplied table displays 1,000 AFN.

## Safety boundary

The createApprovedRuleSnapshot function returns a detached, frozen snapshot carrying approval metadata. It does not persist, publish, activate, or use the rule for calculations. A later implementation must add authorized identity verification, role checks in the main process, durable versioning, effective-date selection, audit logging, and a second-person review policy before any rule can be used for official calculations.

No one should treat a generated comparison as a final debt, penalty, or payment demand until the authorized customs process validates it.
