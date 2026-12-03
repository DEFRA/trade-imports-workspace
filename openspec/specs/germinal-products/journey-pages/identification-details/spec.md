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

### Requirement: Every field is optional and a blank form saves
**ID**: REQ-GERMINAL-IDENT-006
The system MUST let a trader save the page with any or all of its fields blank, show no error summary, and move on to Arrival details.

#### Scenario: A wholly blank form saves and opens Arrival details
**ID**: SCN-GERMINAL-IDENT-006-A
- **GIVEN** a germinal products notification on the Identification details page with every field blank
- **WHEN** the trader presses Save and continue
- **THEN** no error summary is shown
- **AND** the Arrival details page is shown

#### Scenario: Only an identification number or mark entered saves and opens Arrival details
**ID**: SCN-GERMINAL-IDENT-006-B
- **GIVEN** a germinal products notification on the Identification details page with only the identification number or mark filled in
- **WHEN** the trader presses Save and continue
- **THEN** no error summary is shown
- **AND** the Arrival details page is shown

### Requirement: The donor and the identification mark are capped at 58 characters
**ID**: REQ-GERMINAL-IDENT-007
The system MUST refuse a donor name or identification over 58 characters with "Donor name/ID must be 58 characters or less", and an identification number or mark over 58 characters with "Identification number/mark must be 58 characters or less", each in the error summary and inline on its field, and MUST save 58 characters of any kind.

#### Scenario: A donor of 59 characters is refused
**ID**: SCN-GERMINAL-IDENT-007-A
- **GIVEN** a germinal products notification on the Identification details page
- **WHEN** the trader types 59 characters as the donor and presses Save and continue
- **THEN** the error summary and the donor field show "Donor name/ID must be 58 characters or less"
- **AND** the page stays open with the donor as typed and nothing saved

#### Scenario: An identification mark of 59 characters is refused
**ID**: SCN-GERMINAL-IDENT-007-B
- **GIVEN** a germinal products notification on the Identification details page
- **WHEN** the trader types 59 characters as the identification number or mark and presses Save and continue
- **THEN** the error summary and the mark field show "Identification number/mark must be 58 characters or less"

#### Scenario: 58 characters of any kind save
**ID**: SCN-GERMINAL-IDENT-007-C
- **GIVEN** a germinal products notification on the Identification details page
- **WHEN** the trader types 58 characters of letters, digits, spaces and punctuation as the donor and as the mark and presses Save and continue
- **THEN** both save and the Arrival details page is shown

### Requirement: Each date must be day, month and four-digit year and a real date, and nothing else is checked
**ID**: REQ-GERMINAL-IDENT-008
The system MUST refuse a collection or production date not given as day, month and four-digit year with "Enter a collection date in the format DD/MM/YYYY" or "Enter a production date in the format DD/MM/YYYY", and one in that form that is not a real date with "Collection date must be a real date" or "Production date must be a real date", each in the error summary and inline. The system MUST save any real date, past or future, with a one- or two-digit day and month, and MUST NOT compare the production date with the collection date.

#### Scenario: A collection date in the wrong form is refused
**ID**: SCN-GERMINAL-IDENT-008-A
- **GIVEN** a germinal products notification on the Identification details page
- **WHEN** the trader types 2026-09-01 as the collection date and presses Save and continue
- **THEN** the error summary and the collection date field show "Enter a collection date in the format DD/MM/YYYY"

#### Scenario: A production date in the wrong form is refused
**ID**: SCN-GERMINAL-IDENT-008-B
- **GIVEN** a germinal products notification on the Identification details page
- **WHEN** the trader types 2026-09-01 as the production date and presses Save and continue
- **THEN** the error summary and the production date field show "Enter a production date in the format DD/MM/YYYY"

