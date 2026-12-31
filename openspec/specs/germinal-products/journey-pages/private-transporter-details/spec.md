# Germinal Products Private Transporter Details Page Specification

## Purpose

**Maturity**: detailing

Asks for the name, address and contact details of a private transporter added by hand to a germinal products notification, rather than chosen from the address book. Reached from "Add a transporter" on the transporter list, after choosing "Private" on the transporter type question. The page is titled "Add a private transporter", sits under the "Add a new transporter" section caption and carries no notification status strip.

## Requirements

### Requirement: A complete set of private transporter details is saved as one record, returns to the transporter list with it chosen, and reloads into the form
**ID**: REQ-GERMINAL-PRIVATE-TRANS-001
The system MUST save the transporter's name, address and contact details together as a single record once every mandatory field is given, MUST return the trader to the transporter list with the saved transporter chosen and an added banner shown, and MUST show the saved values again in the form when the trader returns to the page.

#### Scenario: Saving the details returns to the list with the transporter chosen
**ID**: SCN-GERMINAL-PRIVATE-TRANS-001-A
- **GIVEN** the trader is on the private transporter details page of a germinal products notification
- **WHEN** they fill every field and save and continue
- **THEN** the transporter list is shown with the transporter just added

#### Scenario: Returning to the page shows the saved details in the form
**ID**: SCN-GERMINAL-PRIVATE-TRANS-001-B
- **GIVEN** the trader has saved a complete set of private transporter details on a germinal products notification
- **WHEN** they return to the private transporter details page
- **THEN** the name, address, country, email address and phone number they saved are shown in the form

#### Scenario: A failed add leaves the notification's transporter as it was
**ID**: SCN-GERMINAL-PRIVATE-TRANS-001-C
- **GIVEN** a germinal products notification already holds a private transporter
- **WHEN** the trader saves a new one and the save to the address book or to the notification fails
- **THEN** the notification still holds the transporter it held
- **AND** the form is shown again with what was entered

### Requirement: The page asks for the transporter's name, full address and contact details, with two fields optional
**ID**: REQ-GERMINAL-PRIVATE-TRANS-002
The system MUST show the "Name or organisation name" field as the first thing under the page's heading, then ask for "Address line 1", "Address line 2 (optional)", "Town or city", "County (optional)", "Postcode or Zip code" and "Country", then, under an "Enter contact details" heading, "Email address" followed by "Phone number", offering a save-and-continue action. The phone number field MUST hint "For international numbers include the country code".

#### Scenario: The page presents its questions in order, marking two fields optional
**ID**: SCN-GERMINAL-PRIVATE-TRANS-002-A
- **GIVEN** the trader has chosen the private transporter type on a germinal products notification and reached the private transporter details page
- **WHEN** the page loads
- **THEN** the name or organisation name field is the first thing under the page's heading
- **AND** it goes on to ask for address line 1, address line 2, town or city, county, postcode or Zip code and country, then under an "Enter contact details" heading an email address and a phone number
- **AND** address line 2 and county are marked optional
- **AND** the phone number field hints that an international number should include its country code

### Requirement: The Country select opens with the United Kingdom chosen and offers only country names, in alphabetical order
**ID**: REQ-GERMINAL-PRIVATE-TRANS-003
The system MUST open the private transporter's Country select with the United Kingdom chosen when no country is held, and MUST offer nothing but country names, listed in alphabetical order with the United Kingdom in its alphabetical place.

#### Scenario: The Country select opens on the United Kingdom among country names in alphabetical order
**ID**: SCN-GERMINAL-PRIVATE-TRANS-003-A
- **GIVEN** the trader reaches the private transporter details page with no country entered
- **WHEN** the page loads
- **THEN** the Country select shows the United Kingdom chosen
- **AND** every option is a country name, listed in alphabetical order with the United Kingdom in its alphabetical place

### Requirement: A saved private transporter survives the transporter list's own save
**ID**: REQ-GERMINAL-PRIVATE-TRANS-004
The system MUST leave a saved private transporter's details unchanged when the trader saves the transporter list with it chosen.

#### Scenario: Saving the list keeps the new transporter's details
**ID**: SCN-GERMINAL-PRIVATE-TRANS-004-A
- **GIVEN** the trader has just saved a complete set of private transporter details and the transporter list shows it chosen
- **WHEN** they save the list without changing the choice
- **THEN** they move on to the documents page
- **AND** the private transporter form still shows the saved name, country and email address

### Requirement: The page ends with exactly a primary save and a secondary cancel, which abandons the add and leaves the chosen transporter alone
**ID**: REQ-GERMINAL-PRIVATE-TRANS-005
The system MUST end the page with exactly two controls: a primary "Save and continue" and a secondary "Cancel and return to dashboard". The secondary MUST discard whatever the form holds, add no transporter and take the trader to the dashboard, leaving the transporter chosen before the add began still chosen.

#### Scenario: The page offers exactly the primary and the cancel control
**ID**: SCN-GERMINAL-PRIVATE-TRANS-005-A
- **GIVEN** the trader is on the private transporter details page
- **WHEN** the page loads
- **THEN** it ends with exactly "Save and continue" and a secondary "Cancel and return to dashboard", and offers no link back to the overview

#### Scenario: Cancelling leaves the chosen transporter alone and shows no error
**ID**: SCN-GERMINAL-PRIVATE-TRANS-005-B
- **GIVEN** the trader already has a transporter of the private type chosen, and reaches the private transporter details page with some or all fields filled in
- **WHEN** they choose "Cancel and return to dashboard"
- **THEN** no error is shown, no transporter is added, and they are taken to the dashboard
- **AND** the transporter they had chosen before the add began is still chosen on the transporter list

