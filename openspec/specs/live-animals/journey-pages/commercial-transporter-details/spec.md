# Commercial Transporter Details Page Specification

## Purpose

**Maturity**: agreed

Asks for the name, address and authorisation number of a commercial transporter that is not on the transporter list, keyed in by hand. A commercial transporter added this way can only be based in Northern Ireland, so the country is shown rather than asked. Reached only via "Add a transporter" from the transporter list, after choosing "Commercial" on the type question — not as a mandatory branch of the transport section itself. The page is titled "Add a commercial transporter".

## Requirements

### Requirement: The page asks for the transporter's name, authorisation number and address, showing the country fixed to Northern Ireland
**ID**: REQ-COMMERCIAL-TRANS-001
The system MUST ask the user for the commercial transporter's transporter authorisation number, then its name or organisation name, then a full address — address line 1, an optional address line 2, town or city, an optional county, a "Postcode or Zip code" field — then an email address followed by a telephone number, and MUST show the country as Northern Ireland rather than asking for it.

#### Scenario: The page presents its questions with the country fixed
**ID**: SCN-COMMERCIAL-TRANS-001-A
**Signed off**: 2026-11-11
- **GIVEN** the user has chosen "Commercial" on the transporter type question reached from "Add a transporter"
- **WHEN** the page loads
- **THEN** it asks for a transporter authorisation number, a name or organisation name, address line 1, address line 2, a town or city, a county, a "Postcode or Zip code" field, an email address and a telephone number
- **AND** the country field shows Northern Ireland, not a question to answer

### Requirement: A complete set of commercial transporter details is saved as one record and reloads into the form
**ID**: REQ-COMMERCIAL-TRANS-002
The system MUST save the transporter's details together as a single record once every mandatory field is given, MUST return the user to the transporter list with the saved transporter chosen, and MUST show the saved values again in the form when they return to it through the add route.

#### Scenario: Completing the details saves them and returns to the transporter list, chosen
**ID**: SCN-COMMERCIAL-TRANS-002-A
**Signed off**: 2026-11-11
- **GIVEN** the user is on the commercial transporter details page with every mandatory field entered
- **WHEN** they save and continue
- **THEN** they return to the transporter list, with the saved transporter already chosen

#### Scenario: Returning to the page shows the saved details in the form
**ID**: SCN-COMMERCIAL-TRANS-002-B
**Signed off**: 2026-11-11
- **GIVEN** the user has saved a complete set of commercial transporter details
- **WHEN** they return to the page through the add route
- **THEN** the name and authorisation number they saved are shown in the form

#### Scenario: A failed add leaves the notification's transporter as it was
**ID**: SCN-COMMERCIAL-TRANS-002-C
- **GIVEN** the notification already holds a commercial transporter
- **WHEN** the user saves a new one and the save to the address book or to the notification fails
- **THEN** the notification still holds the transporter it held
- **AND** the form is shown again with what was entered

### Requirement: The page repeats the transporter list's authorisation guidance
**ID**: REQ-COMMERCIAL-TRANS-003
The system MUST show the same transporter-authorisation guidance on this page as `live-animals/journey-pages/transporter` states on the list (when it applies, that DAERA/APHA authorisation is required, that DAERA documents are valid and EU documents are not, and a link to further guidance), in a notification banner titled "Important" whose content opens with the heading "Help with transporter authorisation", so a trader who reached this form without reading the list still sees it.

#### Scenario: The page carries the same authorisation guidance as the list, in a banner titled "Important"
**ID**: SCN-COMMERCIAL-TRANS-003-A
**Signed off**: 2026-11-11
- **GIVEN** the user has reached the commercial transporter details page
- **WHEN** the page loads
- **THEN** it shows a notification banner titled "Important" whose content opens with the heading "Help with transporter authorisation"
- **AND** the banner goes on to state the same transporter-authorisation guidance the transporter list carries, including the link to further guidance

### Requirement: A blank mandatory field or an over-length one is rejected, preserving every other field entered
**ID**: REQ-COMMERCIAL-TRANS-004
The system MUST reject a save that leaves a mandatory field blank or gives a field longer than its maximum length, in each case linking the resulting error to and focusing the field at fault while preserving every other field already entered. An over-length value MUST be preserved so it can be edited down.

