# Germinal Products Commercial Transporter Details Page Specification

## Purpose

**Maturity**: detailing

Asks for the name, address and authorisation number of a commercial transporter that is not on the transporter list of a germinal products notification, keyed in by hand. A commercial transporter added this way can only be based in Northern Ireland, so the country is shown rather than asked. Reached only via "Add a transporter" from the transporter list, after choosing "Commercial" on the transporter type question. The page is titled "Add a commercial transporter".

## Requirements

### Requirement: A complete set of commercial transporter details is saved and returns to the transporter list
**ID**: REQ-GERMINAL-COMMERCIAL-TRANS-001
The system MUST save the transporter's details together as a single record once every mandatory field is given, and MUST return the trader to the transporter list with the saved transporter chosen.

#### Scenario: Saving the details returns to the list with the transporter chosen
**ID**: SCN-GERMINAL-COMMERCIAL-TRANS-001-A
- **GIVEN** the trader is on the commercial transporter details page of a germinal products notification
- **WHEN** they fill every field and save and continue
- **THEN** the transporter list is shown with the transporter just added

#### Scenario: Returning to the page shows the saved details in the form
**ID**: SCN-GERMINAL-COMMERCIAL-TRANS-001-B
- **GIVEN** the trader has saved a complete set of commercial transporter details on a germinal products notification
- **WHEN** they return to the page through "Add a transporter" and "Commercial"
- **THEN** the name and authorisation number they saved are shown in the form

#### Scenario: A failed add leaves the notification's transporter as it was
**ID**: SCN-GERMINAL-COMMERCIAL-TRANS-001-C
- **GIVEN** a germinal products notification already holds a commercial transporter
- **WHEN** the trader saves a new one and the save to the address book or to the notification fails
- **THEN** the notification still holds the transporter it held
- **AND** the form is shown again with what was entered

### Requirement: The page asks for the transporter's authorisation number, name, address and contact details, showing the country fixed to Northern Ireland
**ID**: REQ-GERMINAL-COMMERCIAL-TRANS-002
The system MUST ask the trader for the commercial transporter's transporter authorisation number, then its name or organisation name, then a full address — address line 1, an optional address line 2, town or city, an optional county, a "Postcode or Zip code" field — then, under the heading "Enter contact details", an email address followed by a phone number, and MUST show the country as Northern Ireland rather than asking for it.

#### Scenario: The page presents its questions with the country fixed
**ID**: SCN-GERMINAL-COMMERCIAL-TRANS-002-A
- **GIVEN** the trader has chosen "Commercial" on the transporter type question of a germinal products notification
- **WHEN** the page loads
- **THEN** it is headed "Add a commercial transporter" and asks for "Transporter authorisation number", "Name or organisation name", "Address line 1", "Address line 2 (optional)", "Town or city", "County (optional)", "Postcode or Zip code", "Email address" and "Phone number", in that order
- **AND** the "Country" field shows Northern Ireland, not a question to answer
- **AND** the phone number carries the hint "For international numbers include the country code"

### Requirement: The page carries the transporter authorisation guidance in a banner titled "Important"
**ID**: REQ-GERMINAL-COMMERCIAL-TRANS-003
The system MUST show, in a notification banner titled "Important" whose content opens with the heading "Help with transporter authorisation", the transporter-authorisation guidance the transporter list carries: when a DAERA or APHA transporter authorisation is required, that documents issued by DAERA are valid for use in GB, that documents issued in any EU member state are not, and a link to further guidance that opens in a new tab.

#### Scenario: The page carries the authorisation guidance in a banner titled "Important"
**ID**: SCN-GERMINAL-COMMERCIAL-TRANS-003-A
- **GIVEN** the trader has reached the commercial transporter details page of a germinal products notification
- **WHEN** the page loads
- **THEN** it shows a notification banner titled "Important" whose content opens with the heading "Help with transporter authorisation"
- **AND** the banner says when a transporter authorisation issued by DAERA or APHA is required, that "Documents issued by DAERA are valid for use in GB." and that "Documents issued in any EU member state are not valid for use in GB.", with the link "Find out how to transport animals in connection with an economic activity (opens in a new tab)"

### Requirement: A blank mandatory field or an over-length one is rejected, preserving every other field entered
**ID**: REQ-GERMINAL-COMMERCIAL-TRANS-004
The system MUST reject a save that leaves a mandatory field blank or gives a field longer than its maximum length, in each case linking the resulting error to and focusing the field at fault while preserving every other field already entered. An over-length value MUST be preserved so it can be edited down. The maximum lengths are 50 characters for the transporter authorisation number, 255 for the name or organisation name and each address line, 100 for the town or city and the county, 12 for the Postcode or Zip code, 254 for the email address and 20 for the phone number.

#### Scenario: A blank mandatory field blocks the save without losing the rest of the details
**ID**: SCN-GERMINAL-COMMERCIAL-TRANS-004-A
- **GIVEN** the trader has left one mandatory field blank on the commercial transporter details page of a germinal products notification
- **WHEN** they try to save
- **THEN** the save is blocked, an error links to and focuses that field, and every other field still shows what was entered

#### Scenario: An over-length field blocks the save with its value preserved
**ID**: SCN-GERMINAL-COMMERCIAL-TRANS-004-B
- **GIVEN** the trader has entered a value longer than a field's maximum length on the commercial transporter details page of a germinal products notification
- **WHEN** they try to save
- **THEN** the save is blocked, an error links to and focuses that field, and the over-length value is still shown

