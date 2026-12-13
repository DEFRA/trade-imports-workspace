# Notification Events Specification

## Purpose

The outbox events the system records as a notification moves through its lifecycle — the contract downstream consumers read.

## Requirements

### Requirement: One outbox event is recorded per meaningful lifecycle transition
**ID**: REQ-EVENTS-001
The system MUST record a distinctly named outbox event for each of the following notification transitions: creation, submission, starting an amendment, cancelling an amendment, and soft-deleting a draft or a submitted notification, each carrying the notification's status at that point.

#### Scenario: Creating a notification records a creation event
**ID**: SCN-EVENTS-001-A
- **GIVEN** a user starts a new notification
- **WHEN** the outbox is checked
- **THEN** a creation event exists for that notification, showing its status as draft

#### Scenario: Submitting a notification records a submission event carrying the submitted detail
**ID**: SCN-EVENTS-001-B
- **GIVEN** a user submits a notification through the full journey
- **WHEN** the outbox is checked
- **THEN** a submission event exists for that notification, showing its status as submitted and carrying the submitted consignment detail, along with the identity of who submitted it

#### Scenario: Submitting without an ITAHC records the submission event with status code SUBMITTED
**ID**: SCN-EVENTS-001-F
- **GIVEN** a user submits a notification with no ITAHC uploaded
- **WHEN** the outbox is checked
- **THEN** a submission event exists for that notification, whose status code is SUBMITTED

#### Scenario: Starting and cancelling an amendment each record their own event
**ID**: SCN-EVENTS-001-C
- **GIVEN** a submitted notification has an amendment started on it, which is then cancelled
- **WHEN** the outbox is checked
- **THEN** an amendment-started event exists showing the notification's status as amending, and an amendment-cancelled event exists showing it back as submitted

#### Scenario: Soft-deleting a draft and soft-deleting a submitted notification record different events
**ID**: SCN-EVENTS-001-D
- **GIVEN** one notification is still a draft and another has been submitted
- **WHEN** each is soft-deleted
- **THEN** the draft's deletion records a deletion event, and the submitted one's deletion records a distinctly named "submission deleted" event, each showing a status of deleted

#### Scenario: Copying a submitted notification records a content-free creation event, then an edited event carrying the carried answers
**ID**: SCN-EVENTS-001-E
- **GIVEN** a notification has been submitted
- **WHEN** a user copies it as new
- **THEN** a creation event exists for the new notification's own reference number, naming no consignor and no other consignment detail, and one edited event follows it carrying the source's consignor name and address

#### Scenario: The submission event names no issuer
**ID**: SCN-EVENTS-001-G
- **GIVEN** a user submits a notification through the full journey
- **WHEN** the submission event's exchanged document is read
- **THEN** it holds only the fields the GBN-AG event schema declares
- **AND** it names no issuer

### Requirement: Deleting a never-submitted draft records no withdrawal event
**ID**: REQ-EVENTS-002
The system MUST NOT record a withdrawal event when a draft that was never submitted is deleted, since there is nothing downstream to withdraw.

#### Scenario: Deleting a draft that was never submitted records no separate withdrawal event
**ID**: SCN-EVENTS-002-A
- **GIVEN** a user starts a notification and deletes it while it is still a draft
- **WHEN** the outbox is checked
- **THEN** no withdrawal event exists for it

### Requirement: Every event references the notification's scanned accompanying documents, coded by type
**ID**: REQ-EVENTS-003
A notification event MUST reference each of the notification's accompanying documents that has passed its virus scan, giving the document's type code from the GBN-AG document-type codelist, a reference naming that codelist, the document's reference and its date of issue. A document still being scanned or rejected by the scan MUST NOT be referenced, and a notification with no scanned documents MUST send no document references at all rather than an empty list.

#### Scenario: A submitted notification references each scanned document with its type code and codelist
**ID**: SCN-EVENTS-003-A
- **GIVEN** a user uploads a document that passes its virus scan and submits the notification
- **WHEN** the outbox is checked
- **THEN** the submission event references that document once, with its type code, the GBN-AG document-type codelist the code comes from, its reference and its date of issue

#### Scenario: A notification with no documents sends no document references
**ID**: SCN-EVENTS-003-B
- **GIVEN** a user submits a notification without uploading any document
- **WHEN** the outbox is checked
- **THEN** the submission event carries no document references, not even an empty list

#### Scenario: A document still being scanned is not referenced
**ID**: SCN-EVENTS-003-C
- **GIVEN** a notification has one document that passed its virus scan and one still being scanned
- **WHEN** it is submitted
- **THEN** the submission event references only the scanned document

### Requirement: Every event carries each animal's own answers, one entry per answer, coded by what kind of answer it is
**ID**: REQ-EVENTS-004
A notification event MUST carry one entry per animal on each commodity line, and within it one entry per answer that animal holds: its typed identifiers, its classification, its description and identification details, and its hatching date. Each entry MUST give the kind of answer as a code from the GBN-AG animal-identifier-types codelist, a reference naming that codelist, and the answer itself — a stored classification code rather than its label, and a hatching date as `YYYY-MM-DD`. A horse name is the exception: the journey counts it among an animal's identifiers, but the event carries it as the animal's own name rather than as a coded entry, so the codelist holds no code for it. An answer the user left blank MUST NOT be carried, and an animal holding no answer at all MUST carry no entries rather than an empty list.

#### Scenario: Every typed identifier an animal holds is carried, each under its own code
**ID**: SCN-EVENTS-004-A
- **GIVEN** an animal holds several of the typed identifiers its commodity asks for
- **WHEN** the outbox is checked
- **THEN** that animal carries one entry per identifier, each giving the identifier's kind as a code, the codelist it comes from, and the value entered

#### Scenario: A horse's name is carried as the animal's name, not as a coded entry
**ID**: SCN-EVENTS-004-D
- **GIVEN** an animal on an equine line holds a passport, a microchip and a horse name
- **WHEN** the outbox is checked
- **THEN** that animal carries two entries, one for the passport and one for the microchip
- **AND** its name is the horse name

#### Scenario: An animal holding no answer at all carries no entries
**ID**: SCN-EVENTS-004-E
- **GIVEN** an animal on a commodity line holds none of the answers its commodity asks for
- **WHEN** the outbox is checked
- **THEN** that animal carries no entries at all, not an empty list

#### Scenario: The classification, the free-text answers and the hatching date are carried the same way
**ID**: SCN-EVENTS-004-B
- **GIVEN** an animal on a day-old-chick line holds a classification, a description, identification details and a hatching date
- **WHEN** the outbox is checked
- **THEN** that animal carries one entry for each, the classification as its stored code and the hatching date as `YYYY-MM-DD`

#### Scenario: An answer left blank is not carried
**ID**: SCN-EVENTS-004-C
- **GIVEN** an animal holds one answer and leaves another blank
- **WHEN** the outbox is checked
- **THEN** that animal carries only the answer it holds

### Requirement: A species line's number of animals is published as its trade line quantity exactly as entered
**ID**: REQ-EVENTS-005
The system MUST publish a species line's number of animals as that line's trade line quantity exactly as entered, including a number above 2,147,483,647.

#### Scenario: A number of animals above 2,147,483,647 is published as entered
**ID**: SCN-EVENTS-005-A
- **GIVEN** a notification whose species line holds 3,000,000,000 animals
- **WHEN** it is saved, submitted and read back
- **THEN** the species line still holds 3,000,000,000 animals
- **AND** the submission event's trade line carries the quantity 3,000,000,000
