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

### Requirement: The consignment addresses page is offered after the origin page
**ID**: REQ-GERMINAL-FLOW-002
The system MUST offer the consignment addresses page after the origin of the import page, and MUST reach its party pickers and address-return page at the notification's own address under the germinal products set.

#### Scenario: Saving the origin page opens the consignment addresses page
**ID**: SCN-GERMINAL-FLOW-002-A
- **GIVEN** the trader is on the origin of the import page of a germinal products notification with valid answers
- **WHEN** they save and continue
- **THEN** the consignment addresses page of that notification is shown

#### Scenario: The party pickers are reached under the germinal notification
**ID**: SCN-GERMINAL-FLOW-002-B
- **GIVEN** the consignment addresses page of a germinal products notification
- **WHEN** the trader follows "Add a consignor"
- **THEN** the consignor picker is shown at the notification's address under the germinal products set
