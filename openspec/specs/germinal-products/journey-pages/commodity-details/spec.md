# Germinal Products Commodity Details Page Specification

## Purpose

**Maturity**: detailing
**Page**: consignmentDetails

The germinal products journey's page asking, for each chosen species, its quantity, number of packages and total gross weight, and asking one temperature for the whole notification. The page is titled "Commodity details" and sits under the section caption "Description of the goods".

## Requirements

### Requirement: The page shows its frame, the Selected commodities table and Add another commodity
**ID**: REQ-GERMINAL-COMMODITY-DETAILS-001
The system MUST show the page with the heading and browser title "Commodity details", the caption "Description of the goods", a Back link to "Main import reason", a "Selected commodities" table with one row for each chosen commodity listing every chosen species of that commodity, an "Add another commodity" link, and one group for each commodity headed by its commodity code with a heading for each chosen species.

#### Scenario: The page is headed Commodity details under its caption with its Back link
**ID**: SCN-GERMINAL-COMMODITY-DETAILS-001-A
- **GIVEN** the user has saved a main import reason on a germinal products notification
- **WHEN** the Commodity details page loads
- **THEN** the heading and the browser title read "Commodity details"
- **AND** the caption reads "Description of the goods"
- **AND** a Back link to "Main import reason" is shown

#### Scenario: One Selected commodities row lists every species of a commodity
**ID**: SCN-GERMINAL-COMMODITY-DETAILS-001-B
- **GIVEN** the user chose two species of one germinal commodity
- **WHEN** the Commodity details page loads
- **THEN** the "Selected commodities" table has one row for that commodity
- **AND** the row lists both chosen species
- **AND** a group headed by the commodity code shows a heading for each chosen species

#### Scenario: Back opens Main import reason
**ID**: SCN-GERMINAL-COMMODITY-DETAILS-001-C
- **GIVEN** the user is on the germinal products Commodity details page
- **WHEN** they follow the Back link
- **THEN** the "Main import reason" page is shown

### Requirement: Each species block asks its quantity first
**ID**: REQ-GERMINAL-COMMODITY-DETAILS-002
The system MUST ask each chosen species "Quantity (unit/pieces)" first in its block, in a text field with no hint, and MUST refuse a blank quantity with "Enter the quantity", a quantity that is not a whole number of 1 or more with "Enter a whole number greater than 0", and a quantity above 1,000 with "Quantity must be 1,000 or less", in the error summary and above that species' field, linked to it, while a quantity of 1,000 saves.

#### Scenario: Each species is asked its quantity first with no hint
**ID**: SCN-GERMINAL-COMMODITY-DETAILS-002-A
- **GIVEN** the user is on the germinal products Commodity details page
- **WHEN** the page loads
- **THEN** each species block asks "Quantity (unit/pieces)" before any other question
- **AND** the quantity question shows no hint
- **AND** no species block asks for a number of animals

#### Scenario: A blank quantity is refused
**ID**: SCN-GERMINAL-COMMODITY-DETAILS-002-B
- **GIVEN** the user is on the germinal products Commodity details page
- **WHEN** they leave a species' quantity blank and press Save and continue
- **THEN** the error summary links to that species' quantity with "Enter the quantity"
- **AND** the message is shown above that field

#### Scenario: A quantity that is not a whole number of 1 or more is refused
**ID**: SCN-GERMINAL-COMMODITY-DETAILS-002-C
- **GIVEN** the user is on the germinal products Commodity details page
- **WHEN** they enter "x" or 0 as a species' quantity and press Save and continue
- **THEN** the error summary links to that species' quantity with "Enter a whole number greater than 0"
- **AND** the message is shown above that field

#### Scenario: A quantity above 1,000 is refused and 1,000 saves
**ID**: SCN-GERMINAL-COMMODITY-DETAILS-002-D
- **GIVEN** the user is on the germinal products Commodity details page
- **WHEN** they enter 1001 as a species' quantity and press Save and continue
- **THEN** the error summary links to that species' quantity with "Quantity must be 1,000 or less"
- **AND** entering 1000 saves

### Requirement: A species on the package-count list also asks its number of packages
**ID**: REQ-GERMINAL-COMMODITY-DETAILS-003
The system MUST ask "Number of packages" after the quantity, with no hint, for a species whose commodity is on the package-count list, MUST save a blank number of packages, MUST refuse a value that is not a whole number of 1 or more with "Number of packages must be a whole number greater than 0", and MUST refuse a value above 2,147,483,647 with "Number of packages must be 2,147,483,647 or fewer", in the error summary and above that species' field, linked to it.

#### Scenario: The number of packages is asked after the quantity with no hint
**ID**: SCN-GERMINAL-COMMODITY-DETAILS-003-A
- **GIVEN** the user chose a species of a germinal semen, embryo or ova commodity
- **WHEN** the Commodity details page loads
- **THEN** that species' block asks "Number of packages" after "Quantity (unit/pieces)"
- **AND** the number of packages question shows no hint