#### Scenario: A collection date that is not real is refused
**ID**: SCN-GERMINAL-IDENT-008-C
- **GIVEN** a germinal products notification on the Identification details page
- **WHEN** the trader types 99/99/2026 as the collection date and presses Save and continue
- **THEN** the error summary and the collection date field show "Collection date must be a real date"

#### Scenario: A production date that is not real is refused
**ID**: SCN-GERMINAL-IDENT-008-D
- **GIVEN** a germinal products notification on the Identification details page
- **WHEN** the trader types 31/02/2026 as the production date and presses Save and continue
- **THEN** the error summary and the production date field show "Production date must be a real date"

#### Scenario: Any real date saves and reads back as typed
**ID**: SCN-GERMINAL-IDENT-008-E
- **GIVEN** a germinal products notification on the Identification details page
- **WHEN** the trader saves a collection date of 1/9/2026, a past date, a future date, or a production date earlier than the collection date
- **THEN** each saves with no error
- **AND** each is shown again as typed when the page is reopened

### Requirement: Several refused answers are listed in field order, each linked to its own field
**ID**: REQ-GERMINAL-IDENT-009
The system MUST re-render the page with an error summary titled "There is a problem" that lists the refused answers in the order the fields are asked, Donor name/ID, Collection date, Production date then Identification number/mark, species by species, each linking to its own field, and MUST show each field in error with its message after the "Error:" prefix and keep what was typed.

#### Scenario: Four refused answers are listed in field order
**ID**: SCN-GERMINAL-IDENT-009-A
- **GIVEN** a germinal products notification on the Identification details page
- **WHEN** the trader types an over-long donor, a collection date of 2026-09-01, a production date of 31/02/2026 and an over-long mark and presses Save and continue
- **THEN** the error summary titled "There is a problem" lists the donor, collection date, production date and mark messages in that order
- **AND** each entry links to its own field, which shows its message and what was typed

### Requirement: Each date is a text input that works without JavaScript, with a Choose date calendar over it
**ID**: REQ-GERMINAL-IDENT-010
The system MUST show each date as a single text input that can be typed in and saved with JavaScript turned off, and MUST offer a "Choose date" toggle over each input that opens a month grid with previous and next year and month buttons, "Select" and "Close", and fills the input with the day, month and four-digit year of the picked day.

#### Scenario: Dates are typed and saved without JavaScript
**ID**: SCN-GERMINAL-IDENT-010-A
- **GIVEN** a germinal products notification on the Identification details page with JavaScript turned off
- **WHEN** the trader types both dates and presses Save and continue
- **THEN** both dates are shown again as typed when the page is reopened

#### Scenario: A picked day fills the input
**ID**: SCN-GERMINAL-IDENT-010-B
- **GIVEN** a germinal products notification on the Identification details page
- **WHEN** the trader opens a date's "Choose date" calendar and picks a day
- **THEN** the calendar offers previous and next year and month buttons, "Select" and "Close"
- **AND** the date's input holds the picked day as day, month and four-digit year

### Requirement: Save and return to overview makes the same checks as Save and continue
**ID**: REQ-GERMINAL-IDENT-011
The system MUST, when "Save and return to overview" is pressed with refused answers, keep the trader on the page, show the same errors in the same order as "Save and continue" and save nothing, and MUST save the answers and show the overview when every answer is valid.

#### Scenario: Both buttons show the same errors in the same order
**ID**: SCN-GERMINAL-IDENT-011-A
- **GIVEN** a germinal products notification on the Identification details page
- **WHEN** the trader types a donor over 58 characters and a collection date that is not real and presses Save and return to overview
- **THEN** the page stays open and the error summary lists the donor message then the collection date message, as Save and continue does

#### Scenario: Save and return to overview saves valid answers and shows the overview
**ID**: SCN-GERMINAL-IDENT-011-B
- **GIVEN** a germinal products notification on the Identification details page with valid answers
- **WHEN** the trader presses Save and return to overview
- **THEN** the answers are saved and the overview is shown
