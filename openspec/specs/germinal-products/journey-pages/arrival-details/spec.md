# Germinal Products Arrival Details Page Specification

## Purpose

**Maturity**: detailing

**Page**: port-of-entry

Asks how and when a germinal products consignment arrives at its port of entry, and confines the arrival date to a window from one week back to six months ahead. The page is titled "Arrival details" and sits under the section caption "Transport and arrival". The means of transport is the one answer the page needs before it goes on; the arrival date, port of entry, transport identification and transport document reference can all be left for later.

## Requirements

### Requirement: The page asks five arrival questions, with their hints, options and error messages
**ID**: REQ-GERMINAL-ARRIVAL-001
The system MUST ask "Arrival date at port of entry", "Port of entry", "Means of transport to the port of entry", "Transport identification" and "Transport document reference", in that order, each in the GOV.UK medium label size. It MUST hint the arrival date with "The expected date of arrival at the port of entry. For example, 27/3/2026", the port of entry with "Select where the transporter will enter with the consignment. Start typing to search by port or airport name or code.", the transport identification with "Enter one of the following:" and a list of flight number, train number, road vehicle registration number, and vessel name (for ferries, also the road vehicle registration number), and the transport document reference with "Enter the reference number on the air waybill, bill of lading, sea waybill, road consignment note (CMR) or other transport document." It MUST offer the means of transport as "Select one", "Air", "Rail", "Road" and "Sea", in that order, and show "Select a port" in the port search while no port is chosen and "No ports found" when the text typed matches no port. It MUST accept an arrival date from one week before today to six months after it, and a transport identification and transport document reference of up to 58 characters each, and MUST let the page go on once a means of transport is chosen with every other answer left blank. It MUST refuse a save with "Enter a real arrival date" for a date that does not exist, "Arrival date at port of entry must be between <earliest> and <latest>" for a date outside the window, "Select a means of transport to the port of entry" when none is chosen, and "Transport identification must be 58 characters or less" or "Transport document reference must be 58 characters or less" for a longer answer. When the page reopens with a saved arrival date that has left the window, or a saved port that is no longer offered, it MUST show "The saved arrival date is no longer a date you can choose. Enter a new arrival date." or "The saved port of entry is no longer available. Select a port from the list."

#### Scenario: The page asks its five questions in order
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

#### Scenario: The questions carry their hints
**ID**: SCN-GERMINAL-ARRIVAL-001-C
- **GIVEN** the trader is on the germinal products arrival details page
- **WHEN** the page loads
- **THEN** the arrival date hint reads "The expected date of arrival at the port of entry. For example, 27/3/2026"
- **AND** the port of entry hint reads "Select where the transporter will enter with the consignment. Start typing to search by port or airport name or code."
- **AND** the transport identification hint opens with "Enter one of the following:" and lists flight number, train number, road vehicle registration number, and vessel name (for ferries, also the road vehicle registration number)
- **AND** the transport document reference hint reads "Enter the reference number on the air waybill, bill of lading, sea waybill, road consignment note (CMR) or other transport document."
- **AND** each of the five questions is set in the medium label size

#### Scenario: The port and means of transport offer their options
**ID**: SCN-GERMINAL-ARRIVAL-001-D
- **GIVEN** the trader is on the germinal products arrival details page with no port chosen
- **WHEN** the page loads
- **THEN** the means of transport options read "Select one", "Air", "Rail", "Road", "Sea" in that order
- **AND** the port search shows "Select a port"
- **WHEN** the trader types text that matches no port
- **THEN** the port search shows "No ports found"

#### Scenario: A means of transport alone lets the page go on
**ID**: SCN-GERMINAL-ARRIVAL-001-E
- **GIVEN** the trader has chosen a means of transport and left the arrival date, port of entry, transport identification and transport document reference blank
- **WHEN** they press Save and continue
- **THEN** the next page is shown and no error summary is shown

#### Scenario: Each refused answer shows its own error message
**ID**: SCN-GERMINAL-ARRIVAL-001-F
- **GIVEN** the trader is on the germinal products arrival details page
- **WHEN** they press Save and continue with an arrival date outside the window from one week before today to six months after it, a transport identification of 59 characters and a transport document reference of 59 characters
- **THEN** the page stays open and the error summary and the fields show "Arrival date at port of entry must be between <earliest> and <latest>", naming the first and last days of the window, "Transport identification must be 58 characters or less" and "Transport document reference must be 58 characters or less"
- **AND** what was entered is kept and nothing is saved

#### Scenario: A saved answer that is no longer allowed is named when the page reopens
**ID**: SCN-GERMINAL-ARRIVAL-001-G
- **GIVEN** a germinal products notification with a saved arrival date now more than one week in the past and a saved port that is no longer offered
- **WHEN** the trader opens the arrival details page
- **THEN** the error summary and the fields show "The saved arrival date is no longer a date you can choose. Enter a new arrival date." and "The saved port of entry is no longer available. Select a port from the list."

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