#### Scenario: A blank number of packages saves
**ID**: SCN-GERMINAL-COMMODITY-DETAILS-003-B
- **GIVEN** the user is on the germinal products Commodity details page with a valid quantity for every species
- **WHEN** they leave every number of packages blank and press Save and continue
- **THEN** the page saves with no error summary

#### Scenario: A number of packages that is not a whole number of 1 or more is refused
**ID**: SCN-GERMINAL-COMMODITY-DETAILS-003-C
- **GIVEN** the user is on the germinal products Commodity details page
- **WHEN** they enter "x" or 0 as a species' number of packages and press Save and continue
- **THEN** the error summary links to that species' number of packages with "Number of packages must be a whole number greater than 0"
- **AND** the message is shown above that field

#### Scenario: A number of packages above 2,147,483,647 is refused
**ID**: SCN-GERMINAL-COMMODITY-DETAILS-003-D
- **GIVEN** the user is on the germinal products Commodity details page
- **WHEN** they enter 2147483648 as a species' number of packages and press Save and continue
- **THEN** the error summary links to that species' number of packages with "Number of packages must be 2,147,483,647 or fewer"
- **AND** the message is shown above that field

### Requirement: Every species block asks its total gross weight in kilograms
**ID**: REQ-GERMINAL-COMMODITY-DETAILS-004
The system MUST ask "Total gross weight" last in every species block, whatever its commodity, in a narrow text input with the suffix "kg", MUST save a blank total gross weight, MUST ignore spaces around the figure, and MUST refuse a figure that is not a number greater than 0 with "Enter a number greater than 0", a figure above 1,000 with "Total gross weight must be 1,000kg or less", and a figure with more than two decimal places with "Total gross weight must have 2 decimal places or fewer", in the error summary and after the "Error:" prefix above that species' field, linked to it, with what was entered kept in the field.

#### Scenario: The total gross weight is asked last with the suffix kg
**ID**: SCN-GERMINAL-COMMODITY-DETAILS-004-A
- **GIVEN** the user is on the germinal products Commodity details page
- **WHEN** the page loads
- **THEN** every species block asks "Total gross weight" after its other questions
- **AND** the input shows the suffix "kg"

#### Scenario: A blank total gross weight saves
**ID**: SCN-GERMINAL-COMMODITY-DETAILS-004-B
- **GIVEN** the user is on the germinal products Commodity details page with a valid quantity for every species
- **WHEN** they leave every total gross weight blank and press Save and continue
- **THEN** the page saves with no error summary

#### Scenario: A figure that is not a number greater than 0 is refused
**ID**: SCN-GERMINAL-COMMODITY-DETAILS-004-C
- **GIVEN** the user is on the germinal products Commodity details page
- **WHEN** they enter 0 or "abc" as a species' total gross weight and press Save and continue
- **THEN** the error summary titled "There is a problem" links to that species' weight with "Enter a number greater than 0"
- **AND** the message is shown after the "Error:" prefix above that field
- **AND** what was entered is kept in the field

#### Scenario: Spaces around the figure are ignored
**ID**: SCN-GERMINAL-COMMODITY-DETAILS-004-D
- **GIVEN** the user is on the germinal products Commodity details page
- **WHEN** they enter " 24.50 " as a species' total gross weight and save
- **THEN** the weight is saved as 24.50

#### Scenario: A figure above 1,000 is refused and 1,000 saves
**ID**: SCN-GERMINAL-COMMODITY-DETAILS-004-E
- **GIVEN** the user is on the germinal products Commodity details page
- **WHEN** they enter 1000.01 as a species' total gross weight and press Save and continue
- **THEN** the error summary links to that species' weight with "Total gross weight must be 1,000kg or less"
- **AND** entering 1000 saves

#### Scenario: A figure with more than two decimal places is refused
**ID**: SCN-GERMINAL-COMMODITY-DETAILS-004-F
- **GIVEN** the user is on the germinal products Commodity details page
- **WHEN** they enter 1.555 as a species' total gross weight and press Save and continue
- **THEN** the error summary links to that species' weight with "Total gross weight must have 2 decimal places or fewer"
- **AND** entering 12.5 or 24.50 saves

### Requirement: The page asks one optional Temperature question after the species groups
**ID**: REQ-GERMINAL-COMMODITY-DETAILS-005
The system MUST ask one "Temperature" radio question for the whole page after every commodity group, behind a section break, with the hint "How the products will be stored." and the options Ambient, Chilled and Frozen in that order, and MUST save the page with the question unanswered.

#### Scenario: The Temperature question offers three options after the groups
**ID**: SCN-GERMINAL-COMMODITY-DETAILS-005-A
- **GIVEN** the user is on the germinal products Commodity details page
- **WHEN** the page loads
- **THEN** after the species groups a section break is followed by the legend "Temperature" with the hint "How the products will be stored."
- **AND** the options are Ambient, Chilled and Frozen in that order

