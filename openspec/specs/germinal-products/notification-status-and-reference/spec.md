# Germinal Products Notification Status and Reference Specification

## Purpose

The status and reference a germinal products notification carries from its first page, and the status strip that shows them.

## Requirements

### Requirement: A germinal products draft has a GBN-AG reference and the strip names its category
**ID**: REQ-GERMINAL-STATUS-REF-001
The system MUST give a notification started in the germinal products set the status Draft and a reference of the form GBN-AG, two digits for the year and six characters, and MUST show on every page of the notification a status strip reading "Draft", then "Germinal products - " followed by the reference.

#### Scenario: Starting from the set creates a draft with a GBN-AG reference
**ID**: SCN-GERMINAL-STATUS-REF-001-A
- **GIVEN** a signed-in trader
- **WHEN** they start a notification from the germinal products set's list
- **THEN** a draft is created with a reference of the form GBN-AG-<two-digit year>-<six characters>
- **AND** the page headed "Origin of the import" is shown

#### Scenario: The strip names the category beside the reference
**ID**: SCN-GERMINAL-STATUS-REF-001-B
- **GIVEN** the trader is on a page of a germinal products notification
- **WHEN** they read the status strip
- **THEN** it reads "Draft", then "Germinal products - " followed by the notification's reference

### Requirement: While a germinal products notification is being amended the strip offers Cancel amend
**ID**: REQ-GERMINAL-STATUS-REF-002
The system MUST show a status strip reading "Amend" while a germinal products notification is being amended, and MUST offer in it a "Cancel amend" control styled as a link that opens the notification's cancel-amendment page.

#### Scenario: The strip reads Amend and offers Cancel amend
**ID**: SCN-GERMINAL-STATUS-REF-002-A
- **GIVEN** a submitted germinal products notification that the trader is amending
- **WHEN** they open its overview
- **THEN** the status strip reads "Amend"
- **AND** it offers a "Cancel amend" link that opens the germinal products cancel-amendment page
