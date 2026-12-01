# Germinal Products Identification Details Page Specification

## Purpose

**Maturity**: detailing
**Page**: identification

The germinal products journey's page identifying each chosen species once, whatever its quantity, by its donor, its collection and production dates and its identification number or mark. The page is titled "Identification details" and sits under the section caption "Description of the goods".

## Requirements

### Requirement: The page shows its frame, the Selected commodities table and Add another commodity
**ID**: REQ-GERMINAL-IDENT-001
The system MUST show the page with the heading "Identification details", the caption "Description of the goods", a Back link to "Commodity details", a "Selected commodities" table whose quantity column is headed "Quantity (unit/pieces)" and shows each commodity row's total quantity, and an "Add another commodity" link.

#### Scenario: The page is headed Identification details under its caption
**ID**: SCN-GERMINAL-IDENT-001-A
- **GIVEN** the trader has saved valid Commodity details on a germinal products notification
- **WHEN** the Identification details page loads
- **THEN** the heading reads "Identification details"
- **AND** the caption reads "Description of the goods"

#### Scenario: The quantity column shows each row's quantity
**ID**: SCN-GERMINAL-IDENT-001-B
- **GIVEN** a germinal products notification whose species line holds a quantity of 40
- **WHEN** the Identification details page loads
- **THEN** the "Selected commodities" table is headed "Commodity code", "Species", "Quantity (unit/pieces)" and "Actions"
- **AND** the row shows the quantity 40

#### Scenario: Back opens Commodity details
**ID**: SCN-GERMINAL-IDENT-001-C
- **GIVEN** the trader reached the Identification details page by saving Commodity details
- **WHEN** they follow the Back link
- **THEN** the Commodity details page is shown

#### Scenario: Add another commodity opens commodity search and returns to Identification details
**ID**: SCN-GERMINAL-IDENT-001-D
- **GIVEN** a germinal products notification on the Identification details page
- **WHEN** the trader follows the "Add another commodity" link
- **THEN** the commodity search page is shown
- **AND** its Back link returns to Identification details

### Requirement: Each species panel keeps its species heading and a link back to Commodity details
**ID**: REQ-GERMINAL-IDENT-002
The system MUST show a panel for each chosen species headed by the species name, with a "Change number of animals" link to the Commodity details page.

#### Scenario: The panel links to Commodity details
**ID**: SCN-GERMINAL-IDENT-002-A
- **GIVEN** a germinal products notification with a chosen species
- **WHEN** the trader follows the panel's "Change number of animals" link
- **THEN** the Commodity details page is shown

### Requirement: Each species shows one form with no count, no panel button and no table of saved entries
**ID**: REQ-GERMINAL-IDENT-003
The system MUST show each chosen species one editable form headed "Enter details for" and the species name, with no count, whatever its quantity, and MUST show no panel button and no table of saved entries.

#### Scenario: One form is shown for each species
**ID**: SCN-GERMINAL-IDENT-003-A
- **GIVEN** a germinal products notification with a chosen species
- **WHEN** the Identification details page loads
- **THEN** the species' panel holds one form headed "Enter details for" and the species name
- **AND** the page shows no table other than "Selected commodities"

### Requirement: The form asks the donor, the collection date, the production date and the identification mark
**ID**: REQ-GERMINAL-IDENT-004
The system MUST ask "Donor name/ID", "Collection date", "Production date" and "Identification number/mark" in that order on every species panel, MUST hint "For example, 27/03/2026" under each date, and MUST ask nothing else.

#### Scenario: The four questions are asked in order
**ID**: SCN-GERMINAL-IDENT-004-A
- **GIVEN** a germinal products notification with a chosen species
- **WHEN** the Identification details page loads
- **THEN** the species' form asks "Donor name/ID", "Collection date", "Production date" and "Identification number/mark" in that order
- **AND** the page has no other text field

#### Scenario: Both dates show the example hint
**ID**: SCN-GERMINAL-IDENT-004-B
- **GIVEN** a germinal products notification with a chosen species
- **WHEN** the Identification details page loads
- **THEN** the collection date and the production date each show the hint "For example, 27/03/2026"

### Requirement: Both save controls keep the answers and show them again
**ID**: REQ-GERMINAL-IDENT-005
The system MUST save the typed answers on "Save and continue" and on "Save and return to overview", MUST show them again when the page is reopened, and MUST hold both dates on the notification record as date-only values.

#### Scenario: Save and continue keeps the answers
**ID**: SCN-GERMINAL-IDENT-005-A
- **GIVEN** the trader typed a donor, two dates and an identification mark
- **WHEN** they press Save and continue and later reopen the page
- **THEN** the four answers are shown again

#### Scenario: Save and return to overview keeps the answers
**ID**: SCN-GERMINAL-IDENT-005-B
- **GIVEN** the trader typed a donor, two dates and an identification mark
- **WHEN** they press Save and return to overview and later reopen the page
- **THEN** the four answers are shown again

#### Scenario: The record holds the dates as date-only values
**ID**: SCN-GERMINAL-IDENT-005-C
- **GIVEN** the trader saved a collection date of 27/3/2026 and a production date of 2/4/2026
- **WHEN** the notification record is read
- **THEN** the species line holds the collection date 2026-03-27 and the production date 2026-04-02
- **AND** it holds the donor and the identification mark as typed