#### Scenario: An unanswered temperature saves
**ID**: SCN-GERMINAL-COMMODITY-DETAILS-005-B
- **GIVEN** the user is on the germinal products Commodity details page with a valid quantity for every species
- **WHEN** they leave the temperature unanswered and press Save and continue
- **THEN** the page saves with no error summary

### Requirement: The error summary lists errors by question
**ID**: REQ-GERMINAL-COMMODITY-DETAILS-006
The system MUST list every quantity error, species by species, then every number of packages error, then every total gross weight error in the error summary, each linking to its own field, and MUST list only those messages however the temperature is answered.

#### Scenario: Errors are listed quantity, then number of packages, then total gross weight
**ID**: SCN-GERMINAL-COMMODITY-DETAILS-006-A
- **GIVEN** two species each with a quantity, a number of packages and a total gross weight that are refused
- **WHEN** the user presses Save and continue
- **THEN** the error summary lists both quantity errors, then both number of packages errors, then both total gross weight errors
- **AND** each links to its own field

#### Scenario: The temperature never adds an error
**ID**: SCN-GERMINAL-COMMODITY-DETAILS-006-B
- **GIVEN** the user has errors on the page
- **WHEN** they press Save and continue with the temperature unanswered or answered
- **THEN** the error summary lists only quantity, number of packages and total gross weight messages

#### Scenario: Save and return to overview lists the same errors as Save and continue
**ID**: SCN-GERMINAL-COMMODITY-DETAILS-006-C
- **GIVEN** a blank quantity, a total gross weight of 0 and a total gross weight over 1,000
- **WHEN** the user presses Save and return to overview
- **THEN** the page stays open, nothing is saved and the error summary lists the same errors in the same order as Save and continue does

### Requirement: A valid save opens the page the journey puts next
**ID**: REQ-GERMINAL-COMMODITY-DETAILS-007
The system MUST open the Identification details page after a valid Save and continue, MUST save with a blank number of packages, a blank total gross weight and no temperature, and MUST ask a total gross weight only in each species block, with no page asking one for the whole consignment.

#### Scenario: A valid save opens the Identification details page
**ID**: SCN-GERMINAL-COMMODITY-DETAILS-007-A
- **GIVEN** the user is on the germinal products Commodity details page with a valid quantity for every species
- **WHEN** they leave the temperature, every number of packages and every total gross weight blank and press Save and continue
- **THEN** the Identification details page is shown
- **AND** no error summary is shown

#### Scenario: No page asks a total gross weight for the whole consignment
**ID**: SCN-GERMINAL-COMMODITY-DETAILS-007-B
- **GIVEN** the germinal products journey
- **WHEN** its pages are listed
- **THEN** none of them asks a total gross weight for the whole consignment

### Requirement: Saved answers are shown again and held on the notification record
**ID**: REQ-GERMINAL-COMMODITY-DETAILS-008
The system MUST show a saved quantity, number of packages, total gross weight and temperature again when the page is reopened, and MUST hold the quantity, the number of packages and the total gross weight in kilograms as a decimal on each species line and the one temperature answer on every commodity line of the notification.

#### Scenario: Saved answers are shown again on reopening
**ID**: SCN-GERMINAL-COMMODITY-DETAILS-008-A
- **GIVEN** the user saved a quantity, a number of packages, a total gross weight of 24.50 and the temperature Chilled
- **WHEN** they reopen the Commodity details page
- **THEN** each saved answer is shown again

#### Scenario: The record holds the answers
**ID**: SCN-GERMINAL-COMMODITY-DETAILS-008-B
- **GIVEN** the user saved a quantity, a number of packages, a total gross weight of 24.50 and the temperature Chilled
- **WHEN** the notification record is read
- **THEN** each species line holds its quantity, number of packages and total gross weight of 24.50
- **AND** every commodity line holds the temperature

### Requirement: Add another commodity returns to Commodity details
**ID**: REQ-GERMINAL-COMMODITY-DETAILS-009
The system MUST open "What are you importing?" with the current choices ticked from "Add another commodity" and return to Commodity details when the choices are saved, and MUST return to "What are you importing?" when the last commodity is removed.

#### Scenario: Add another commodity returns to Commodity details
**ID**: SCN-GERMINAL-COMMODITY-DETAILS-009-A
- **GIVEN** the user saved a quantity on the Commodity details page
- **WHEN** they follow Add another commodity and save their choices
- **THEN** the Commodity details page is shown with the saved quantity kept

#### Scenario: Removing the last commodity returns to What are you importing?
**ID**: SCN-GERMINAL-COMMODITY-DETAILS-009-B
- **GIVEN** the user is on the Commodity details page with one commodity
- **WHEN** they remove that commodity
- **THEN** the "What are you importing?" page is shown
