# Germinal Products Overview Page Specification

## Purpose

**Maturity**: detailing

**Page**: hub

The germinal products notification's overview, listing the tasks the notification has so far and the totals of its commodity lines. The page is titled "Overview".

## Requirements

### Requirement: The overview lists the origin task and links to it
**ID**: REQ-GERMINAL-OVERVIEW-001
The system MUST list the task "Where is this consignment coming from?" first under the numbered section "1. About the consignment", tagged "To do" until the origin answers are given and "Complete" after, linking to the origin of the import page, and MUST offer a button that returns to the dashboard.

#### Scenario: The overview offers the origin task and returns to the dashboard
**ID**: SCN-GERMINAL-OVERVIEW-001-A
- **GIVEN** the user has saved the origin answers of a germinal products notification
- **WHEN** they open the overview
- **THEN** the task list is headed "Notification task list" and shows the section "1. About the consignment" with the origin task tagged "Complete"
- **AND** a button returns to the dashboard

#### Scenario: The origin task opens the origin page with Back to the overview
**ID**: SCN-GERMINAL-OVERVIEW-001-B
- **GIVEN** the user is on the overview
- **WHEN** they open the origin task and follow the Back link
- **THEN** the overview is shown

### Requirement: The overview lists the consignment addresses task and tags it by the five addresses
**ID**: REQ-GERMINAL-OVERVIEW-002
The system MUST show the section "5. Addresses" holding one task, "Consignment addresses", hinted "Consignor or Exporter, Consignee, Importer and Place of Destination" under its link, tagged "To do" while any of the five consignment addresses is missing and "Complete" once all five are given, and linking to the consignment addresses page.

#### Scenario: The task is hinted and tagged To do while an address is missing
**ID**: SCN-GERMINAL-OVERVIEW-002-A
- **GIVEN** a germinal products notification with four of the five consignment addresses given
- **WHEN** the trader opens the overview
- **THEN** the section "5. Addresses" shows the task "Consignment addresses" with the hint "Consignor or Exporter, Consignee, Importer and Place of Destination"
- **AND** the task is tagged "To do"

#### Scenario: The task is tagged Complete once all five addresses are given
**ID**: SCN-GERMINAL-OVERVIEW-002-B
- **GIVEN** a germinal products notification with all five consignment addresses given
- **WHEN** the trader opens the overview
- **THEN** the task "Consignment addresses" is tagged "Complete"

#### Scenario: The task opens the consignment addresses page
**ID**: SCN-GERMINAL-OVERVIEW-002-C
- **GIVEN** the trader is on the overview of a germinal products notification
- **WHEN** they open the task "Consignment addresses"
- **THEN** the consignment addresses page is shown

### Requirement: The overview lists the commodity and import reason tasks after the origin task
**ID**: REQ-GERMINAL-OVERVIEW-003
The system MUST list the tasks "What are you importing?" and "Main import reason", in that order after the origin task under the section "1. About the consignment", each tagged "To do" until its page is answered and "Complete" after, and each linking to its page.

#### Scenario: The two tasks follow the origin task in order
**ID**: SCN-GERMINAL-OVERVIEW-003-A
- **GIVEN** a germinal products notification with only origin answered
- **WHEN** the trader opens the overview
- **THEN** the section "1. About the consignment" lists "Where is this consignment coming from?", "What are you importing?" and "Main import reason" in that order
- **AND** the tasks "What are you importing?" and "Main import reason" are tagged "To do"

#### Scenario: The tasks are tagged Complete once their pages are answered
**ID**: SCN-GERMINAL-OVERVIEW-003-B
- **GIVEN** a germinal products notification with a commodity and a main import reason saved
- **WHEN** the trader opens the overview
- **THEN** the tasks "What are you importing?" and "Main import reason" are tagged "Complete"

### Requirement: The overview lists the Commodity details task under Description of the goods
**ID**: REQ-GERMINAL-OVERVIEW-004
The system MUST list the task "Commodity details" under the section "2. Description of the goods", tagged "To do" while no species is chosen, while any chosen species has no quantity, and while a number of packages or a total gross weight is entered that is not valid, and "Complete" once every chosen species has a whole number quantity from 1 to 1,000 and every number of packages and total gross weight entered is valid, and linking to the Commodity details page.

#### Scenario: The Commodity details task is listed under its section
**ID**: SCN-GERMINAL-OVERVIEW-004-A
- **GIVEN** a germinal products notification with a commodity and a main import reason saved
- **WHEN** the trader opens the overview
- **THEN** the section "2. Description of the goods" lists the task "Commodity details"

#### Scenario: The Commodity details task is tagged To do until every species has a quantity
**ID**: SCN-GERMINAL-OVERVIEW-004-B
- **GIVEN** a germinal products notification with a chosen species that has no quantity
- **WHEN** the trader opens the overview
- **THEN** the task "Commodity details" is tagged "To do"
- **AND** the task "What are you importing?" is tagged "Complete"

