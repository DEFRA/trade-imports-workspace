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

### Requirement: A species line's number of animals is published as its trade line quantity exactly as entered
**ID**: REQ-EVENTS-004
The system MUST publish a species line's number of animals as that line's trade line quantity exactly as entered, including a number above 2,147,483,647.

#### Scenario: A number of animals above 2,147,483,647 is published as entered
**ID**: SCN-EVENTS-004-A
- **GIVEN** a notification whose species line holds 3,000,000,000 animals
- **WHEN** it is saved, submitted and read back
- **THEN** the species line still holds 3,000,000,000 animals
- **AND** the submission event's trade line carries the quantity 3,000,000,000
