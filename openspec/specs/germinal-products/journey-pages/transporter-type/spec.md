# Germinal Products Transporter Type Page Specification

## Purpose

**Maturity**: detailing

**Page**: transporter-add

Asks what kind of transporter is being added to a germinal products notification, so the journey knows which details form to show next. The page is reached from "Add a transporter" on the germinal transporter list. It is titled "Choose a transporter type" under the section caption "Add a new transporter".

## Requirements

### Requirement: The page offers Commercial and Private and opens the form of the one chosen
**ID**: REQ-GERMINAL-TRANSPORTER-TYPE-001
The system MUST offer two transporter types, "Private transporter" first with no hint and "Commercial" second with the hint "This can only be a commercial transporter from Northern Ireland.", MUST leave both unchosen when no type has been chosen on the notification, MUST open the commercial transporter details page for Commercial and the private transporter details page for Private, and MUST show the caption "Add a new transporter".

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

#### Scenario: Private is listed first and Commercial carries the Northern Ireland hint
**ID**: SCN-GERMINAL-TRANSPORTER-TYPE-001-C
- **GIVEN** the trader is on the transporter type page of a germinal products notification
- **WHEN** they read the options
- **THEN** "Private transporter" is listed first with no hint
- **AND** "Commercial" is listed second with the hint "This can only be a commercial transporter from Northern Ireland."
- **AND** a Continue button follows them

#### Scenario: Nothing is chosen when no type has been chosen on the notification
**ID**: SCN-GERMINAL-TRANSPORTER-TYPE-001-D
- **GIVEN** no transporter type has been chosen on the germinal products notification
- **WHEN** the trader opens the transporter type page from "Add a transporter"
- **THEN** neither type is shown as chosen

### Requirement: The page warns the trader to check the list for duplicates
**ID**: REQ-GERMINAL-TRANSPORTER-TYPE-002
The system MUST show the heading "Choose a transporter type" and, below it, the warning "Check the transporter list before adding new transporters to avoid duplicates."

#### Scenario: The page carries its heading and the duplicate-check warning
**ID**: SCN-GERMINAL-TRANSPORTER-TYPE-002-A
- **GIVEN** the trader has chosen to add a new transporter on a germinal products notification
- **WHEN** the page loads
- **THEN** it is headed "Choose a transporter type"
- **AND** it warns "Check the transporter list before adding new transporters to avoid duplicates."

### Requirement: A transporter type must be chosen
**ID**: REQ-GERMINAL-TRANSPORTER-TYPE-003
The system MUST refuse to continue when no transporter type is chosen, or when the submitted type is one the page does not offer, keeping the trader on the page with the message "Select a transporter type" in a "There is a problem" summary linking to the first option and shown inline above the radios, and MUST leave the transporter type already saved on the notification unchanged.

#### Scenario: Continuing with nothing chosen is refused
**ID**: SCN-GERMINAL-TRANSPORTER-TYPE-003-A
- **GIVEN** the trader is on the transporter type page of a germinal products notification
- **WHEN** they continue without choosing a type
- **THEN** they stay on the page with "Select a transporter type" in a "There is a problem" summary linking to the first option and shown inline above the radios
- **AND** the transporter type already saved on the notification, if any, is unchanged

#### Scenario: A submitted type the page does not offer is refused
**ID**: SCN-GERMINAL-TRANSPORTER-TYPE-003-B
- **GIVEN** the trader is on the transporter type page of a germinal products notification
- **WHEN** the submitted transporter type is neither Private nor Commercial
- **THEN** they stay on the page with "Select a transporter type" in a "There is a problem" summary linking to the first option and shown inline above the radios
- **AND** the transporter type already saved on the notification, if any, is unchanged

### Requirement: The back link returns to the transporter list, keeping where the trader came from
**ID**: REQ-GERMINAL-TRANSPORTER-TYPE-004
The system MUST return the trader to the germinal transporter list when they follow the back link from the transporter type page, carrying where the trader came to the list from so that the list's own back link is unchanged.

#### Scenario: The back link opens the transporter list
**ID**: SCN-GERMINAL-TRANSPORTER-TYPE-004-A
- **GIVEN** the trader opened the germinal transporter list from another page of the notification and chose "Add a transporter"
- **WHEN** they follow the back link on the transporter type page
- **THEN** the germinal transporter list is shown

### Requirement: The page has no serious or critical accessibility violations
**ID**: REQ-GERMINAL-TRANSPORTER-TYPE-005
The system MUST show the transporter type question with no serious or critical accessibility violations.

#### Scenario: The type question has no accessibility violations
**ID**: SCN-GERMINAL-TRANSPORTER-TYPE-005-A
- **GIVEN** the trader has chosen to add a new transporter on a germinal products notification
- **WHEN** the transporter type question is shown
- **THEN** it has no serious or critical accessibility violations
