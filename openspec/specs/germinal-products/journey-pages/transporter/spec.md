# Germinal Products Transporter Details Page Specification

## Purpose

**Maturity**: detailing

**Page**: transporters

Lists the transporters a germinal products consignment may travel with, the organisation's own transporters held in the address book followed by the ones the service ships, letting the trader choose one or add a new one. The page is titled "Transporter details" and sits under the section caption "Transport and arrival".

## Requirements

### Requirement: The page lists the transporters and offers a new one to add
**ID**: REQ-GERMINAL-TRANSPORTER-001
The system MUST show the section caption "Transport and arrival" above the heading "Transporter details", and MUST list, under the heading "Select a transporter", the organisation's own transporters held in the address book followed by the ones the service ships. Each row MUST carry a radio to choose it and show the transporter's name, address, approval number ("Not applicable" for a transporter with none), type ("Commercial" or "Private") and a status tag (green "Approved" or magenta "New"), under columns headed Name, Address, Approval number, Type and Status, and MUST end with a "View details" link. The system MUST offer a search labelled "Search", hinted "Name, address or approval number" and run from a "Search" button, that narrows the list to transporters matching the term by name, address, approval number, type or status, ignoring case and accents, and MUST show "No transporters match your search." in place of the table when nothing matches. The system MUST show one row for each transporter name the organisation has added, the newest record of that name, and MUST show an added transporter in place of a shipped one of the same name. The system MUST offer an "Add a transporter" button that opens "Choose a transporter type".

#### Scenario: The page is headed and offers Add a new transporter
**ID**: SCN-GERMINAL-TRANSPORTER-001-A
- **GIVEN** the trader has reached the transporter list of a germinal products notification
- **WHEN** the page loads
- **THEN** it is headed "Transporter details" under the caption "Transport and arrival" and offers the button to add a new transporter

#### Scenario: The list shows every transporter's key facts under the right column
**ID**: SCN-GERMINAL-TRANSPORTER-001-B
- **GIVEN** the trader has reached the transporter list of a germinal products notification
- **WHEN** the page loads
- **THEN** every known transporter is shown as a row under columns headed Name, Address, Approval number, Type and Status, ending with a "View details" link
- **AND** a transporter with no approval number reads "Not applicable" in that column

#### Scenario: An approved transporter is tagged green, a newly added one magenta
**ID**: SCN-GERMINAL-TRANSPORTER-001-C
- **GIVEN** the transporter list of a germinal products notification is shown
- **WHEN** a row is for a transporter already approved
- **THEN** it carries a green "Approved" tag
- **WHEN** a row is for a transporter added but not yet approved
- **THEN** it carries a magenta "New" tag

#### Scenario: Searching narrows the list by name, address, approval number, type or status
**ID**: SCN-GERMINAL-TRANSPORTER-001-D
- **GIVEN** the trader is on the transporter list of a germinal products notification
- **WHEN** they search by a transporter's name, its address, its approval number, its type or its status
- **THEN** only the matching transporters are shown

#### Scenario: A search matching nothing says so, rather than showing an empty table
**ID**: SCN-GERMINAL-TRANSPORTER-001-E
- **GIVEN** the trader searches the transporter list of a germinal products notification for a term matching no transporter
- **WHEN** the results are shown
- **THEN** "No transporters match your search." is shown in place of the table

#### Scenario: Add a transporter opens the transporter type question
**ID**: SCN-GERMINAL-TRANSPORTER-001-F
- **GIVEN** the trader is on the transporter list of a germinal products notification
- **WHEN** they choose "Add a transporter"
- **THEN** the "Choose a transporter type" page opens

#### Scenario: Two transporters added under one name show as one row, the newest, checked for a transporter saved under that name
**ID**: SCN-GERMINAL-TRANSPORTER-001-G
- **GIVEN** the organisation has added two transporters under one name, with different addresses
- **AND** the notification holds a transporter saved under that name
- **WHEN** the trader opens the transporter list
- **THEN** the list shows one row of that name, the newest, with its radio checked

#### Scenario: An added transporter is shown in place of a shipped one of the same name
**ID**: SCN-GERMINAL-TRANSPORTER-001-H
- **GIVEN** the organisation has added a transporter with the name of one the service ships
- **WHEN** the trader opens the transporter list
- **THEN** the added transporter is shown under that name and the shipped one is not

### Requirement: A chosen transporter is saved and the Upload documents page follows
**ID**: REQ-GERMINAL-TRANSPORTER-002
The system MUST save the transporter the trader chooses against the notification and open the Upload documents page on Save and continue, and MUST list a transporter just added as the chosen row with a one-time success banner.

#### Scenario: Choosing a listed transporter opens Upload documents
**ID**: SCN-GERMINAL-TRANSPORTER-002-A
- **GIVEN** the trader has chosen a listed transporter on a germinal products notification
- **WHEN** they save and continue
- **THEN** the Upload documents page is shown

#### Scenario: An added transporter is listed with the success banner
**ID**: SCN-GERMINAL-TRANSPORTER-002-B
- **GIVEN** the trader has added a commercial or a private transporter to a germinal products notification
- **WHEN** the transporter list is shown
- **THEN** the added transporter is listed and a success banner says it was added

### Requirement: Save and return to overview makes the same checks as Save and continue
**ID**: REQ-GERMINAL-TRANSPORTER-003
The system MUST, when "Save and return to overview" is pressed with no transporter chosen, keep the trader on the page, show "Select a transporter from the list" in the error summary and inline, keep what was entered and save nothing.

#### Scenario: Save and return to overview refuses no transporter chosen
**ID**: SCN-GERMINAL-TRANSPORTER-003-A
- **GIVEN** a germinal products notification on the "Transporter details" page
- **WHEN** the trader presses Save and return to overview with no transporter chosen
- **THEN** the page stays open and the error summary and the field show "Select a transporter from the list"
- **AND** what was entered is kept and nothing is saved