#### Scenario: A blank mandatory field blocks the save without losing the rest of the details
**ID**: SCN-COMMERCIAL-TRANS-004-A
**Signed off**: 2026-11-11
- **GIVEN** the user has left one mandatory field blank
- **WHEN** they try to save
- **THEN** the save is blocked, an error links to and focuses that field, and every other field still shows what was entered

#### Scenario: An over-length field blocks the save with its value preserved
**ID**: SCN-COMMERCIAL-TRANS-004-B
**Signed off**: 2026-11-11
- **GIVEN** the user has entered a value longer than a field's maximum length
- **WHEN** they try to save
- **THEN** the save is blocked, an error links to and focuses that field, and the over-length value is still shown

#### Scenario: An over-length Postcode or Zip code is refused with the message that names the field as the form labels it
**ID**: SCN-COMMERCIAL-TRANS-004-C
**Signed off**: 2026-11-11
- **GIVEN** the user has entered a Postcode or Zip code longer than 12 characters
- **WHEN** they try to save
- **THEN** the save is blocked and the error reads "Postcode or Zip code must be 12 characters or less"

### Requirement: The commercial transporter form's mandatory fields are required outright, not only once another has been filled in
**ID**: REQ-COMMERCIAL-TRANS-005
The system MUST require the commercial transporter's mandatory fields — authorisation number, name or organisation name, address line 1, town or city, Postcode or Zip code, email address and phone number — from the moment the page opens, not only once the user has started filling the form in, and MUST refuse a save that leaves any blank — a wholly blank form included — keeping the user on the page with the error summary naming every missing field in the page's own field order.

#### Scenario: Saving a wholly blank form is refused, naming every required field in order
**ID**: SCN-COMMERCIAL-TRANS-005-A
**Signed off**: 2026-11-11
- **GIVEN** the user is on the commercial transporter details page with every field blank
- **WHEN** they save and continue
- **THEN** the save is refused, the trader stays on the form, and the error summary lists, in order: "Enter a transporter authorisation number", "Enter a name or organisation name", "Enter address line 1", "Enter a town or city", "Enter a postcode or Zip code", "Enter an email address", "Enter a phone number"

### Requirement: A saved commercial transporter returns the user to the transporter list already chosen, and survives the list's own save
**ID**: REQ-COMMERCIAL-TRANS-006
The system MUST land the user who saves a commercial transporter on the transporter list with it already chosen for the notification, and MUST leave its saved details unchanged when the list is saved again.

#### Scenario: The save puts the trader straight on the list with the new transporter checked, surviving the list's own save
**ID**: SCN-COMMERCIAL-TRANS-006-A
**Signed off**: 2026-11-11
- **GIVEN** the user has just saved a complete set of commercial transporter details
- **WHEN** the save lands
- **THEN** the transporter list is shown with that transporter's row checked, with no need to open the list separately to find it so
- **WHEN** they save the list without changing the choice
- **THEN** they return to Overview, and the commercial transporter form still shows the saved authorisation number

### Requirement: The page ends with exactly a primary save and a secondary cancel, which abandons the add and leaves an unchanged type's chosen transporter alone
**ID**: REQ-COMMERCIAL-TRANS-007
The system MUST end the page with exactly two controls: a primary "Save and continue" and a secondary "Cancel and return to dashboard". The secondary MUST discard whatever the form holds and take the user to the dashboard, wherever the notifications list lives.

#### Scenario: The page offers exactly the primary and the cancel control
**ID**: SCN-COMMERCIAL-TRANS-007-A
**Signed off**: 2026-11-11
- **GIVEN** the user is on the commercial transporter details page
- **WHEN** the page loads
- **THEN** it ends with exactly "Save and continue" and a secondary "Cancel and return to dashboard", and offers no link back to the overview

#### Scenario: Cancelling with the stored type unchanged leaves the chosen transporter alone and shows no error
**ID**: SCN-COMMERCIAL-TRANS-007-B
**Signed off**: 2026-11-11
- **GIVEN** the user already has a commercial transporter chosen, and reaches the commercial transporter details page with some or all fields filled in
- **WHEN** they choose "Cancel and return to dashboard"
- **THEN** no error is shown, no transporter is added, and they are taken to the dashboard
- **AND** the transporter they had chosen before the add began is still chosen on the transporter list

