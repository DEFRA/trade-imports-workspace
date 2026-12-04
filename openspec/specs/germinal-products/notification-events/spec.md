# Germinal Products Notification Events Specification

## Purpose

The outbox events recorded for a germinal products notification as it moves through its lifecycle, the trade line quantity they carry and the answers they publish: the contract downstream consumers read.

## Requirements

### Requirement: A submitted germinal products notification is published as a GBN-AG submission event
**ID**: REQ-GERMINAL-EVENTS-001
The system MUST publish a submitted germinal products notification as a GBN-AG submission event, with a payload that validates against the gbn-ag-pims v0.2.0 profile.

#### Scenario: A germinal products submission writes a GBN-AG submission event
**ID**: SCN-GERMINAL-EVENTS-001-A
- **GIVEN** a germinal products notification with a quantity on each species line
- **WHEN** the notification is submitted
- **THEN** a GBN-AG submission event is written for the notification
- **AND** the event's trade line and delivery carry only fields the gbn-ag-pims v0.2.0 profile defines

### Requirement: Each trade line's quantity is its species line's quantity in units or pieces
**ID**: REQ-GERMINAL-EVENTS-002
The system MUST publish each germinal trade line's quantity as that species line's quantity in units or pieces, and MUST publish no gross weight and no temperature.

#### Scenario: The trade line quantity is the species line's quantity
**ID**: SCN-GERMINAL-EVENTS-002-A
- **GIVEN** a germinal products notification whose species lines hold the quantities 40 and 7
- **WHEN** the notification is submitted
- **THEN** its trade lines carry the quantities 40 and 7

#### Scenario: The gross weight and the temperature are not published
**ID**: SCN-GERMINAL-EVENTS-002-B
- **GIVEN** a germinal products notification whose species lines hold a total gross weight and whose commodities hold a temperature
- **WHEN** the notification is submitted
- **THEN** the published event carries no total gross weight and no temperature

### Requirement: The payload carries only the sections the germinal products journey asks
**ID**: REQ-GERMINAL-EVENTS-003
The system MUST leave out of a germinal products payload the unweaned answer, the CPH number, per-animal permanent addresses and the donor name or ID, the collection date, the production date and the identification number or mark of a species line, and MUST leave out any section the notification does not answer.

#### Scenario: Answers the germinal journey does not ask are absent
**ID**: SCN-GERMINAL-EVENTS-003-A
- **GIVEN** a germinal products notification that answers none of the unweaned, CPH number or permanent address questions
- **WHEN** the notification is submitted
- **THEN** the published event carries no unweaned answer, no final destination location and no permanent address

#### Scenario: The identification answers are not published
**ID**: SCN-GERMINAL-EVENTS-003-B
- **GIVEN** a germinal products notification whose species line holds a donor name or ID, a collection date, a production date and an identification number or mark
- **WHEN** the notification is submitted
- **THEN** the published event carries none of those four answers

### Requirement: The published event carries Germinal products as what the consignment is certified for
**ID**: REQ-GERMINAL-EVENTS-004
The event published when a germinal products notification is submitted MUST carry Germinal products in its GOODS_CERTIFIED_AS declaration clause.

#### Scenario: The submitted event carries the certified-for clause
**ID**: SCN-GERMINAL-EVENTS-004-A
- **GIVEN** a germinal products notification
- **WHEN** it is submitted
- **THEN** the admin's outbox events view shows the event's GOODS_CERTIFIED_AS declaration clause reading Germinal products

### Requirement: One outbox event is recorded per germinal products lifecycle transition
**ID**: REQ-GERMINAL-EVENTS-005
The system MUST record a distinctly named outbox event for each of these germinal products notification transitions: creation, submission, starting an amendment, cancelling an amendment, and deleting a draft or a submitted notification, each carrying the notification's status at that point. It MUST NOT record a withdrawal event when a draft that was never submitted is deleted.

#### Scenario: Creating a germinal products notification records a creation event
**ID**: SCN-GERMINAL-EVENTS-005-A
- **GIVEN** a trader starts a new germinal products notification
- **WHEN** the outbox is checked
- **THEN** a creation event exists for that notification, showing its status as draft

#### Scenario: Submitting a germinal products notification records a submission event carrying the submitted detail
**ID**: SCN-GERMINAL-EVENTS-005-B
- **GIVEN** a trader submits a germinal products notification through the full journey
- **WHEN** the outbox is checked
- **THEN** a submission event exists for that notification, showing its status as submitted and carrying the submitted consignment detail, along with the identity of who submitted it

#### Scenario: Starting and cancelling an amendment each record their own event
**ID**: SCN-GERMINAL-EVENTS-005-C
- **GIVEN** a submitted germinal products notification has an amendment started on it, which is then cancelled
- **WHEN** the outbox is checked
- **THEN** an amendment-started event exists showing the notification's status as amending, and an amendment-cancelled event exists showing it back as submitted

#### Scenario: Deleting a draft and deleting a submitted notification record different events
**ID**: SCN-GERMINAL-EVENTS-005-D
- **GIVEN** one germinal products notification is still a draft and another has been submitted
- **WHEN** each is deleted
- **THEN** the draft's deletion records a deletion event, and the submitted one's deletion records a distinctly named "submission deleted" event, each showing a status of deleted

#### Scenario: Deleting a draft that was never submitted records no withdrawal event
**ID**: SCN-GERMINAL-EVENTS-005-E
- **GIVEN** a trader starts a germinal products notification and deletes it while it is still a draft
- **WHEN** the outbox is checked
- **THEN** no withdrawal event exists for it
