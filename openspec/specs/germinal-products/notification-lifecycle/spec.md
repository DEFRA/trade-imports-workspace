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

### Requirement: The events published for a germinal products notification carry the same envelope
**ID**: REQ-GERMINAL-LIFECYCLE-004
The system MUST publish events for a germinal products notification that carry the same envelope fields as those for a live animals notification: id, aggregate id and type, sub-type, version, event type, timestamp, data, actor, status changes and metadata.

#### Scenario: A germinal products create event has the live animals envelope
**ID**: SCN-GERMINAL-LIFECYCLE-004-A
- **GIVEN** a germinal products notification and a live animals notification have been created
- **WHEN** their created events are compared
- **THEN** both carry the same envelope fields

### Requirement: A new germinal products notification is created holding Germinal products as what it is certified for
**ID**: REQ-GERMINAL-LIFECYCLE-005
The system MUST create every germinal products notification holding "Germinal products" as what the consignment is certified for, from the set's own list and from its start address alike, before any page is answered, and MUST offer no page that asks it.

#### Scenario: A new draft holds Germinal products before any page is answered
**ID**: SCN-GERMINAL-LIFECYCLE-005-A
- **GIVEN** a trader starts a germinal products notification from the set's list or from its start address
- **WHEN** the draft opens, before any journey page is answered
- **THEN** the notification holds "Germinal products" as what the consignment is certified for