### Requirement: Values a refused save left behind are shown again until the form is saved or cancelled
**ID**: REQ-GERMINAL-PRIVATE-TRANS-006
The system MUST remember the values a refused save entered, and MUST show them again in the form the next time the trader opens it, until that form is saved or cancelled.

#### Scenario: Leaving a refused form and returning to it shows what was entered
**ID**: SCN-GERMINAL-PRIVATE-TRANS-006-A
- **GIVEN** the trader's save of the private transporter details was refused for a missing or invalid field
- **WHEN** they leave the page and later open it again
- **THEN** the values they had entered are shown in the fields, not the previously saved answer

### Requirement: A blank mandatory field, an over-length one, and an invalid country are each rejected in their own way
**ID**: REQ-GERMINAL-PRIVATE-TRANS-007
The system MUST reject a blank mandatory field, a field over its maximum length, or a country not in the offered list, in each case linking the resulting error to and focusing the field at fault while preserving every other field already entered. The maximum lengths MUST be 255 characters for the name and both address lines, 100 for town or city and county, 12 for postcode or Zip code, 254 for email address and 20 for phone number. An over-length value MUST be preserved so it can be edited down; an invalid country MUST instead leave the Country select showing the United Kingdom while the error says "Select a country from the list".

#### Scenario: A blank mandatory field blocks the save without losing the rest of the form
**ID**: SCN-GERMINAL-PRIVATE-TRANS-007-A
- **GIVEN** the trader has left one mandatory field blank on the private transporter details page
- **WHEN** they try to save
- **THEN** the save is blocked, an error links to and focuses that field, and every other field still shows what was entered

#### Scenario: An over-length field blocks the save with its value preserved
**ID**: SCN-GERMINAL-PRIVATE-TRANS-007-B
- **GIVEN** the trader has entered a value longer than a field's maximum length on the private transporter details page
- **WHEN** they try to save
- **THEN** the save is blocked, an error links to and focuses that field, and the over-length value is still shown

#### Scenario: An invalid country blocks the save and reopens the select on the United Kingdom
**ID**: SCN-GERMINAL-PRIVATE-TRANS-007-C
- **GIVEN** the trader has entered a country not in the offered list, alongside valid values in every other field
- **WHEN** they try to save
- **THEN** the save is blocked, the error says "Select a country from the list", the Country select shows the United Kingdom, and every other field still shows what was entered

### Requirement: The mandatory fields are required outright, not only once another has been filled in
**ID**: REQ-GERMINAL-PRIVATE-TRANS-008
The system MUST require the name or organisation name, address line 1, town or city, postcode or Zip code, country, email address and phone number from the moment the page opens, and MUST refuse a save that leaves any blank, a wholly blank form included, keeping the trader on the page with the error summary naming every missing field in the page's own field order.

#### Scenario: Saving a wholly blank form is refused, naming every required field in order
**ID**: SCN-GERMINAL-PRIVATE-TRANS-008-A
- **GIVEN** the trader is on the private transporter details page with every text field blank and the Country select left on the United Kingdom
- **WHEN** they save and continue
- **THEN** the save is refused, the trader stays on the form, and the error summary lists, in order: "Enter a name or organisation name", "Enter address line 1", "Enter a town or city", "Enter a postcode or Zip code", "Enter an email address", "Enter a phone number"

### Requirement: The back link returns to the transporter type question
**ID**: REQ-GERMINAL-PRIVATE-TRANS-009
The system MUST return the trader to the transporter type question when they follow the back link from the private transporter details page.

#### Scenario: The back link opens the transporter type question
**ID**: SCN-GERMINAL-PRIVATE-TRANS-009-A
- **GIVEN** the trader is on the private transporter details page
- **WHEN** they follow the back link
- **THEN** the transporter type question is shown

### Requirement: A saved country that is no longer offered is cleared and flagged when the page opens
**ID**: REQ-GERMINAL-PRIVATE-TRANS-010
The system MUST, when the page opens holding a country no longer in the offered list, show the Country select on the United Kingdom and an error saying "The saved country is no longer available. Select a country from the list."

#### Scenario: Opening the page with a country no longer offered shows the error
**ID**: SCN-GERMINAL-PRIVATE-TRANS-010-A
- **GIVEN** the trader's saved private transporter holds a country that is no longer offered
- **WHEN** they open the private transporter details page
- **THEN** the Country select shows the United Kingdom and the error says the saved country is no longer available

### Requirement: The page opens only when the private transporter type is chosen
**ID**: REQ-GERMINAL-PRIVATE-TRANS-011
The system MUST send the trader to the transporter type question when they open or save the private transporter details page while the private type is not the type chosen.

#### Scenario: Opening the page without the private type chosen goes to the type question
**ID**: SCN-GERMINAL-PRIVATE-TRANS-011-A
- **GIVEN** the trader has chosen the commercial transporter type, or no type
- **WHEN** they open the private transporter details page
- **THEN** the transporter type question is shown

### Requirement: The page has no serious or critical accessibility violations
**ID**: REQ-GERMINAL-PRIVATE-TRANS-012
The system MUST show the private transporter details form with no serious or critical accessibility violations.

#### Scenario: The private transporter form has no accessibility violations
**ID**: SCN-GERMINAL-PRIVATE-TRANS-012-A
- **GIVEN** the trader has chosen the private transporter type on a germinal products notification
- **WHEN** the details form is shown
- **THEN** it has no serious or critical accessibility violations
