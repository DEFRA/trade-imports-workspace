# Germinal Products Notification Events Specification

## Purpose

The outbox events a germinal products notification writes, which are none, and what an operator sees instead: a notification that is stored at every step of its life and a log line for each event not written.

## Requirements

### Requirement: A germinal products notification writes no outbox event at any step
**ID**: REQ-GERMINAL-EVENTS-001
The system MUST write no outbox event for a germinal products notification when it is created, saved, submitted, amended, has its amendment cancelled, is copied or is deleted, and MUST still store the notification at each step with the category germinal products.

#### Scenario: A created, saved and submitted germinal products notification is stored with no outbox event
**ID**: SCN-GERMINAL-EVENTS-001-A
- **GIVEN** a trader creates a germinal products notification, saves it and submits it
- **WHEN** the stored notification and the outbox are checked
- **THEN** the notification is stored with the category germinal products and the status submitted
- **AND** no outbox event exists for its reference number

#### Scenario: A started and cancelled amendment writes no outbox event
**ID**: SCN-GERMINAL-EVENTS-001-B
- **GIVEN** a submitted germinal products notification has an amendment started on it, which is then cancelled
- **WHEN** the stored notification and the outbox are checked
- **THEN** the notification was stored as amending and is stored again as submitted
- **AND** no outbox event exists for its reference number

#### Scenario: A copied and deleted germinal products notification writes no outbox event
**ID**: SCN-GERMINAL-EVENTS-001-C
- **GIVEN** a submitted germinal products notification is copied as new and the original is then deleted
- **WHEN** the stored notifications and the outbox are checked
- **THEN** the copy is stored as a germinal products draft and the original is stored as deleted
- **AND** no outbox event exists for either reference number

### Requirement: Each outbox event not written for a germinal products notification is logged
**ID**: REQ-GERMINAL-EVENTS-002
The system MUST log once, at INFO, each outbox event it does not write for a germinal products notification, naming the reference number, the category and the event type that was not written.

#### Scenario: Submitting a germinal products notification logs the submission event not written
**ID**: SCN-GERMINAL-EVENTS-002-A
- **GIVEN** a draft germinal products notification
- **WHEN** it is submitted
- **THEN** one INFO log line names its reference number, the category germinal products and the submission event type
