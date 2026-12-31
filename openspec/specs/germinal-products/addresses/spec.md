# Germinal Products Addresses Specification

## Purpose

How a germinal products consignment party's address is chosen from the address book, added through the INS address book and brought back to the notification, under the germinal products set.

## Requirements

### Requirement: Each party's picker lists only that party's addresses and offers search, paging and the address book link
**ID**: REQ-GERMINAL-ADDR-001
The system MUST show each party's picker across the full-width column, under the caption "Addresses", with a "Search" field hinted "Name, address or country" and a "Search" button, the results heading "Select an address", a count such as "Showing 2 out of 2 results", a table with the columns "Name", "Address" and "Country", a "View" link on each row, "Previous" and "Next" pagination, and "No addresses match your search." when a search matches nothing. It MUST list only the addresses the address book holds for that party's role. The place of origin and place of destination pickers MUST carry the germinal products hints for those parties.

#### Scenario: Each picker shows its search, results and table
**ID**: SCN-GERMINAL-ADDR-001-A
- **GIVEN** the trader has opened the picker of any of the five parties from a germinal products notification
- **WHEN** the picker is shown
- **THEN** the caption "Addresses", the hinted "Search" field and button, the results heading "Select an address" and the table columns "Name", "Address" and "Country" are shown
- **AND** only the addresses the address book holds for that party's role are listed
- **AND** the picker spans the full width of the content column

#### Scenario: A search narrows the list and says how many it found
**ID**: SCN-GERMINAL-ADDR-001-B
- **GIVEN** the consignor picker
- **WHEN** the trader searches for a term two addresses match
- **THEN** the count reads "Showing 2 out of 2 results" and two addresses are listed

#### Scenario: A search that finds nothing says so
**ID**: SCN-GERMINAL-ADDR-001-C
- **GIVEN** the consignor picker
- **WHEN** the trader searches for a term no address matches
- **THEN** "No addresses match your search." is shown

#### Scenario: A role holding more than a page offers Next then Previous
**ID**: SCN-GERMINAL-ADDR-001-D
- **GIVEN** the consignor picker, whose role holds more addresses than one page
- **WHEN** the trader follows "Next"
- **THEN** "Previous" is offered

#### Scenario: Each row links to its address in the address book
**ID**: SCN-GERMINAL-ADDR-001-E
- **GIVEN** the consignor picker with a search matching an address
- **WHEN** the results are shown
- **THEN** the row offers a "View" link to that address in the address book

#### Scenario: The place of origin and place of destination pickers carry the germinal hints
**ID**: SCN-GERMINAL-ADDR-001-F
- **GIVEN** a germinal products notification
- **WHEN** the trader opens the place of origin picker, then the place of destination picker
- **THEN** the place of origin picker shows "The address where the consignment begins its journey to Great Britain"
- **AND** the place of destination picker shows "This is where the consignment will be unloaded. If a health certificate is required, it will show this address."

### Requirement: Choosing an address returns to the germinal consignment addresses page
**ID**: REQ-GERMINAL-ADDR-002
The system MUST, when the trader chooses an address in a party's picker and saves, return to the germinal consignment addresses page showing that address's lines with a "Change" link, saving the address on that germinal products notification only.

#### Scenario: A chosen address is shown with Change and kept after a reload
**ID**: SCN-GERMINAL-ADDR-002-A
- **GIVEN** the trader has opened a party's picker from a germinal products notification
- **WHEN** they choose an address and save
- **THEN** the consignment addresses page shows that address in the party's section with a "Change" link
- **AND** the address is still shown after the page is reloaded

### Requirement: Adding a new address opens the INS address book and returns to the germinal notification
**ID**: REQ-GERMINAL-ADDR-003
The system MUST open the INS address book's add-address page from a party picker's "Add a new address" control, carrying the germinal products journey type, and MUST return, when the trader saves or cancels there, to the germinal products notification and never to a live animals notification. A saved address MUST be held in the trader's organisation's address book with the details entered on the add-address page and with the role of the party whose picker it was added from: place of origin, consignor, consignee, importer or place of destination. The add-address page MUST offer the other roles on that party's side, none ticked, and a saved address MUST also hold each of them the trader ticked.

#### Scenario: Saving and selecting returns to the germinal consignment addresses page with the address
**ID**: SCN-GERMINAL-ADDR-003-A
- **GIVEN** the trader has opened the INS add-address page from the consignor picker of a germinal products notification
- **WHEN** they save the new address and select it
- **THEN** the germinal consignment addresses page of that notification shows the address in the Consignor section with the added banner
- **AND** the address book holds the address with the consignor role

#### Scenario: Cancelling returns to the germinal overview
**ID**: SCN-GERMINAL-ADDR-003-B
- **GIVEN** the trader has opened the INS add-address page from the consignor picker of a germinal products notification
- **WHEN** they cancel and return to the hub
- **THEN** the overview of that germinal products notification is shown

#### Scenario: The add-address link carries the germinal products journey type
**ID**: SCN-GERMINAL-ADDR-003-C
- **GIVEN** the consignor picker of a germinal products notification
- **WHEN** the trader follows "Add a new address"
- **THEN** the INS add-address page opens carrying the germinal products journey type and the notification

#### Scenario: An address added from each party's picker is saved with that party's role
**ID**: SCN-GERMINAL-ADDR-003-D
- **GIVEN** the trader has opened the INS add-address page from the picker of any of the five parties of a germinal products notification
- **WHEN** the page is shown
- **THEN** it offers the other roles on that party's side, none ticked
- **WHEN** they save a new address with none of those roles ticked
- **THEN** the address book holds the address with the details entered and exactly that party's role

### Requirement: Each party's picker is available in Welsh and has no serious accessibility violations
**ID**: REQ-GERMINAL-ADDR-004
The system MUST show every label, hint, column heading, button and message of each of the five germinal party pickers in Welsh when Welsh is chosen. Each picker MUST have no serious or critical accessibility violations.

#### Scenario: Every picker string differs from the English when Welsh is chosen
**ID**: SCN-GERMINAL-ADDR-004-A
- **GIVEN** the trader has chosen Welsh
- **WHEN** a germinal party picker is shown
- **THEN** every label, hint, column heading, button and message on it is shown in Welsh
- **AND** each of those strings differs from its English wording

#### Scenario: Each picker has no serious or critical axe violations, with results and with none
**ID**: SCN-GERMINAL-ADDR-004-B
- **GIVEN** each of the five germinal party pickers
- **WHEN** it lists results, and again when a search matches nothing
- **THEN** it has no serious or critical axe violations
