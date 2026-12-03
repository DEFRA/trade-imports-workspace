# Germinal Products Commercial Transporter Details Page Specification

## Purpose

**Maturity**: detailing

Asks for the name, address and authorisation number of a commercial transporter added by hand to a germinal products notification. The page is titled "Add a commercial transporter". It is a copy of `live-animals/journey-pages/commercial-transporter-details`.

## Requirements

### Requirement: A complete set of commercial transporter details is saved and returns to the transporter list
**ID**: REQ-GERMINAL-COMMERCIAL-TRANS-001
The system MUST ask the same fields in the same order, with the same rules, as the live animals commercial transporter details page, and MUST save a complete set as one record and return to the transporter list with it chosen.

#### Scenario: Saving the details returns to the list with the transporter chosen
**ID**: SCN-GERMINAL-COMMERCIAL-TRANS-001-A
- **GIVEN** the trader is on the commercial transporter details page of a germinal products notification
- **WHEN** they fill every field and save and continue
- **THEN** the transporter list is shown with the transporter just added
