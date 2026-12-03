# Germinal Products Journey Flow Specification

## Purpose

Which pages the germinal products journey offers and how its pages are reached.

## Requirements

### Requirement: The journey offers origin first and omits the live animals pages the data specification keeps to that journey
**ID**: REQ-GERMINAL-FLOW-001
The system MUST reach a germinal products notification's pages at the notification's own address under the germinal products set, under the slugs the live animals journey uses, MUST offer the origin of the import page first, and MUST NOT offer the county parish holding number or the permanent address page, showing "Page not found" for either.

#### Scenario: Origin is offered first
**ID**: SCN-GERMINAL-FLOW-001-A
- **GIVEN** the trader has started a germinal products notification
- **WHEN** the first page is shown
- **THEN** it is the origin of the import page, at the notification's address under the germinal products set

#### Scenario: The county parish holding number and permanent address pages are not offered
**ID**: SCN-GERMINAL-FLOW-001-B
- **GIVEN** a germinal products notification
- **WHEN** the trader opens the county parish holding number page or the permanent address page
- **THEN** "Page not found" is shown

### Requirement: The commodity, import reason, Commodity details and Identification details pages follow the origin page and the consignment addresses page follows them
**ID**: REQ-GERMINAL-FLOW-002
The system MUST offer "What are you importing?" after the origin of the import page, the main import reason page after it, the Commodity details page after that, the Identification details page after that and the consignment addresses page after that, and MUST reach the party pickers and address-return page of the consignment addresses page at the notification's own address under the germinal products set.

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

#### Scenario: Saving the Identification details page opens the consignment addresses page
**ID**: SCN-GERMINAL-FLOW-002-F
- **GIVEN** the trader is on the Identification details page of a germinal products notification
- **WHEN** they save and continue
- **THEN** the consignment addresses page of that notification is shown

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
