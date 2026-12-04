# Germinal Products Journey Flow Specification

## Purpose

Which pages the germinal products journey offers and how its pages are reached.

## Requirements

### Requirement: The journey offers origin first, reaches each page at its own address under the germinal products set, and has no additional details, county parish holding number or permanent address page
**ID**: REQ-GERMINAL-FLOW-001
The system MUST reach each page of a germinal products notification at `/germinal-products/notifications/<reference>/` followed by the page's own address: `origin` for the origin of the import page, `commodities` for "What are you importing?", `import-reason` for the main import reason page, `consignment-details` for the Commodity details page, `identification` under `commodities` for the Identification details page, `port-of-entry` for the arrival details page, `transit-countries` for the transit countries page, `transporters` for the transporter list, `accompanying-documents` for the Upload documents page, `addresses` for the consignment addresses page, `notification-view` for the review page, `declaration` for the declaration page and `confirmation` for the confirmation page. The system MUST offer the origin of the import page first. The system MUST show "Page not found" at `additional-details`, `cph-number` and `permanent-address` under the notification's address, because a germinal products notification has no additional details, county parish holding number or permanent address page.

#### Scenario: Origin is offered first
**ID**: SCN-GERMINAL-FLOW-001-A
- **GIVEN** the trader has started a germinal products notification
- **WHEN** the first page is shown
- **THEN** it is the origin of the import page, at the notification's address under the germinal products set

#### Scenario: The additional details, county parish holding number and permanent address pages are not offered
**ID**: SCN-GERMINAL-FLOW-001-B
- **GIVEN** a germinal products notification
- **WHEN** the trader opens the additional details page, the county parish holding number page or the permanent address page
- **THEN** "Page not found" is shown

#### Scenario: Each page is reached at its own address under the notification
**ID**: SCN-GERMINAL-FLOW-001-C
- **GIVEN** a germinal products notification
- **WHEN** the trader opens `/germinal-products/notifications/<reference>/` followed by a page's own address, such as `origin` or `accompanying-documents`
- **THEN** that page of the notification is shown

### Requirement: The commodity, import reason, Commodity details and Identification details pages follow the origin page and the arrival details page follows them
**ID**: REQ-GERMINAL-FLOW-002
The system MUST offer "What are you importing?" after the origin of the import page, the main import reason page after it, the Commodity details page after that, the Identification details page after that and the arrival details page after that, and MUST reach the party pickers and address-return page of the consignment addresses page at the notification's own address under the germinal products set.

#### Scenario: Saving the origin page opens What are you importing?
**ID**: SCN-GERMINAL-FLOW-002-A
- **GIVEN** the trader is on the origin of the import page of a germinal products notification with valid answers
- **WHEN** they save and continue
- **THEN** the "What are you importing?" page of that notification is shown

#### Scenario: The party pickers are reached under the germinal notification
**ID**: SCN-GERMINAL-FLOW-002-B
- **GIVEN** the consignment addresses page of a germinal products notification
- **WHEN** the trader follows "Add a consignor"
- **THEN** the consignor picker is shown at the notification's address under the germinal products set

#### Scenario: Saving a commodity opens the main import reason page
**ID**: SCN-GERMINAL-FLOW-002-C
- **GIVEN** the trader has chosen a commodity on the "What are you importing?" page of a germinal products notification
- **WHEN** they save and continue
- **THEN** the main import reason page of that notification is shown

#### Scenario: Saving the main import reason opens the Commodity details page
**ID**: SCN-GERMINAL-FLOW-002-D
- **GIVEN** the trader has chosen a valid main import reason on a germinal products notification whose earlier pages are answered
- **WHEN** they save and continue
- **THEN** the Commodity details page of that notification is shown

#### Scenario: Saving the Commodity details page opens the Identification details page
**ID**: SCN-GERMINAL-FLOW-002-E
- **GIVEN** the trader has given a valid quantity for every chosen species on the Commodity details page of a germinal products notification
- **WHEN** they save and continue
- **THEN** the Identification details page of that notification is shown

