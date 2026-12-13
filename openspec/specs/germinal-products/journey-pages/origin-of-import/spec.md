# Germinal Products Origin of the Import Page Specification

## Purpose

**Maturity**: detailing

**Page**: origin

The germinal products journey's first page, asking where the consignment is coming from. The page is titled "Origin of the import" and sits under the section caption "About the consignment".

## Requirements

### Requirement: The page asks four origin questions, offers the origin countries and territories, and refuses incomplete or over-long answers
**ID**: REQ-GERMINAL-ORIGIN-001
The system MUST ask four questions under the section caption "About the consignment": "Country of origin"; "Does the consignment have a region of origin code?" with the hint "Check the health certificate for a region of origin code. You can add the code later if you do not have the certificate now." and the options "Yes" and "No"; "Enter the region of origin code" with the hint "Enter up to 5 characters.", shown when "Yes" is chosen; and "Your internal reference for this consignment (optional)" with the hint "Enter any internal reference you want to use to identify this consignment, or leave blank.". The page MUST end with "Save and continue" alone.

The country field MUST offer "Select a country" followed by the origin countries and territories the service accepts, each territory named with its country. It MUST be searchable, inviting a search with "Search for a country" and saying "No countries found" when a search matches nothing. The system MUST save the chosen country's code, and MUST save the region code as that country's code joined by a hyphen to the code typed.

The system MUST refuse Save and continue, save nothing and show the error in the error summary for each of these: no country ("Select a country of origin"), a country outside the list ("Select a country from the list"), a region code required but empty ("Enter the region of origin code"), a region code longer than five characters ("Region of origin code must be 5 characters or less"), and an internal reference longer than 58 characters ("Internal reference must be 58 characters or less"). When a saved country is no longer offered, the page MUST show "The saved country is no longer available. Select a country from the list." when it is opened again.

#### Scenario: The page asks the four questions with their hints and options
**ID**: SCN-GERMINAL-ORIGIN-001-A
- **GIVEN** the user has started a germinal products notification and reached its origin of the import page
- **WHEN** the page loads
- **THEN** it asks "Country of origin", "Does the consignment have a region of origin code?" with the options "Yes" and "No", and "Your internal reference for this consignment (optional)"
- **AND** the region question carries the hint "Check the health certificate for a region of origin code. You can add the code later if you do not have the certificate now."
- **AND** the internal reference question carries the hint "Enter any internal reference you want to use to identify this consignment, or leave blank."
- **AND** choosing "Yes" shows "Enter the region of origin code" with the hint "Enter up to 5 characters."

#### Scenario: The page refuses each mistake with its own error message
**ID**: SCN-GERMINAL-ORIGIN-001-B
- **GIVEN** the user is on the germinal products origin of the import page
- **WHEN** they save and continue with no country, with a region code required but empty, with a region code longer than five characters, or with an internal reference longer than 58 characters
- **THEN** the error summary shows "Select a country of origin", "Enter the region of origin code", "Region of origin code must be 5 characters or less" or "Internal reference must be 58 characters or less" for the mistake made
- **AND** nothing is saved

#### Scenario: The page shows the About the consignment section caption
**ID**: SCN-GERMINAL-ORIGIN-001-C
- **GIVEN** the user is on the germinal products origin of the import page
- **WHEN** the page loads
- **THEN** its section caption reads "About the consignment"

#### Scenario: The country list holds select text and the origin countries and territories
**ID**: SCN-GERMINAL-ORIGIN-001-D
- **GIVEN** the user is on the germinal products origin of the import page
- **WHEN** the country list is read in full
- **THEN** its first entry is "Select a country"
- **AND** the origin countries and territories the service accepts follow it, each territory named with its country

#### Scenario: The country search invites a search and says when nothing matches
**ID**: SCN-GERMINAL-ORIGIN-001-E
- **GIVEN** the user has JavaScript and is on the germinal products origin of the import page
- **WHEN** they type a name that matches no country into the country field
- **THEN** "No countries found" is shown
- **AND** the field, when empty, reads "Search for a country"

#### Scenario: The country's code is saved, and the region code is saved joined to it
**ID**: SCN-GERMINAL-ORIGIN-001-F
- **GIVEN** the user is on the germinal products origin of the import page
- **WHEN** they choose France, answer "Yes", type "75" as the region code and save and continue
- **THEN** the notification keeps France's code as the country of origin
- **AND** the region code saved is "FR-75"

#### Scenario: A country outside the list is refused
**ID**: SCN-GERMINAL-ORIGIN-001-G
- **GIVEN** the user is on the germinal products origin of the import page
- **WHEN** they save and continue with a country that is not in the list
- **THEN** the error summary shows "Select a country from the list"
- **AND** nothing is saved

#### Scenario: A saved country no longer offered is shown as an error on reopening
**ID**: SCN-GERMINAL-ORIGIN-001-H
- **GIVEN** a germinal products notification has a saved country the list no longer offers
- **WHEN** the user opens its origin of the import page
- **THEN** the page shows "The saved country is no longer available. Select a country from the list."

#### Scenario: The page ends with Save and continue alone
**ID**: SCN-GERMINAL-ORIGIN-001-I
- **GIVEN** the user is on the germinal products origin of the import page
- **WHEN** the page loads
- **THEN** "Save and continue" is shown
- **AND** no "Save and return to overview" or "Cancel and return to overview" is offered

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
