# Germinal Products Notification Lifecycle Specification

## Purpose

The category a notification is stored with, and how it keeps it through the notification's life.

## Requirements

### Requirement: A notification is stored with the category of the set that created it
**ID**: REQ-GERMINAL-LIFECYCLE-001
The system MUST store a notification created in the germinal products set with the category germinal products, and one created in the live animals set with the category live animals, at the root of the record beside its status and reference, and MUST return the stored category when the animals frontend opens the notification, counting a record that holds none as live animals.

#### Scenario: Each set's create stores its own category
**ID**: SCN-GERMINAL-LIFECYCLE-001-A
- **GIVEN** a germinal products draft and a live animals draft have been created
- **WHEN** the stored records are read
- **THEN** the first holds the category germinal products and the second the category live animals

#### Scenario: The read returns the category, live animals for a record that has none
**ID**: SCN-GERMINAL-LIFECYCLE-001-B
- **GIVEN** a germinal products draft and a record that holds no category
- **WHEN** the animals frontend opens each
- **THEN** the first is returned as germinal products and the second as live animals

### Requirement: No later write changes the stored category
**ID**: REQ-GERMINAL-LIFECYCLE-002
The system MUST leave the stored category as it was created when a notification is saved, submitted, amended or has its amendment cancelled, and MUST give a copy the category of its source.

#### Scenario: Saving, submitting, amending and cancelling an amendment leave the category
**ID**: SCN-GERMINAL-LIFECYCLE-002-A
- **GIVEN** a germinal products notification
- **WHEN** it is saved with a request naming another category, submitted, amended and its amendment cancelled
- **THEN** its stored category is still germinal products after each

#### Scenario: A copy keeps the category of its source
**ID**: SCN-GERMINAL-LIFECYCLE-002-B
- **GIVEN** a germinal products notification
- **WHEN** it is copied
- **THEN** the copy is a germinal products notification

#### Scenario: A copy of a live animals notification stays a live animals notification
**ID**: SCN-GERMINAL-LIFECYCLE-002-C
- **GIVEN** a live animals notification
- **WHEN** it is copied
- **THEN** the copy is a live animals notification

### Requirement: A notification is found only through the pages of its own set
**ID**: REQ-GERMINAL-LIFECYCLE-003
The system MUST show "Page not found" and change nothing when a notification is opened through a page of a set other than its own category's, and MUST open, save and submit a notification that holds no category in the live animals set while showing "Page not found" for it through a germinal products page.

#### Scenario: A live animals notification opened under a germinal products page is not found
**ID**: SCN-GERMINAL-LIFECYCLE-003-A
- **GIVEN** a live animals notification
- **WHEN** it is opened through a germinal products page
- **THEN** "Page not found" is shown and the notification is unchanged

#### Scenario: A germinal products notification opened under a live animals page is not found
**ID**: SCN-GERMINAL-LIFECYCLE-003-B
- **GIVEN** a germinal products notification
- **WHEN** it is opened through a live animals page
- **THEN** "Page not found" is shown and the notification is unchanged

#### Scenario: A record with no category is a live animals notification
**ID**: SCN-GERMINAL-LIFECYCLE-003-C
- **GIVEN** a record that holds no category
- **WHEN** it is opened, saved and submitted in the live animals set, and opened through a germinal products page
- **THEN** it opens, saves and submits in the live animals set
- **AND** "Page not found" is shown through the germinal products page

### Requirement: The events published for a germinal products notification carry the full envelope
**ID**: REQ-GERMINAL-LIFECYCLE-004
The system MUST publish every event for a germinal products notification with these envelope fields: id, aggregate id and type, sub-type, version, event type, timestamp, data, actor, status changes and metadata. It MUST publish the event for a new germinal products notification with the aggregate type "Notification", the sub-type "GBN-AG", the version 1 and one status change.

#### Scenario: A germinal products create event carries every envelope field
**ID**: SCN-GERMINAL-LIFECYCLE-004-A
- **GIVEN** a germinal products notification has been created
- **WHEN** its created event is read
- **THEN** it carries an id, an aggregate id and type, a sub-type, a version, an event type, a timestamp, data, an actor, status changes and metadata

#### Scenario: A germinal products create event names the notification, GBN-AG and version 1
**ID**: SCN-GERMINAL-LIFECYCLE-004-B
- **GIVEN** a germinal products notification has been created
- **WHEN** its created event is read
- **THEN** its aggregate type is "Notification", its sub-type is "GBN-AG" and its version is 1
- **AND** it carries one status change

### Requirement: A new germinal products notification is created holding Germinal products as what it is certified for
**ID**: REQ-GERMINAL-LIFECYCLE-005
The system MUST create every germinal products notification holding "Germinal products" as what the consignment is certified for, from the set's own list and from its start address alike, before any page is answered, and MUST offer no page that asks it.

#### Scenario: A new draft holds Germinal products before any page is answered
**ID**: SCN-GERMINAL-LIFECYCLE-005-A
- **GIVEN** a trader starts a germinal products notification from the set's list or from its start address
- **WHEN** the draft opens, before any journey page is answered
- **THEN** the notification holds "Germinal products" as what the consignment is certified for

### Requirement: Amending a submitted germinal products notification asks first on its own page
**ID**: REQ-GERMINAL-LIFECYCLE-006
The system MUST ask a trader to confirm amending a submitted germinal products notification on a germinal products page that identifies the notification and offers "Yes, amend" and "No, cancel", MUST leave the notification submitted until the trader confirms, and MUST open the germinal products list with no message for a request to amend a notification that cannot be amended.

