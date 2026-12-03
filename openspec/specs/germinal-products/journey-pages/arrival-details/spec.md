# Germinal Products Arrival Details Page Specification

## Purpose

**Maturity**: detailing

**Page**: port-of-entry

Asks how and when a germinal products consignment arrives at its port of entry. The page is titled "Arrival details" and sits under the section caption "Transport and arrival". It is a copy of `live-animals/journey-pages/arrival-details`.

## Requirements

### Requirement: The page asks the five arrival questions the live animals arrival page asks
**ID**: REQ-GERMINAL-ARRIVAL-001
The system MUST ask for the arrival date at the port of entry, the port of entry, the means of transport, the transport identification and the transport document reference, in that order, with the same labels, hints, options and error messages as the live animals arrival details page, because the data specification gives one set of questions for both journeys.

#### Scenario: The page asks the same questions in the same order
**ID**: SCN-GERMINAL-ARRIVAL-001-A
- **GIVEN** the trader has reached the arrival details page of a germinal products notification
- **WHEN** the page loads
- **THEN** it asks "Arrival date at port of entry", "Port of entry", "Means of transport to the port of entry", "Transport identification" and "Transport document reference", in that order
- **AND** the arrival date must be a real date inside the arrival window, the means of transport must be chosen, and the transport identification and transport document reference are each limited to 58 characters

#### Scenario: The page shows the Transport and arrival caption
**ID**: SCN-GERMINAL-ARRIVAL-001-B
- **GIVEN** the trader is on the germinal products arrival details page
- **WHEN** the page loads
- **THEN** its section caption reads "Transport and arrival"

### Requirement: Every string the page shows is shown in Welsh
**ID**: REQ-GERMINAL-ARRIVAL-002
The system MUST show every string the germinal products arrival details page shows in English also in Welsh, with no English string lacking its Welsh and no Welsh string without an English one.

#### Scenario: The Welsh copy matches the English copy string for string
**ID**: SCN-GERMINAL-ARRIVAL-002-A
- **GIVEN** the germinal products arrival details page in English and in Welsh
- **WHEN** the strings of both are compared
- **THEN** every English string has a Welsh string and every Welsh string has an English string

### Requirement: Save and return to overview makes the same checks as Save and continue
**ID**: REQ-GERMINAL-ARRIVAL-003
The system MUST, when "Save and return to overview" is pressed with an arrival date of 31/02/2026 and no means of transport, keep the trader on the page, show "Enter a real arrival date" and "Select a means of transport to the port of entry" in the error summary and inline, keep what was entered and save nothing.

#### Scenario: Save and return to overview refuses an arrival date of 31/02/2026 and no means of transport
**ID**: SCN-GERMINAL-ARRIVAL-003-A
- **GIVEN** a germinal products notification on the "Arrival details" page
- **WHEN** the trader presses Save and return to overview with an arrival date of 31/02/2026 and no means of transport
- **THEN** the page stays open and the error summary and the field show "Enter a real arrival date" and "Select a means of transport to the port of entry"
- **AND** what was entered is kept and nothing is saved