#### Scenario: The Commodity details task is tagged Complete once every species has a quantity
**ID**: SCN-GERMINAL-OVERVIEW-004-C
- **GIVEN** a germinal products notification whose chosen species each have a quantity
- **WHEN** the trader opens the overview
- **THEN** the task "Commodity details" is tagged "Complete"

#### Scenario: The Commodity details task is tagged Complete with a quantity, packages of 1 or more and a weight above 0
**ID**: SCN-GERMINAL-OVERVIEW-004-E
- **GIVEN** a germinal products notification whose chosen species each have a quantity, a number of packages of 1 or more and a total gross weight above 0
- **WHEN** the trader opens the overview
- **THEN** the task "Commodity details" is tagged "Complete"

#### Scenario: The Commodity details task is tagged To do while a number of packages or a total gross weight is 0
**ID**: SCN-GERMINAL-OVERVIEW-004-F
- **GIVEN** a germinal products notification whose chosen species has a quantity and either a number of packages of 0 or a total gross weight of 0
- **WHEN** the trader opens the overview
- **THEN** the task "Commodity details" is tagged "To do"

#### Scenario: The Commodity details task is tagged To do while no species is chosen
**ID**: SCN-GERMINAL-OVERVIEW-004-G
- **GIVEN** a germinal products notification with no species chosen
- **WHEN** the trader opens the overview
- **THEN** the task "Commodity details" is tagged "To do"

#### Scenario: The Commodity details task links to the Commodity details page
**ID**: SCN-GERMINAL-OVERVIEW-004-D
- **GIVEN** a germinal products notification with a commodity and a main import reason saved
- **WHEN** the trader opens the overview
- **THEN** the task "Commodity details" links to the Commodity details page

### Requirement: The overview lists the Identification details task after Commodity details once the notification holds a commodity
**ID**: REQ-GERMINAL-OVERVIEW-005
The system MUST list the task "Identification details" under the section "2. Description of the goods" after "Commodity details" once the notification holds a commodity whose Commodity details are saved, MUST leave it off while the notification holds none, and MUST link it to the Identification details page. The system MUST tag the task "Complete" only once every selected species, a lone species included, has at least one of the four identifiers saved, and "To do" otherwise.

#### Scenario: A lone species with no identifier leaves the task To do
**ID**: SCN-GERMINAL-OVERVIEW-005-C
- **GIVEN** a germinal products notification whose only species has no identifier saved
- **WHEN** the trader opens the overview
- **THEN** the task "Identification details" is tagged "To do"

#### Scenario: A lone species with one identifier completes the task
**ID**: SCN-GERMINAL-OVERVIEW-005-D
- **GIVEN** a germinal products notification whose only species has just a donor saved
- **WHEN** the trader opens the overview
- **THEN** the task "Identification details" is tagged "Complete"

#### Scenario: Two species with only one identified leave the task To do
**ID**: SCN-GERMINAL-OVERVIEW-005-E
- **GIVEN** a germinal products notification with two species where only the first has an identifier
- **WHEN** the trader opens the overview
- **THEN** the task "Identification details" is tagged "To do"

#### Scenario: The Identification details task is listed after Commodity details
**ID**: SCN-GERMINAL-OVERVIEW-005-A
- **GIVEN** a germinal products notification with a commodity, a main import reason and a quantity saved
- **WHEN** the trader opens the overview
- **THEN** the section "2. Description of the goods" lists "Commodity details" and then "Identification details"
- **AND** the task "Identification details" links to the Identification details page

#### Scenario: The Identification details task is left off while no commodity is chosen
**ID**: SCN-GERMINAL-OVERVIEW-005-B
- **GIVEN** a germinal products notification with no commodity chosen
- **WHEN** the trader opens the overview
- **THEN** no task "Identification details" is listed

### Requirement: The overview is headed Overview and offers Review and submit then Return to dashboard
**ID**: REQ-GERMINAL-OVERVIEW-006
The system MUST head the overview "Overview", show the notification's status and reference, head its task list "Notification task list" over its numbered sections, hold only "Commodity details" and then "Identification details" where a chosen commodity needs identifiers under the section "2. Description of the goods", title the browser tab "Overview - Import notification service - GOV.UK", and offer the buttons "Review and submit" then "Return to dashboard".

#### Scenario: The overview offers Review and submit then Return to dashboard
**ID**: SCN-GERMINAL-OVERVIEW-006-A
- **GIVEN** the trader is on the overview of a germinal products notification
- **WHEN** the page is shown
- **THEN** its buttons read "Review and submit" then "Return to dashboard"
- **AND** the browser tab reads "Overview - Import notification service - GOV.UK"

#### Scenario: The overview has no serious or critical accessibility violations
**ID**: SCN-GERMINAL-OVERVIEW-006-B
- **GIVEN** the trader is on the overview of a germinal products notification, with the totals at zero and again with quantities and packages entered
- **WHEN** the page is scanned against WCAG 2.2 A and AA
- **THEN** it has no serious or critical violations