#### Scenario: The amend page identifies the notification
**ID**: SCN-GERMINAL-LIFECYCLE-006-A
- **GIVEN** a submitted germinal products notification
- **WHEN** the trader chooses "Amend this notification" on its view
- **THEN** the page headed "Amend this notification?" opens with a summary list of "Reference number", "Commodity", "Number" and "Origin"
- **AND** the "Commodity" row names each commodity by its code with its Latin names in brackets
- **AND** the "Number" row shows the total quantity in units or pieces across the notification's lines
- **AND** the page reads "Confirm that you want to amend this notification." and shows no status strip

#### Scenario: Yes, amend opens the review being amended and No, cancel returns to the view
**ID**: SCN-GERMINAL-LIFECYCLE-006-B
- **GIVEN** the amend page of a submitted germinal products notification, with JavaScript turned on or off
- **WHEN** the trader chooses "Yes, amend"
- **THEN** the review of the notification opens with the status strip reading "Amend"
- **AND** choosing "No, cancel" or Back instead returns to the notification's view with the notification still submitted

#### Scenario: A notification that cannot be amended opens the list
**ID**: SCN-GERMINAL-LIFECYCLE-006-C
- **GIVEN** a germinal products draft
- **WHEN** its amend page is opened
- **THEN** nothing changes and the germinal products list opens with no message

### Requirement: An amendment of a germinal products notification can be cancelled
**ID**: REQ-GERMINAL-LIFECYCLE-007
The system MUST ask a trader to confirm cancelling an amendment on a germinal products page opened from the "Cancel amend" link of the status strip, MUST return the trader to the notification's view, submitted and showing the answers it was submitted with, when they confirm, and MUST open the germinal products list with no message for a notification nobody is amending.

#### Scenario: Confirming returns to the view with the submitted answers
**ID**: SCN-GERMINAL-LIFECYCLE-007-A
- **GIVEN** a submitted germinal products notification being amended
- **WHEN** the trader opens "Cancel amend" on the status strip and confirms
- **THEN** the notification's view opens with the notification submitted
- **AND** the answers it was submitted with are shown

#### Scenario: A notification nobody is amending opens the list
**ID**: SCN-GERMINAL-LIFECYCLE-007-B
- **GIVEN** a germinal products notification nobody is amending
- **WHEN** its cancel-amendment page is opened
- **THEN** nothing changes and the germinal products list opens with no message

### Requirement: Deleting a germinal products notification asks first on its own page
**ID**: REQ-GERMINAL-LIFECYCLE-008
The system MUST ask a trader to confirm deleting a germinal products notification on a germinal products page that identifies it, MUST open the germinal products list without the notification when they confirm, and MUST open the list with no message for a notification that cannot be deleted.

#### Scenario: The delete page identifies the notification
**ID**: SCN-GERMINAL-LIFECYCLE-008-A
- **GIVEN** a submitted germinal products notification
- **WHEN** the trader chooses "Delete" on its view
- **THEN** the page headed "Delete this notification?" opens with the same four summary rows as the amend page
- **AND** the "Number" row shows the total quantity in units or pieces across the notification's lines

#### Scenario: Yes, delete opens the list without the notification
**ID**: SCN-GERMINAL-LIFECYCLE-008-B
- **GIVEN** the delete page of a germinal products notification
- **WHEN** the trader chooses "Yes, delete"
- **THEN** the germinal products list opens
- **AND** the list no longer shows the notification

#### Scenario: A notification that cannot be deleted opens the list
**ID**: SCN-GERMINAL-LIFECYCLE-008-C
- **GIVEN** a germinal products notification that has been deleted
- **WHEN** its delete page is opened
- **THEN** nothing changes and the germinal products list opens with no message

### Requirement: Copy as new makes a germinal products draft that keeps the trade answers
**ID**: REQ-GERMINAL-LIFECYCLE-009
The system MUST make a germinal products draft with a new GBN-AG reference when a trader chooses "Copy as new" on a germinal products notification, MUST open its overview in the germinal products set, MUST carry the PO approved reference number, origin with its region code, internal reference, commodity line with its species names, temperature, import reason, purpose in the internal market, destination country, port of exit, certified for and the five parties onto it, MUST leave the quantities, identification, arrival, transport and documents to be given again, and MUST open the germinal products list with no message when the notification to copy cannot be found.

#### Scenario: Copy as new opens a new germinal products draft
**ID**: SCN-GERMINAL-LIFECYCLE-009-A
- **GIVEN** a submitted germinal products notification
- **WHEN** the trader chooses "Copy as new" on its view or on its card in the list
- **THEN** a draft with a new GBN-AG reference is made
- **AND** its overview opens in the germinal products set

#### Scenario: The copy keeps the trade answers and asks for the shipment answers again
**ID**: SCN-GERMINAL-LIFECYCLE-009-B
- **GIVEN** a copy of a germinal products notification whose temperature is Chilled
- **WHEN** the trader opens the copy's review and its Commodity details
- **THEN** "Certified for" reads "Germinal products" and the temperature Chilled is selected
- **AND** the quantity is empty and the identification, arrival, transport and documents tasks read "To do"

#### Scenario: A copy of a notification that cannot be found opens the list
**ID**: SCN-GERMINAL-LIFECYCLE-009-C
- **GIVEN** a reference no germinal products notification holds
- **WHEN** a copy of it is requested
- **THEN** no draft is made and the germinal products list opens with no message
