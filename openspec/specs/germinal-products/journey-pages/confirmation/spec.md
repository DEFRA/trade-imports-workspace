# Germinal Products Confirmation Page Specification

## Purpose

**Maturity**: detailing

What a trader sees once a germinal products notification is submitted: its reference, what is still to do, and what to tell the transporter. The page is titled "Import notification submitted".

## Requirements

### Requirement: The confirmation shows the transport guidance and the ITAHC reminder
**ID**: REQ-GERMINAL-CONFIRM-001
The system MUST show under "Transporting the consignment" the two paragraphs "Tell the transporter that this consignment must go directly to the place of destination on entry to Great Britain." and "The animals or consignment may need to be inspected.", then the heading "How to view or amend this notification", and MUST, while no uploaded document of type ITAHC is held, show before them the heading "Before the consignment is imported" with "You still need to:" and the bullet "upload the ITAHC and any other required documents".

#### Scenario: The transport section holds two paragraphs and is followed by how to view or amend
**ID**: SCN-GERMINAL-CONFIRM-001-A
- **GIVEN** a submitted germinal products notification
- **WHEN** the trader opens its confirmation page
- **THEN** "Transporting the consignment" holds the two paragraphs
- **AND** the next heading is "How to view or amend this notification"

#### Scenario: The ITAHC reminder is shown while no ITAHC is uploaded
**ID**: SCN-GERMINAL-CONFIRM-001-B
- **GIVEN** a germinal products notification submitted with no uploaded document of type ITAHC
- **WHEN** the trader opens its confirmation page
- **THEN** it shows the heading "Before the consignment is imported", "You still need to:" and the bullet "upload the ITAHC and any other required documents"

#### Scenario: The ITAHC reminder is still shown when only another veterinary certificate is uploaded
**ID**: SCN-GERMINAL-CONFIRM-001-C
- **GIVEN** a germinal products notification submitted with an "Other veterinary certificate / veterinary declaration" uploaded and no document of type ITAHC
- **WHEN** the trader opens its confirmation page
- **THEN** it shows the bullet "upload the ITAHC and any other required documents"

#### Scenario: The transport section comes first once an ITAHC is uploaded
**ID**: SCN-GERMINAL-CONFIRM-001-D
- **GIVEN** a germinal products notification submitted with a document of type ITAHC uploaded and an identifier saved for every selected species
- **WHEN** the trader opens its confirmation page
- **THEN** "Transporting the consignment" is the first heading after the reference panel

### Requirement: The confirmation returns to the germinal products list
**ID**: REQ-GERMINAL-CONFIRM-002
The system MUST open the germinal products set's list of notifications from the link on the confirmation page back to the trader's notifications.

#### Scenario: The dashboard link opens the germinal products list
**ID**: SCN-GERMINAL-CONFIRM-002-A
- **GIVEN** a submitted germinal products notification
- **WHEN** the trader follows "Return to your dashboard"
- **THEN** the germinal products list of notifications is shown
