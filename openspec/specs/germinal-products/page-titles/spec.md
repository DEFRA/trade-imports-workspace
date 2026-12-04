# Germinal Products Page Titles Specification

## Purpose

What the browser tab and the screen reader announce for a germinal products page, and how that changes when the page is showing errors.

## Requirements

### Requirement: Every germinal products page title names the page, the service and GOV.UK
**ID**: REQ-GERMINAL-PAGE-TITLE-001
The system MUST title every germinal products page with the page's own name, or with the notification's reference on a submitted notification's view, then the service name, then GOV.UK, joined by hyphens, and MUST open the title with "Error: " when the page shows validation errors.

#### Scenario: A page's title reads page name, service name, GOV.UK
**ID**: SCN-GERMINAL-PAGE-TITLE-001-A
- **GIVEN** the trader is on the germinal products origin of the import page
- **WHEN** the page's title is read
- **THEN** it reads "Origin of the import - Import notification service - GOV.UK"

#### Scenario: The error prefix opens the title while errors are shown
**ID**: SCN-GERMINAL-PAGE-TITLE-001-B
- **GIVEN** the trader has saved the origin page with nothing answered
- **WHEN** the page's title is read
- **THEN** it reads "Error: Origin of the import - Import notification service - GOV.UK"

#### Scenario: The commodity, import reason, Commodity details and Identification details pages are titled with their own names
**ID**: SCN-GERMINAL-PAGE-TITLE-001-C
- **GIVEN** the trader is on the germinal products "What are you importing?" page, on its main import reason page, on its Commodity details page or on its Identification details page
- **WHEN** the page's title is read
- **THEN** it reads "What are you importing? - Import notification service - GOV.UK" on the first and "Main import reason - Import notification service - GOV.UK" on the second and "Commodity details - Import notification service - GOV.UK" on the third and "Identification details - Import notification service - GOV.UK" on the fourth

#### Scenario: The overview, review, declaration and confirmation pages are titled with their own names
**ID**: SCN-GERMINAL-PAGE-TITLE-001-D
- **GIVEN** the trader is on the germinal products overview, the review of a draft or of an amendment, the declaration or the confirmation page
- **WHEN** the page's title is read
- **THEN** it reads "Overview - Import notification service - GOV.UK" on the first and "Review your notification - Import notification service - GOV.UK" on the second and "Declaration - Import notification service - GOV.UK" on the third and "Import notification submitted - Import notification service - GOV.UK" on the fourth

#### Scenario: The transit countries page is titled Transit countries
**ID**: SCN-GERMINAL-PAGE-TITLE-001-E
- **GIVEN** the trader is on the germinal products transit countries page
- **WHEN** the page's title is read
- **THEN** it reads "Transit countries - Import notification service - GOV.UK"

#### Scenario: A submitted notification's view is titled with its reference
**ID**: SCN-GERMINAL-PAGE-TITLE-001-F
- **GIVEN** the trader is on the view of a submitted germinal products notification
- **WHEN** the page's title is read
- **THEN** it reads the notification's reference, then " - Import notification service - GOV.UK"

#### Scenario: The amend, cancel-amendment and delete pages are titled with their own names
**ID**: SCN-GERMINAL-PAGE-TITLE-001-G
- **GIVEN** the trader is on the germinal products amend, cancel-amendment or delete page
- **WHEN** the page's title is read
- **THEN** it reads "Amend this notification? - Import notification service - GOV.UK" on the first and "Are you sure you want to cancel this amendment? - Import notification service - GOV.UK" on the second and "Delete this notification? - Import notification service - GOV.UK" on the third
