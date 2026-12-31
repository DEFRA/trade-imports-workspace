# Germinal Products Consignment Addresses Page Specification

## Purpose

**Maturity**: detailing

**Page**: addresses

Sets out the five parties of a germinal products consignment as headed sections, each leading to where that party's address is chosen, under `germinal-products/addresses`. The page is titled "Consignment addresses" and is captioned "Addresses".

## Requirements

### Requirement: The page sets out exactly the five consignment parties, each with its hint and a link to add its address
**ID**: REQ-GERMINAL-CONSIGN-ADDR-001
The system MUST show, under the caption "Addresses", the heading "Consignment addresses" and the introduction "Add all the addresses that are involved in the consignment.", exactly five sections in this order: "Place of origin", "Consignor", "Consignee", "Importer" and "Place of destination". Each section MUST carry its hint and, while it has no address, a link named for the party: "Add a place of origin", "Add a consignor", "Add a consignee", "Add an importer" or "Add a place of destination". The page MUST show no county parish holding number section and no permanent address section.

#### Scenario: The page shows the five party sections in order with their hints and add links
**ID**: SCN-GERMINAL-CONSIGN-ADDR-001-A
- **GIVEN** the trader has saved the origin page of a germinal products notification
- **WHEN** the consignment addresses page is shown
- **THEN** the caption "Addresses", the heading "Consignment addresses" and the introduction "Add all the addresses that are involved in the consignment." are shown
- **AND** the sections Place of origin, Consignor, Consignee, Importer and Place of destination are shown in that order, and no other section
- **AND** each section offers its add link, "Add a place of origin", "Add a consignor", "Add a consignee", "Add an importer" or "Add a place of destination"

#### Scenario: The place of origin and place of destination hints use germinal wording
**ID**: SCN-GERMINAL-CONSIGN-ADDR-001-B
- **GIVEN** the consignment addresses page of a germinal products notification
- **WHEN** the page is shown
- **THEN** the place of origin hint reads "The address where the consignment begins its journey to Great Britain"
- **AND** the place of destination hint reads "This is where the consignment will be unloaded. If a health certificate is required, it will show this address."

#### Scenario: The other three hints read word for word
**ID**: SCN-GERMINAL-CONSIGN-ADDR-001-C
- **GIVEN** the consignment addresses page of a germinal products notification
- **WHEN** the page is shown
- **THEN** the Consignor hint reads "This is the sender of the consignment."
- **AND** the Consignee hint reads "This is the receiver or buyer of the consignment being shipped or transported."
- **AND** the Importer hint reads "This is usually the same as the consignee. You can select a different person if needed."

### Requirement: A section holding an address shows it with Change, Edit details and Remove, and Remove puts the add link back
**ID**: REQ-GERMINAL-CONSIGN-ADDR-002
The system MUST show a section's chosen address with a "Change" link, an "Edit details" link and a "Remove" button styled as a link, each announced to a screen reader with the party, such as "Remove place of origin". Pressing Remove, with or without JavaScript, MUST show the page again with that section's add link back and every other section's address kept, and MUST refuse a Remove for a party that holds no address, changing nothing.

#### Scenario: Each section holding an address offers Change and a named Remove
**ID**: SCN-GERMINAL-CONSIGN-ADDR-002-A
- **GIVEN** every party of a germinal products notification has an address
- **WHEN** the consignment addresses page is shown
- **THEN** each section offers "Change", "Edit details" and "Remove"
- **AND** the Remove buttons are announced as "Remove place of origin", "Remove consignor", "Remove consignee", "Remove importer" and "Remove place of destination"

#### Scenario: Pressing Remove shows the add link back and keeps every other address
**ID**: SCN-GERMINAL-CONSIGN-ADDR-002-B
- **GIVEN** every party of a germinal products notification has an address
- **WHEN** the trader presses "Remove" in the Consignee section
- **THEN** the consignment addresses page is shown with "Add a consignee" in the Consignee section
- **AND** every other section still shows its address

#### Scenario: Pressing Remove without JavaScript removes the address
**ID**: SCN-GERMINAL-CONSIGN-ADDR-002-C
- **GIVEN** every party of a germinal products notification has an address, and JavaScript is switched off
- **WHEN** the trader presses "Remove" in the Importer section
- **THEN** the Importer section shows "Add an importer"
- **AND** the other sections still show their addresses

#### Scenario: Removing a party that holds no address changes nothing
**ID**: SCN-GERMINAL-CONSIGN-ADDR-002-D
- **GIVEN** a germinal products notification whose consignee has no address
- **WHEN** a Remove for the consignee is posted
- **THEN** the consignment addresses page is shown again and every address is kept

### Requirement: An empty section offers to copy a paired party's address
**ID**: REQ-GERMINAL-CONSIGN-ADDR-003
The system MUST show "Same as place of origin" on an empty Consignor section once a place of origin has been chosen, and "Same as consignee" on an empty Importer section and an empty Place of destination section once a consignee has been chosen, and pressing one MUST copy that party's address into the section.

#### Scenario: Same-as controls appear once the source party has an address
**ID**: SCN-GERMINAL-CONSIGN-ADDR-003-A
- **GIVEN** a place of origin and a consignee have been chosen
- **WHEN** the consignment addresses page is shown
- **THEN** the Consignor section offers "Same as place of origin"
- **AND** the Importer and Place of destination sections offer "Same as consignee"

#### Scenario: Pressing a same-as control copies the address
**ID**: SCN-GERMINAL-CONSIGN-ADDR-003-B
- **GIVEN** a place of origin has been chosen and the consignor is empty
- **WHEN** the trader presses "Same as place of origin"
- **THEN** the Consignor section shows the place of origin's address

### Requirement: Every link and button on the page opens a step of the germinal products set
**ID**: REQ-GERMINAL-CONSIGN-ADDR-004
The system MUST open, from every link and button on the page, a step of the germinal products set for that notification, and a chosen address MUST be saved on that germinal products notification only.

#### Scenario: Every link and the form stay under the germinal notification
**ID**: SCN-GERMINAL-CONSIGN-ADDR-004-A
- **GIVEN** the consignment addresses page of a germinal products notification, empty and with every party chosen
- **WHEN** the page is shown
- **THEN** every link and the form's action open an address under the germinal products set and that notification

#### Scenario: An address is saved on its own notification only
**ID**: SCN-GERMINAL-CONSIGN-ADDR-004-B
- **GIVEN** a consignor has been chosen on one germinal products notification
- **WHEN** the trader opens the consignment addresses page of a second germinal products notification
- **THEN** the Consignor section shows "Add a consignor"

### Requirement: The page is available in Welsh and has no serious accessibility violations
**ID**: REQ-GERMINAL-CONSIGN-ADDR-005
The system MUST give every section title, hint, link and button of the page a Welsh wording, and the page MUST have no serious or critical accessibility violations.

#### Scenario: Every string of the page has a Welsh wording
**ID**: SCN-GERMINAL-CONSIGN-ADDR-005-A
- **GIVEN** the consignment addresses page's wording
- **WHEN** the Welsh wording is read
- **THEN** every section title, hint, link and button has a Welsh wording that differs from the English

#### Scenario: The page has no serious or critical accessibility violations
**ID**: SCN-GERMINAL-CONSIGN-ADDR-005-B
- **GIVEN** the consignment addresses page, empty and with every party chosen
- **WHEN** it is scanned for accessibility violations
- **THEN** none is serious or critical
