# Germinal Products Import Reason Page Specification

## Purpose

**Maturity**: detailing

The germinal products journey's page asking the main reason for the import. The page is titled "Main import reason" and sits under the section caption "About the consignment".

## Requirements

### Requirement: The page shows its frame and the three save controls
**ID**: REQ-GERMINAL-IMPORT-REASON-001
The system MUST show the page with the heading and browser title "Main import reason", the caption "About the consignment", the visually hidden legend "What is the main reason for importing the animals?", a Back link to "What are you importing?", the three save controls "Save and continue", "Save and return to overview" and "Cancel and return to overview", and a status strip naming the notification as germinal products.

#### Scenario: The page is headed Main import reason under its caption
**ID**: SCN-GERMINAL-IMPORT-REASON-001-A
- **GIVEN** the user has saved a commodity on a germinal products notification
- **WHEN** the main import reason page loads
- **THEN** the heading and the browser title read "Main import reason"
- **AND** the caption reads "About the consignment"
- **AND** the three save controls are shown

#### Scenario: Back opens What are you importing?
**ID**: SCN-GERMINAL-IMPORT-REASON-001-B
- **GIVEN** the user is on the germinal products main import reason page
- **WHEN** they follow the Back link
- **THEN** the "What are you importing?" page is shown

#### Scenario: The status strip names the notification as germinal products
**ID**: SCN-GERMINAL-IMPORT-REASON-001-C
- **GIVEN** the user is on the germinal products main import reason page
- **WHEN** the page loads
- **THEN** the status strip names the notification as germinal products beside its reference

### Requirement: The page offers Internal market and Transit with hints for consignments
**ID**: REQ-GERMINAL-IMPORT-REASON-002
The system MUST offer only the reasons Internal market and Transit, in that order, with the hint "For consignments intended for sale or use in Great Britain (England, Scotland or Wales)." under Internal market and the hint "For consignments moving through Great Britain for direct travel to a third country, that will enter Great Britain at one port or airport and leave from a different one within England, Scotland or Wales." under Transit.

#### Scenario: The two reasons are offered in order with their hints
**ID**: SCN-GERMINAL-IMPORT-REASON-002-A
- **GIVEN** the user is on the germinal products main import reason page
- **WHEN** the page loads
- **THEN** the reasons offered are Internal market then Transit
- **AND** Internal market shows the hint "For consignments intended for sale or use in Great Britain (England, Scotland or Wales)."
- **AND** Transit shows the hint "For consignments moving through Great Britain for direct travel to a third country, that will enter Great Britain at one port or airport and leave from a different one within England, Scotland or Wales."

### Requirement: Internal market asks for one of four purposes
**ID**: REQ-GERMINAL-IMPORT-REASON-003
The system MUST reveal "Purpose in the internal market" when the user chooses Internal market, offering only "Transfer of ownership - Sale/gift", "Breeding", "Research" and "Production", in that order, with the hints "Any movement of a consignment that has as its aim the sale of or the transfer of ownership of the consignment from one person or entity to another.", "Consignments for reproduction. This includes animals and germinal products intended to contribute to the genetic pool of a breeding program, improve livestock quality, or produce offspring.", "Animals and germinal products for use in scientific or medical research." and "Animals and germinal products that are farmed for the production of meat, milk, eggs, wool or any other animal product or by-product.", and MUST refuse a missing purpose with "Select a purpose in the internal market" in the error summary and by the purposes.

#### Scenario: The four purposes are revealed in order with their hints
**ID**: SCN-GERMINAL-IMPORT-REASON-003-A
- **GIVEN** the user is on the germinal products main import reason page
- **WHEN** they choose Internal market
- **THEN** "Purpose in the internal market" offers Transfer of ownership - Sale/gift, Breeding, Research and Production in that order
- **AND** Transfer of ownership - Sale/gift shows the hint "Any movement of a consignment that has as its aim the sale of or the transfer of ownership of the consignment from one person or entity to another."
- **AND** Breeding shows the hint "Consignments for reproduction. This includes animals and germinal products intended to contribute to the genetic pool of a breeding program, improve livestock quality, or produce offspring."
- **AND** Research shows the hint "Animals and germinal products for use in scientific or medical research."
- **AND** Production shows the hint "Animals and germinal products that are farmed for the production of meat, milk, eggs, wool or any other animal product or by-product."

#### Scenario: A missing purpose is refused
**ID**: SCN-GERMINAL-IMPORT-REASON-003-B
- **GIVEN** the user has chosen Internal market and no purpose
- **WHEN** they save and continue
- **THEN** the error summary shows "Select a purpose in the internal market"
- **AND** the message is shown by the purposes

