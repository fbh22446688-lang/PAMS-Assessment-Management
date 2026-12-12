# Customs fee catalog — draft review

The file `data/customs-fee-catalog.draft.json` transcribes the fee rows and sample figures supplied for PAMS. It is intentionally marked `draft_not_for_official_calculation`. It is not loaded into the live calculation engine and must not be treated as an approved tariff schedule.

## Safeguards
- Every fee remains unapproved until a responsible authority confirms the source, effective date, tax base, unit, applicable TC/HS conditions, and rounding method.
- Repeated code 45 rows use separate internal identifiers so they are not accidentally merged.
- Blank sample rows remain incomplete; they are not treated as zero.
- The tire line remains blocked: 8 pairs × AFN 250 gives AFN 2,000, while the supplied sample shows AFN 1,000.
- The AFN 250 electronic form fee and AFN 150 attachment fee need confirmation on whether both apply and how they combine.
- The soil fee depends on local/foreign classification and needs a confirmed unit and applicability rule.
- The sample total of AFN 279,561 and sample calculation bases are retained only as cross-check information. The rounding method and the meaning of ratio 1.8 remain unconfirmed.

## Activation gate
A future approved catalog version must have an authorized approval record, source reference, effective date, complete base/unit, explicit rounding rule, and test cases. Conflicting or incomplete rules must be blocked from official calculation.