#### Scenario: Saving the Identification details page opens the arrival details page
**ID**: SCN-GERMINAL-FLOW-002-F
- **GIVEN** the trader is on the Identification details page of a germinal products notification
- **WHEN** they save and continue
- **THEN** the arrival details page of that notification is shown

### Requirement: The review, declaration and confirmation pages follow the answer pages once the notification is ready
**ID**: REQ-GERMINAL-FLOW-003
The system MUST offer the review page, then the declaration page, then the confirmation page after the consignment addresses page, and MUST open them only once the notification is ready to review.

#### Scenario: Continuing from a complete review opens the declaration
**ID**: SCN-GERMINAL-FLOW-003-A
- **GIVEN** the trader is on the review of a complete germinal products notification
- **WHEN** they continue
- **THEN** the declaration page of that notification is shown

#### Scenario: Confirming the declaration opens the confirmation page
**ID**: SCN-GERMINAL-FLOW-003-B
- **GIVEN** the trader is on the declaration page of a complete germinal products notification
- **WHEN** they confirm the declaration and continue
- **THEN** the confirmation page of that notification is shown

### Requirement: Transit countries are offered only for a rail or road journey, and the transporter list and Upload documents pages follow
**ID**: REQ-GERMINAL-FLOW-004
The system MUST offer the transit countries page after the arrival details page only when the saved means of transport is Rail or Road, MUST offer the transporter list after the arrival details page for any other means of transport and after the transit countries page, MUST offer the Upload documents page after the transporter list and the consignment addresses page after the Upload documents page, and MUST show the overview when the transit countries page is opened while the saved means of transport is Air or Sea or none is chosen.

#### Scenario: Saving arrival details by Rail or Road opens the transit countries page
**ID**: SCN-GERMINAL-FLOW-004-A
- **GIVEN** the trader is on the arrival details page of a germinal products notification
- **WHEN** they save and continue with the means of transport Rail or Road
- **THEN** the transit countries page of that notification is shown

#### Scenario: Saving arrival details by Air or Sea opens the transporter list
**ID**: SCN-GERMINAL-FLOW-004-B
- **GIVEN** the trader is on the arrival details page of a germinal products notification
- **WHEN** they save and continue with the means of transport Air or Sea
- **THEN** the transporter list of that notification is shown

#### Scenario: Saving the transit countries page opens the transporter list with or without countries added
**ID**: SCN-GERMINAL-FLOW-004-C
- **GIVEN** the trader is on the transit countries page of a germinal products notification
- **WHEN** they save and continue with countries added, and again with none added
- **THEN** the transporter list is shown each time

#### Scenario: Opening the transit countries page for Air shows the overview
**ID**: SCN-GERMINAL-FLOW-004-D
- **GIVEN** a germinal products notification whose saved means of transport is Air
- **WHEN** the trader opens its transit countries page
- **THEN** the overview of that notification is shown

#### Scenario: Saving the transporter list opens the Upload documents page
**ID**: SCN-GERMINAL-FLOW-004-E
- **GIVEN** the trader has chosen a transporter on the transporter list of a germinal products notification
- **WHEN** they save and continue
- **THEN** the Upload documents page of that notification is shown

#### Scenario: Saving the Upload documents page opens the consignment addresses page
**ID**: SCN-GERMINAL-FLOW-004-F
- **GIVEN** the trader is on the Upload documents page of a germinal products notification
- **WHEN** they save and continue
- **THEN** the consignment addresses page of that notification is shown

#### Scenario: Saving the transit countries page when it does not apply shows the overview
**ID**: SCN-GERMINAL-FLOW-004-G
- **GIVEN** a germinal products notification whose saved means of transport is Air or Sea, or none is chosen
- **WHEN** the trader posts its transit countries page
- **THEN** the overview of that notification is shown and nothing is saved
