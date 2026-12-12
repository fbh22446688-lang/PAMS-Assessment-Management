# Duty comparison engine — implementation boundary

The domain module `domain/duty-comparison.js` compares two complete sets of fee amounts:
- amounts previously collected for each fee;
- amounts recalculated from an independently approved tariff/rule calculation.

It reports each fee as undercharged, overcharged, equal, or incomplete. It aggregates results per assessment item and across the assessment.

## Monetary precision
Amounts are integer Afghanis pul (1 AFN = 100 pul). Floating-point currency values are rejected.

## Important legal and operational boundary
This module does **not** calculate a tariff, choose a tax base, infer a percentage, interpret a TC, or decide whether an amount is legally due. The approved calculation must be supplied separately with its basis, rate, and source reference. Missing fee rows are marked incomplete rather than assumed to be zero.

Every complete comparison remains `pending_authorized_review`. It is an informational reconciliation only and must not automatically create a confirmed violation, debt, or payment obligation. An authorized reviewer must validate the tariff code, TC, rate, valuation, quantity/weight/unit, applicable rule version, and supporting documents before any formal action.

## Next integration steps
1. Approve and version the tariff/fee rule table and each fee's calculation base.
2. Resolve the duplicated fee code 45 by using distinct internal fee identifiers.
3. Resolve the sample table's discrepancy: 8 pairs × AFN 250 is AFN 2,000, while the shown amount is AFN 1,000.
4. Add SQLite storage for immutable comparison snapshots, rule version, reviewer decision, and audit event.
5. Add the comparison screen to each assessment item and test the full Electron workflow.
