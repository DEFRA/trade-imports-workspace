# Germinal Products Review Page Specification

## Purpose

**Maturity**: detailing

**Page**: notification-view

The page on which a germinal products notification is read back before it is submitted, and on which a submitted notification is viewed. The page is titled "Review your notification" before submission and while the notification is being amended, and with the notification's reference once it is submitted.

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

#### Scenario: The only species with no identifier gives two summary entries
**ID**: SCN-GERMINAL-CYA-005-E
- **GIVEN** one selected germinal species with a quantity and no identifier
- **WHEN** the trader opens the review
- **THEN** the error summary names "Enter at least 1 animal identifier for <species>"
- **AND** it names "Complete commodity details", linking to the Commodity details card

#### Scenario: The notification submits once the only species has an identifier
**ID**: SCN-GERMINAL-CYA-005-F
- **GIVEN** a germinal products notification whose only species had no identifier and now holds a donor
- **WHEN** the trader continues from the review and confirms the declaration
- **THEN** the notification is submitted

### Requirement: The goods section ends with an Additional details card holding the Certified for row alone
**ID**: REQ-GERMINAL-CYA-006
The system MUST end the section "2. Description of the goods" with a card "Additional details" holding one row, "Certified for", reading "Germinal products" as plain text, with no Change link on the card or the row for a draft or a submitted notification.

#### Scenario: The Additional details card reads Germinal products with no Change link
**ID**: SCN-GERMINAL-CYA-006-A
- **GIVEN** a germinal products notification, draft or submitted
- **WHEN** the trader opens the review
- **THEN** the last card of "2. Description of the goods" is "Additional details" with the single row "Certified for" reading "Germinal products"
- **AND** neither the card nor the row has a Change link

### Requirement: The review shows the transport and arrival details and the documents
**ID**: REQ-GERMINAL-CYA-007
The system MUST show a section "3. Transport and arrival" holding the cards "Arrival details", with a group "Transit countries" only while transit countries apply, and "Transport details", and a section "4. Uploaded documents" holding one card per uploaded document, each with a Change link to its page unless the notification is submitted, and MUST name an unfinished card in the error summary.

#### Scenario: Section 3 holds the arrival and transport cards
**ID**: SCN-GERMINAL-CYA-007-A
- **GIVEN** a complete germinal products notification arriving by Air
- **WHEN** the trader opens the review
- **THEN** "3. Transport and arrival" holds the cards "Arrival details" and "Transport details"
- **AND** the "Arrival details" card has no "Transit countries" group

#### Scenario: Arrival details gains a Transit countries group for Road
**ID**: SCN-GERMINAL-CYA-007-B
- **GIVEN** a complete germinal products notification arriving by Road with a transit country added
- **WHEN** the trader opens the review
- **THEN** the "Arrival details" card holds a "Transit countries" group

#### Scenario: Section 4 holds one card per uploaded document
**ID**: SCN-GERMINAL-CYA-007-C
- **GIVEN** a germinal products notification with one document uploaded
- **WHEN** the trader opens the review
- **THEN** "4. Uploaded documents" holds the card "Document 1"

#### Scenario: The error summary names an unfinished card
**ID**: SCN-GERMINAL-CYA-007-D
- **GIVEN** a germinal products notification whose arrival details are missing
- **WHEN** the trader opens the review
- **THEN** the error summary names "Complete arrival details" and links to the "Arrival details" card

#### Scenario: A document card's Change link opens the Upload documents page unless the notification is submitted
**ID**: SCN-GERMINAL-CYA-007-E
- **GIVEN** a germinal products notification with one document uploaded
- **WHEN** the trader opens the review
- **THEN** the card "Document 1" has a Change link to the Upload documents page
- **AND** the same card has no Change link once the notification is submitted

### Requirement: Continue is refused while a document's scan was rejected or is still pending
**ID**: REQ-GERMINAL-CYA-008
The system MUST refuse Continue on the review while a stored document's scan was rejected or is still pending, and MUST mark each document card with the matching message. The message for a rejected scan MUST take precedence over the one for a pending scan when both apply.

#### Scenario: Continue is refused and the document card is marked when a document's scan was rejected
**ID**: SCN-GERMINAL-CYA-008-A
- **GIVEN** a complete germinal products notification, open on the review, with a document whose scan was rejected as infected
- **WHEN** the trader continues
- **THEN** they are returned to the review, which marks the document card as holding an infected document

#### Scenario: Continue is refused and the document card is marked when a document's scan is still pending
**ID**: SCN-GERMINAL-CYA-008-B
- **GIVEN** a complete germinal products notification, open on the review, with a document whose scan is still pending
- **WHEN** the trader continues
- **THEN** they are returned to the review, which marks the document card as still being scanned

#### Scenario: A rejected scan takes precedence over a pending one
**ID**: SCN-GERMINAL-CYA-008-C
- **GIVEN** a complete germinal products notification, open on the review, with one document whose scan was rejected and another whose scan is still pending
- **WHEN** the trader continues
- **THEN** they are returned to the review, which marks every document card as holding an infected document, not as still being scanned

### Requirement: A submitted notification's view is headed with its reference and offers its actions
**ID**: REQ-GERMINAL-CYA-009
The system MUST head the view of a submitted germinal products notification with its reference, its status and the date submitted, MUST offer "Amend this notification" and "Delete" as links to their own pages and "Copy as new" as a form of its own with no action inside another's form, whether JavaScript is on or off, MUST end the page with the section "Import reference numbers", and MUST end the review of a notification being amended with Continue, "Cancel amend" and "Delete".

#### Scenario: The view carries the reference, the status and the actions
**ID**: SCN-GERMINAL-CYA-009-A
- **GIVEN** a submitted germinal products notification
- **WHEN** the trader opens its view
- **THEN** the page is headed with the notification's reference beside the status "Submitted"
- **AND** the date submitted is shown
- **AND** "Amend this notification" is a link to the amend page, "Delete" is a link to the delete page and "Copy as new" is a form that holds no other action

#### Scenario: The view ends with the import reference numbers
**ID**: SCN-GERMINAL-CYA-009-B
- **GIVEN** a submitted germinal products notification
- **WHEN** the trader opens its view
- **THEN** the section "Import reference numbers" shows the notification reference and the customs document code "C640"

#### Scenario: The review of an amendment ends with Continue, Cancel amend and Delete
**ID**: SCN-GERMINAL-CYA-009-C
- **GIVEN** a germinal products notification being amended
- **WHEN** the trader opens its review
- **THEN** the page is titled "Review your notification"
- **AND** it ends with a Continue button, a "Cancel amend" button and a "Delete" button