### Requirement: Values a refused save left behind are shown again until the form is saved or cancelled
**ID**: REQ-COMMERCIAL-TRANS-008
The system MUST remember the values a refused save entered, and MUST show them again in the form the next time the user opens it, until that form is saved or cancelled.

#### Scenario: Leaving a refused form and returning to it shows what was entered
**ID**: SCN-COMMERCIAL-TRANS-008-A
**Signed off**: 2026-11-11
- **GIVEN** the user's save of the commercial transporter details was refused for a missing or invalid field
- **WHEN** they leave the page and later open it again
- **THEN** the values they had entered are shown in the fields, not the previously saved answer

### Requirement: The back link returns to the transporter type question
**ID**: REQ-COMMERCIAL-TRANS-009
The system MUST return the user to the transporter type question when they follow the back link from the commercial transporter details page.

#### Scenario: The back link opens the transporter type question
**ID**: SCN-COMMERCIAL-TRANS-009-A
**Signed off**: 2026-11-11
- **GIVEN** the user is on the commercial transporter details page
- **WHEN** they follow the back link
- **THEN** the transporter type question is shown

### Requirement: The phone number holds only digits, spaces and the symbols + ( ) -
**ID**: REQ-COMMERCIAL-TRANS-010
The system MUST refuse a save whose phone number holds any character other than the digits 0 to 9, the space, '+', '(', ')' and '-', with the error "Enter a phone number, like 01632 960 001, 07700 900 982 or +44 808 157 0192" linked to and focusing the phone number field, preserving the entered value and the other fields, and saving nothing. It MUST save a phone number of up to 20 of those characters. A phone number over 20 characters MUST be refused with the length error alone, whatever characters it holds.

#### Scenario: A phone number holding letters blocks the save with every value preserved
**ID**: SCN-COMMERCIAL-TRANS-010-A
- **GIVEN** the user has entered a phone number holding letters, with every other field valid
- **WHEN** they try to save
- **THEN** the save is blocked, and an error reading "Enter a phone number, like 01632 960 001, 07700 900 982 or +44 808 157 0192" links to and focuses the phone number field
- **AND** the phone number and the other fields still show what was entered
- **AND** no commercial transporter is saved, for the notification or for the organisation

#### Scenario: A phone number of up to 20 digits, spaces and + ( ) - is saved
**ID**: SCN-COMMERCIAL-TRANS-010-B
- **GIVEN** the user has entered a 20-character phone number made only of digits, spaces, '+', '(', ')' and '-', with every other field valid
- **WHEN** they save and continue
- **THEN** the commercial transporter is saved holding that phone number

#### Scenario: A phone number over 20 characters that also holds letters shows only the length error
**ID**: SCN-COMMERCIAL-TRANS-010-C
- **GIVEN** the user has entered a phone number over 20 characters long that also holds letters
- **WHEN** they try to save
- **THEN** the save is blocked, and the only error against the phone number names its 20-character limit

### Requirement: The transporter authorisation number may run to 255 characters
**ID**: REQ-COMMERCIAL-TRANS-011
The system MUST accept a transporter authorisation number of up to 255 characters, save it whole for the notification and for the organisation's transporters, and show it in full on the transporter list and in the form when it is opened again. It MUST refuse one over 255 characters with the error "Transporter authorisation number must be 255 characters or less" linked to and focusing the transporter authorisation number field, preserving the entered value, and saving nothing for the notification or for the organisation.

#### Scenario: A 255-character authorisation number is saved and shown in full
**ID**: SCN-COMMERCIAL-TRANS-011-A
- **GIVEN** the user has entered a transporter authorisation number of 255 characters, with every other field valid
- **WHEN** they save and continue
- **THEN** the commercial transporter is saved holding the whole authorisation number, for the notification and for the organisation
- **AND** the transporter list shows it as the first row, already chosen, with its authorisation number in full
- **AND** opening the form again shows the whole authorisation number

#### Scenario: An authorisation number over 255 characters is refused with an error naming the limit
**ID**: SCN-COMMERCIAL-TRANS-011-B
- **GIVEN** the user has entered a transporter authorisation number of 256 characters, with every other field valid
- **WHEN** they try to save
- **THEN** the save is blocked, and an error reading "Transporter authorisation number must be 255 characters or less" links to and focuses the transporter authorisation number field
- **AND** the transporter authorisation number field still shows what was entered
- **AND** no commercial transporter is saved, for the notification or for the organisation