#### Scenario: A purpose outside the four is refused and not saved
**ID**: SCN-GERMINAL-IMPORT-REASON-003-C
- **GIVEN** a request that names Internal market and a purpose the page does not offer
- **WHEN** it is saved
- **THEN** the page shows "Select a purpose in the internal market"
- **AND** nothing is saved

### Requirement: Transit asks for a port of exit and a destination country
**ID**: REQ-GERMINAL-IMPORT-REASON-004
The system MUST reveal "Port of exit" then "Destination country" when the user chooses Transit, each a select opening on "Select one" with no hint, and MUST refuse both left unanswered with "Select a port of exit" then "Select a destination country" in the error summary and each message by its field.

#### Scenario: The port of exit and destination country are revealed in order
**ID**: SCN-GERMINAL-IMPORT-REASON-004-A
- **GIVEN** the user is on the germinal products main import reason page
- **WHEN** they choose Transit
- **THEN** "Port of exit" is shown, then "Destination country"
- **AND** each opens on "Select one" with no hint

#### Scenario: Both unanswered are refused in order
**ID**: SCN-GERMINAL-IMPORT-REASON-004-B
- **GIVEN** the user has chosen Transit and answered neither
- **WHEN** they save and continue
- **THEN** the error summary lists "Select a port of exit" then "Select a destination country"
- **AND** each message is shown by its field

#### Scenario: A port of exit or destination country the page does not offer is refused and not saved
**ID**: SCN-GERMINAL-IMPORT-REASON-004-C
- **GIVEN** a request that names Transit and a port of exit or destination country the page does not offer
- **WHEN** it is saved
- **THEN** the page shows the message for that field
- **AND** nothing is saved

### Requirement: A reason outside Internal market and Transit is never saved
**ID**: REQ-GERMINAL-IMPORT-REASON-005
The system MUST refuse a reason other than Internal market and Transit, such as Re-entry, and MUST save no reason, so that the page shows nothing chosen when it is opened again.

#### Scenario: Re-entry is refused and nothing is chosen on reopening
**ID**: SCN-GERMINAL-IMPORT-REASON-005-A
- **GIVEN** a request that names Re-entry as the reason
- **WHEN** it is saved
- **THEN** the page is shown again with an error
- **AND** reopening the page shows no reason chosen

### Requirement: A valid answer is saved and the journey goes on
**ID**: REQ-GERMINAL-IMPORT-REASON-006
The system MUST save Internal market with one of its four purposes, or Transit with a port of exit and a destination country, show the answer again when the page is reopened, mark the overview task complete, and open the next page of the journey.

#### Scenario: Internal market with a purpose is saved and the journey goes on
**ID**: SCN-GERMINAL-IMPORT-REASON-006-A
- **GIVEN** the user has chosen Internal market and Breeding
- **WHEN** they save and continue
- **THEN** the Commodity details page is shown
- **AND** reopening the main import reason page shows Internal market and Breeding chosen
- **AND** the overview marks the task complete

#### Scenario: Transit with a port of exit and destination country is saved and the journey goes on
**ID**: SCN-GERMINAL-IMPORT-REASON-006-B
- **GIVEN** the user has chosen Transit, a port of exit and a destination country
- **WHEN** they save and continue
- **THEN** the Commodity details page is shown

#### Scenario: Saving with no reason chosen saves no reason and leaves the task To do
**ID**: SCN-GERMINAL-IMPORT-REASON-006-C
- **GIVEN** the user has chosen no reason
- **WHEN** they save and continue
- **THEN** no reason is saved
- **AND** the Commodity details page is shown
- **AND** the overview shows the main import reason task To do

### Requirement: Save and return to overview makes the same checks as Save and continue
**ID**: REQ-GERMINAL-IMPORT-REASON-007
The system MUST, when "Save and return to overview" is pressed with Internal market chosen and no purpose, keep the trader on the page, show "Select a purpose in the internal market" in the error summary and inline, keep what was entered and save nothing.

#### Scenario: Save and return to overview refuses Internal market chosen and no purpose
**ID**: SCN-GERMINAL-IMPORT-REASON-007-A
- **GIVEN** a germinal products notification on the "Main import reason" page
- **WHEN** the trader presses Save and return to overview with Internal market chosen and no purpose
- **THEN** the page stays open and the error summary and the field show "Select a purpose in the internal market"
- **AND** what was entered is kept and nothing is saved
