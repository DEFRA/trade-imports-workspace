# Germinal Products Origin of the Import Page Specification

## Purpose

**Maturity**: detailing

**Page**: origin

The germinal products journey's first page, asking where the consignment is coming from. The page is titled "Origin of the import" and sits under the section caption "About the consignment".

## Requirements

### Requirement: The page asks the four origin questions the live animals origin page asks
**ID**: REQ-GERMINAL-ORIGIN-001
The system MUST ask for the country of origin, whether a region of origin code is required, the region of origin code and an optional internal reference, with the same hints, options and error messages as the live animals origin page, and MUST offer the same list of origin countries and territories, because the data specification gives one list of values for both journeys.

#### Scenario: The page asks the same questions with the same hints and options as the live animals page
**ID**: SCN-GERMINAL-ORIGIN-001-A
- **GIVEN** the user has started a germinal products notification and reached its origin of the import page
- **WHEN** the page loads
- **THEN** it asks the same questions, with the same hints and the same country list, as the live animals origin of the import page

#### Scenario: The page refuses the same mistakes with the same error messages
**ID**: SCN-GERMINAL-ORIGIN-001-B
- **GIVEN** the user is on the germinal products origin of the import page
- **WHEN** they save and continue with no country, with a region code required but empty, with a region code longer than five characters, or with an internal reference longer than 58 characters
- **THEN** each refusal shows the error summary message the live animals page shows for the same mistake

#### Scenario: The page shows the live animals section caption
**ID**: SCN-GERMINAL-ORIGIN-001-C
- **GIVEN** the user is on the germinal products origin of the import page
- **WHEN** the page loads
- **THEN** its section caption reads "About the consignment", as on the live animals page

### Requirement: The page saves its answers against the notification and shows them again
**ID**: REQ-GERMINAL-ORIGIN-002
The system MUST save the four answers against the germinal products notification, and MUST show them as saved when the user returns to the page, and MUST show the task on the overview as complete once the country and the region code requirement are answered.

#### Scenario: Saved answers are shown again and the overview task is complete
**ID**: SCN-GERMINAL-ORIGIN-002-A
- **GIVEN** the user has answered all four questions and saved the page
- **WHEN** they return to the origin of the import page
- **THEN** each answer is shown as saved
- **AND** the overview marks the origin task complete

### Requirement: The back link follows where the origin page was opened from
**ID**: REQ-GERMINAL-ORIGIN-003
The system MUST open the germinal products notifications list from the Back link when the notification was started from that list, MUST open the Import Notification Service's "What are you importing?" question for this notification with germinal products as the current type when it was started from the start address, and MUST open the overview when the page was opened from the overview. Following the Back link MUST leave the saved answers as they were.

#### Scenario: Back opens the germinal products list when started from the list
**ID**: SCN-GERMINAL-ORIGIN-003-A
- **GIVEN** the user has started a notification from the germinal products list's own start button
- **WHEN** they follow the Back link on the origin page
- **THEN** the germinal products list is shown

#### Scenario: Back opens the Import Notification Service question when started from the start address
**ID**: SCN-GERMINAL-ORIGIN-003-B
- **GIVEN** the user has started a germinal products notification at the address the Import Notification Service hands the choice to
- **WHEN** they follow the Back link on the origin page
- **THEN** the Import Notification Service's "What are you importing?" question is shown for this notification, with germinal products as the current type

#### Scenario: Back opens the overview when the page was opened from the overview, leaving the saved answers as they were
**ID**: SCN-GERMINAL-ORIGIN-003-C
- **GIVEN** the user has saved an answer and opened the overview
- **WHEN** they open the origin page from the overview, follow the Back link and open the origin page again
- **THEN** the overview is shown after the Back link
- **AND** the saved answers are as they were

### Requirement: Every string the page shows is shown in Welsh
**ID**: REQ-GERMINAL-ORIGIN-004
The system MUST show every string the germinal products origin page shows in English also in Welsh, with no English string lacking its Welsh and no Welsh string without an English one.

#### Scenario: The Welsh copy matches the English copy string for string
**ID**: SCN-GERMINAL-ORIGIN-004-A
- **GIVEN** the germinal products origin page in English and in Welsh
- **WHEN** the strings of both are compared
- **THEN** every English string has a Welsh string and every Welsh string has an English string
