# Germinal Products Review Page Specification

## Purpose

**Maturity**: detailing

**Page**: notification-view

The page on which a germinal products notification is read back before it is submitted. The page is titled "Review your notification".

## Requirements

### Requirement: The goods section opens with a Commodity details card holding the temperature
**ID**: REQ-GERMINAL-CYA-001
The system MUST open the section "2. Description of the goods" with a card titled "Commodity details" that has no Change link in its header and holds a "Temperature" row showing the temperature chosen, which MUST carry its own Change link to the Commodity details page while the review is editable.

#### Scenario: The Commodity details card heads the goods section without a header Change link
**ID**: SCN-GERMINAL-CYA-001-A
- **GIVEN** a complete germinal products notification
- **WHEN** the trader opens the review
- **THEN** the section "2. Description of the goods" opens with the card "Commodity details"
- **AND** the card's header has no Change link

#### Scenario: The Temperature row shows the temperature chosen and its own Change link
**ID**: SCN-GERMINAL-CYA-001-B
- **GIVEN** a germinal products notification whose temperature is Chilled
- **WHEN** the trader opens the review
- **THEN** the card "Commodity details" shows the row "Temperature" reading "Chilled"
- **AND** the row carries a Change link to the Commodity details page

#### Scenario: A submitted notification's Temperature row has no Change link
**ID**: SCN-GERMINAL-CYA-001-C
- **GIVEN** a submitted germinal products notification
- **WHEN** the trader opens its review
- **THEN** the "Temperature" row has no Change link

### Requirement: Each species block reads back its weight, quantity, packages and identification details
**ID**: REQ-GERMINAL-CYA-002
The system MUST show, in each species block, the rows "Total gross weight" with the weight followed by " kg", "Quantity (unit/pieces)" and "Number of packages", then the heading "Identification details" listing each identifier field's own label with the value saved against it, "Not applicable" for an empty one, with one Change link for the list while the review is editable.

#### Scenario: The species block shows the weight in kilograms, the quantity and the number of packages
**ID**: SCN-GERMINAL-CYA-002-A
- **GIVEN** a germinal species with a total gross weight of 12.5, a quantity of 12 and 3 packages
- **WHEN** the trader opens the review
- **THEN** its block shows "Total gross weight" as "12.5 kg", "Quantity (unit/pieces)" as "12" and "Number of packages" as "3"

#### Scenario: The identification list shows every identifier field in the page's order
**ID**: SCN-GERMINAL-CYA-002-B
- **GIVEN** a germinal species with a donor name and a collection date saved
- **WHEN** the trader opens the review
- **THEN** its "Identification details" list shows "Donor name/ID", "Collection date", "Production date" and "Identification number/mark" in that order
- **AND** the donor name and collection date show their saved values while the other two read "Not applicable"
- **AND** one Change link opens the Identification details page

### Requirement: The Consignment addresses card shows the five parties
**ID**: REQ-GERMINAL-CYA-003
The system MUST show in the card "Consignment addresses" one row each for Place of origin, Consignor, Consignee, Importer and Place of destination, and no other row.

#### Scenario: The addresses card holds five rows
**ID**: SCN-GERMINAL-CYA-003-A
- **GIVEN** a germinal products notification with its five addresses given
- **WHEN** the trader opens the review
- **THEN** the card "Consignment addresses" shows the rows Place of origin, Consignor, Consignee, Importer and Place of destination and no other

### Requirement: A complete notification shows nothing unfinished and Continue opens the declaration
**ID**: REQ-GERMINAL-CYA-004
The system MUST mark nothing unfinished on the review of a notification with origin, commodity selection, consignment details, import reason and consignment addresses complete and at least one identifier saved for every selected species, and MUST open the declaration on Continue.

#### Scenario: A complete notification continues to the declaration
**ID**: SCN-GERMINAL-CYA-004-A
- **GIVEN** a germinal products notification with every task complete and an identifier saved for every selected species
- **WHEN** the trader opens the review
- **THEN** no error summary is shown
- **AND** Continue opens the declaration

### Requirement: A species short of a quantity or an identifier is named and linked
**ID**: REQ-GERMINAL-CYA-005
The system MUST name in the error summary each selected species short of what submit needs, with "Enter the quantity for <species>" for one with no quantity and "Enter at least 1 animal identifier for <species>" for one with a quantity and no entry holding an identifier, the species name in lower case, linking to that species' own block, whether one species or several are selected, and MUST refuse Continue while any is named.

#### Scenario: A species with no quantity is named
**ID**: SCN-GERMINAL-CYA-005-A
- **GIVEN** a selected germinal species with no quantity
- **WHEN** the trader opens the review
- **THEN** the error summary names "Enter the quantity for <species>" and links to the species' block

#### Scenario: The only species, with a quantity and no identifier, is named
**ID**: SCN-GERMINAL-CYA-005-B
- **GIVEN** one selected germinal species with a quantity and no identifier
- **WHEN** the trader opens the review
- **THEN** the error summary names "Enter at least 1 animal identifier for <species>" and links to the species' block

#### Scenario: Only the species lacking an identifier is named when several are selected
**ID**: SCN-GERMINAL-CYA-005-C
- **GIVEN** two selected germinal species where only the second has no identifier
- **WHEN** the trader opens the review
- **THEN** the error summary names only the second species and links to its block

#### Scenario: Continue is refused while a species lacks an identifier
**ID**: SCN-GERMINAL-CYA-005-D
- **GIVEN** a germinal products notification whose only species has a quantity and no identifier
- **WHEN** the trader continues from the review
- **THEN** they remain on the review page
