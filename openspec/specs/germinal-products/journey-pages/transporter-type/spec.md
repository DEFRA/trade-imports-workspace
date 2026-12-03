# Germinal Products Transporter Type Page Specification

## Purpose

**Maturity**: detailing

**Page**: transporter-add

Asks what kind of transporter is being added to a germinal products notification. The page is titled "Choose a transporter type" under the section caption "Add a new transporter". It is a copy of `live-animals/journey-pages/transporter-type`.

## Requirements

### Requirement: The page offers Commercial and Private and opens the form of the one chosen
**ID**: REQ-GERMINAL-TRANSPORTER-TYPE-001
The system MUST offer the two transporter types with the live animals wording, MUST open the commercial transporter details page for Commercial and the private transporter details page for Private, and MUST show the caption "Add a new transporter".

#### Scenario: The page offers both types under its caption
**ID**: SCN-GERMINAL-TRANSPORTER-TYPE-001-A
- **GIVEN** the trader has chosen to add a new transporter on a germinal products notification
- **WHEN** the page loads
- **THEN** it offers Commercial and Private and shows the caption "Add a new transporter"

#### Scenario: Each type opens its own form
**ID**: SCN-GERMINAL-TRANSPORTER-TYPE-001-B
- **GIVEN** the trader is on the transporter type page of a germinal products notification
- **WHEN** they choose Commercial and continue, and separately Private and continue
- **THEN** the commercial transporter details page and the private transporter details page are shown in turn