### Requirement: Your commodities shows the quantity and number of packages totals
**ID**: REQ-GERMINAL-OVERVIEW-007
The system MUST show under "Your commodities" exactly two cards, in this order: "Units/pieces" with the caption "Total quantity in this consignment" in a region named "Quantity summary", then "Packages/boxes" with the caption "Total number of packages in this consignment" in a region named "Packages summary". The "Units/pieces" card MUST read the total of the saved quantities that are positive whole numbers and the "Packages/boxes" card the total of the saved numbers of packages, and each MUST read "0" when its total is not above zero.

#### Scenario: The two cards are labelled and captioned and read 0 before any quantity is given
**ID**: SCN-GERMINAL-OVERVIEW-007-A
- **GIVEN** a germinal products notification with no quantity and no number of packages saved
- **WHEN** the trader opens the overview
- **THEN** "Your commodities" shows the card "Units/pieces" with its caption then the card "Packages/boxes" with its caption
- **AND** both read "0"

#### Scenario: The cards total the saved quantities and numbers of packages
**ID**: SCN-GERMINAL-OVERVIEW-007-B
- **GIVEN** two germinal commodity lines with quantities 12 and 8 and numbers of packages 3 and 1
- **WHEN** the trader opens the overview
- **THEN** the "Units/pieces" card reads "20" and the "Packages/boxes" card reads "4"

#### Scenario: A quantity of 0 or one that is not a number adds nothing
**ID**: SCN-GERMINAL-OVERVIEW-007-C
- **GIVEN** germinal commodity lines whose only quantities are 0 and a value that is not a number
- **WHEN** the trader opens the overview
- **THEN** the "Units/pieces" card reads "0"

### Requirement: The overview's blocks are regions named by their headings
**ID**: REQ-GERMINAL-OVERVIEW-008
The system MUST make the "Your commodities" block, the task list and each numbered task section regions named by their own headings.

#### Scenario: The blocks are named regions
**ID**: SCN-GERMINAL-OVERVIEW-008-A
- **GIVEN** the trader is on the overview of a germinal products notification
- **WHEN** the page's regions are read
- **THEN** regions named "Your commodities", "Notification task list" and each of "1. About the consignment", "2. Description of the goods", "3. Transport and arrival", "4. Documents" and "5. Addresses" are present

### Requirement: The overview lists its tasks in five numbered sections, without an Additional details task
**ID**: REQ-GERMINAL-OVERVIEW-009
The system MUST list its tasks in five numbered sections, in this order: "1. About the consignment" holding "Where is this consignment coming from?", "What are you importing?" and "Main import reason"; "2. Description of the goods" holding "Commodity details", then "Identification details" while it is listed; "3. Transport and arrival" holding "Arrival details", then "Transit countries" while it is listed, then "Transport details"; "4. Documents" holding "Upload documents"; and "5. Addresses" holding "Consignment addresses". The system MUST NOT list an "Additional details" task.

#### Scenario: The overview lists the five sections and their tasks
**ID**: SCN-GERMINAL-OVERVIEW-009-A
- **GIVEN** a germinal products notification with a commodity chosen
- **WHEN** the trader opens the overview
- **THEN** the sections read "1. About the consignment", "2. Description of the goods", "3. Transport and arrival", "4. Documents" and "5. Addresses"
- **AND** the tasks run "Where is this consignment coming from?", "What are you importing?", "Main import reason", "Commodity details", "Identification details", "Arrival details", "Transport details", "Upload documents" and "Consignment addresses"

#### Scenario: The overview lists no Additional details task
**ID**: SCN-GERMINAL-OVERVIEW-009-B
- **GIVEN** a new germinal products notification
- **WHEN** the trader opens the overview
- **THEN** the tasks run "Where is this consignment coming from?", "What are you importing?", "Main import reason", "Commodity details", "Arrival details", "Transport details", "Upload documents" and "Consignment addresses"
- **AND** no task "Additional details" is listed

### Requirement: The overview lists a Transit countries task only while the saved means of transport is Rail or Road
**ID**: REQ-GERMINAL-OVERVIEW-010
The system MUST list the task "Transit countries" between "Arrival details" and "Transport details" in the section "3. Transport and arrival" while the saved means of transport is Rail or Road, tagged "To do" with no country added and "Complete" once one is, and MUST list it for no other means of transport.

#### Scenario: The Transit countries task is listed for Rail or Road and tagged by the countries added
**ID**: SCN-GERMINAL-OVERVIEW-010-A
- **GIVEN** a germinal products notification whose saved means of transport is Road
- **WHEN** the trader opens the overview
- **THEN** "3. Transport and arrival" lists "Arrival details", then "Transit countries", then "Transport details"
- **AND** the Transit countries task is tagged "To do" until a country is added and "Complete" after

#### Scenario: The Transit countries task is left off for Air
**ID**: SCN-GERMINAL-OVERVIEW-010-B
- **GIVEN** a germinal products notification whose saved means of transport is Air
- **WHEN** the trader opens the overview
- **THEN** "3. Transport and arrival" lists "Arrival details" and "Transport details" alone
