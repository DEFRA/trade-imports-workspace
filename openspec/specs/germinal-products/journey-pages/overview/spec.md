# Germinal Products Overview Page Specification

## Purpose

**Maturity**: detailing

**Page**: hub

The germinal products notification's overview, listing the tasks the notification has so far. The page is titled "Overview".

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
The system MUST list the task "Commodity details" under the section "2. Description of the goods", tagged "To do" until every chosen species has a quantity and "Complete" after, and linking to the Commodity details page.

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

#### Scenario: The Commodity details task links to the Commodity details page
**ID**: SCN-GERMINAL-OVERVIEW-004-D
- **GIVEN** a germinal products notification with a commodity and a main import reason saved
- **WHEN** the trader opens the overview
- **THEN** the task "Commodity details" links to the Commodity details page

### Requirement: The overview lists the Identification details task after Commodity details once the notification holds a commodity
**ID**: REQ-GERMINAL-OVERVIEW-005
The system MUST list the task "Identification details" under the section "2. Description of the goods" after "Commodity details" once the notification holds a commodity whose Commodity details are saved, MUST leave it off while the notification holds none, and MUST link it to the Identification details page.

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
