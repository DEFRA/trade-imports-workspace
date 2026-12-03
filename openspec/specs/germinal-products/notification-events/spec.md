# Germinal Products Notification Events Specification

## Purpose

The outbox events recorded for a germinal products notification. The events follow the lifecycle of `live-animals/notification-events`, with the trade line quantity and the answers published stated here.

## Requirements

### Requirement: A submitted germinal products notification is published on the same events as a live animals one
**ID**: REQ-GERMINAL-EVENTS-001
The system MUST publish a submitted germinal products notification on the same GBN-AG events as a live animals one, with a payload that validates against the gbn-ag-pims v0.2.0 profile.

#### Scenario: A germinal products submission writes the same submission event
**ID**: SCN-GERMINAL-EVENTS-001-A
- **GIVEN** a germinal products notification with a quantity on each species line
- **WHEN** the notification is submitted
- **THEN** the same submission event is written as for a live animals notification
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
The system MUST leave out of a germinal products payload the unweaned answer, the CPH number, per-animal permanent addresses and the donor name or ID, the collection date, the production date and the identification number or mark of a species line, as it leaves out any unanswered section of a live animals notification.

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
