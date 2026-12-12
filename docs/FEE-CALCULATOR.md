# Generic fee calculation primitives

This module provides exact integer-arithmetic primitives only:
- percentage fee = explicitly supplied approved base × explicitly supplied rate;
- per-unit fee = explicitly supplied unit amount × exact scaled quantity;
- explicit rounding modes: `exact`, `down`, `up`, and `half_up`.

All money values are integer AFN pul. A rate of 10,000 basis points means 100%; 1,000 means 10%; 50 means 0.5%.

The calculator does not choose the tax base, rate, unit, quantity interpretation, exemption, TC, or rounding rule. These must be configured from an approved source. The functions must not be used for official assessments until each applicable rule is validated and versioned.

Example: a fee of AFN 250 per unit for 8 units produces AFN 2,000. If an original reference table instead states AFN 1,000, PAMS must flag the discrepancy for review rather than silently alter either value.