#### Scenario: An over-length Postcode or Zip code is refused with the message that names the field as the form labels it
**ID**: SCN-GERMINAL-COMMERCIAL-TRANS-004-C
- **GIVEN** the trader has entered a Postcode or Zip code longer than 12 characters on the commercial transporter details page of a germinal products notification
- **WHEN** they try to save
- **THEN** the save is blocked and the error reads "Postcode or Zip code must be 12 characters or less"

### Requirement: The mandatory fields are required outright, not only once another has been filled in
**ID**: REQ-GERMINAL-COMMERCIAL-TRANS-005
The system MUST require the commercial transporter's mandatory fields — authorisation number, name or organisation name, address line 1, town or city, Postcode or Zip code, email address and phone number — from the moment the page opens, and MUST refuse a save that leaves any blank — a wholly blank form included — keeping the trader on the page with the error summary naming every missing field in the page's own field order.

#### Scenario: Saving a wholly blank form is refused, naming every required field in order
**ID**: SCN-GERMINAL-COMMERCIAL-TRANS-005-A
- **GIVEN** the trader is on the commercial transporter details page of a germinal products notification with every field blank
- **WHEN** they save and continue
- **THEN** the save is refused, the trader stays on the form, and the error summary lists, in order: "Enter a transporter authorisation number", "Enter a name or organisation name", "Enter address line 1", "Enter a town or city", "Enter a postcode or Zip code", "Enter an email address", "Enter a phone number"

### Requirement: A saved commercial transporter returns the trader to the transporter list already chosen, and survives the list's own save
**ID**: REQ-GERMINAL-COMMERCIAL-TRANS-006
The system MUST land the trader who saves a commercial transporter on the transporter list with it already chosen for the notification, and MUST leave its saved details unchanged when the list is saved again.

#### Scenario: The save puts the trader straight on the list with the new transporter checked, surviving the list's own save
**ID**: SCN-GERMINAL-COMMERCIAL-TRANS-006-A
- **GIVEN** the trader has just saved a complete set of commercial transporter details on a germinal products notification
- **WHEN** the save lands
- **THEN** the transporter list is shown with that transporter's row checked, with no need to open the list separately to find it so
- **WHEN** they save and continue on the list without changing the choice
- **THEN** the Upload documents page is shown, and the commercial transporter form still shows the saved authorisation number

### Requirement: The page ends with exactly a primary save and a secondary cancel, which abandons the add and leaves the chosen transporter alone
**ID**: REQ-GERMINAL-COMMERCIAL-TRANS-007
The system MUST end the page with exactly two controls: a primary "Save and continue" and a secondary "Cancel and return to dashboard". The secondary MUST discard whatever the form holds and take the trader to the dashboard.

#### Scenario: The page offers exactly the primary and the cancel control
**ID**: SCN-GERMINAL-COMMERCIAL-TRANS-007-A
- **GIVEN** the trader is on the commercial transporter details page of a germinal products notification
- **WHEN** the page loads
- **THEN** it ends with exactly "Save and continue" and a secondary "Cancel and return to dashboard", and offers no link back to the overview

#### Scenario: Cancelling leaves the chosen transporter alone and shows no error
**ID**: SCN-GERMINAL-COMMERCIAL-TRANS-007-B
- **GIVEN** the trader already has a commercial transporter chosen on a germinal products notification, and reaches the commercial transporter details page with some or all fields filled in
- **WHEN** they choose "Cancel and return to dashboard"
- **THEN** no error is shown, no transporter is added, and they are taken to the dashboard
- **AND** the transporter they had chosen before the add began is still chosen on the transporter list

### Requirement: Values a refused save left behind are shown again until the form is saved or cancelled
**ID**: REQ-GERMINAL-COMMERCIAL-TRANS-008
The system MUST remember the values a refused save entered, and MUST show them again in the form the next time the trader opens it, until that form is saved or cancelled.

#### Scenario: Leaving a refused form and returning to it shows what was entered
**ID**: SCN-GERMINAL-COMMERCIAL-TRANS-008-A
- **GIVEN** the trader's save of the commercial transporter details on a germinal products notification was refused for a missing or invalid field
- **WHEN** they leave the page and later open it again
- **THEN** the values they had entered are shown in the fields, not the previously saved answer

### Requirement: The back link returns to the transporter type question
**ID**: REQ-GERMINAL-COMMERCIAL-TRANS-009
The system MUST return the trader to the transporter type question when they follow the back link from the commercial transporter details page.

#### Scenario: The back link opens the transporter type question
**ID**: SCN-GERMINAL-COMMERCIAL-TRANS-009-A
- **GIVEN** the trader is on the commercial transporter details page of a germinal products notification
- **WHEN** they follow the back link
- **THEN** the transporter type question is shown

### Requirement: The page has no serious or critical accessibility violations
**ID**: REQ-GERMINAL-COMMERCIAL-TRANS-010
The system MUST show the commercial transporter details form with no serious or critical accessibility violations.

#### Scenario: The commercial transporter form has no accessibility violations
**ID**: SCN-GERMINAL-COMMERCIAL-TRANS-010-A
- **GIVEN** the trader has chosen the commercial transporter type on a germinal products notification
- **WHEN** the details form is shown
- **THEN** it has no serious or critical accessibility violations
