# Germinal Products Declaration Page Specification

## Purpose

**Maturity**: detailing

The last step before a germinal products notification is submitted, asking the trader to confirm the declaration. The page is titled "Declaration".

## Requirements

### Requirement: The declaration follows the review and submits the notification once confirmed
**ID**: REQ-GERMINAL-DECL-001
The system MUST open the declaration page from Continue on the review of a complete notification, MUST submit the notification once the trader confirms the declaration and continues, and MUST take them to the confirmation page.

#### Scenario: Continuing from the review opens the declaration
**ID**: SCN-GERMINAL-DECL-001-A
- **GIVEN** the trader is on the review of a complete germinal products notification
- **WHEN** they continue
- **THEN** the page titled "Declaration" is shown

#### Scenario: Confirming the declaration submits the notification
**ID**: SCN-GERMINAL-DECL-001-B
- **GIVEN** the trader is on the declaration page of a complete germinal products notification
- **WHEN** they confirm the declaration and continue
- **THEN** the confirmation page "Import notification submitted" is shown
