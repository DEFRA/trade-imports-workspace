# Admin Notification Management Specification

## Purpose

An operator finding and deleting notifications, and the audit trail that records every attempt.

## Requirements

### Requirement: Each journey's notifications are listed on their own page
**ID**: REQ-ADMIN-NOTIF-005
The system MUST give each journey its own notifications page, so no journey is the one an unqualified route reaches, and MUST list on each page only the notifications of that journey.

#### Scenario: A plant notification is listed on the plant notifications page
**ID**: SCN-ADMIN-NOTIF-005-A
- **GIVEN** a plant notification exists
- **WHEN** the operator opens the plant notifications page
- **THEN** that notification is listed by its reference number

### Requirement: An operator can delete a notification by typing its exact reference number
**ID**: REQ-ADMIN-NOTIF-001
The system MUST let an operator delete a notification by entering its exact reference number in the reference number field, after confirming, and MUST show a success message and remove it from the list once deleted.

#### Scenario: Deleting a submitted notification by reference number
**ID**: SCN-ADMIN-NOTIF-001-A
- **GIVEN** a submitted notification exists
- **WHEN** the operator enters its exact reference number and confirms deletion
- **THEN** a success message confirms the notification was deleted
- **AND** it no longer appears in the notification list

### Requirement: An operator can select one or more notifications by checkbox and delete them together
**ID**: REQ-ADMIN-NOTIF-002
The system MUST let an operator select notifications by checkbox and delete the selection together, after confirming, and MUST leave them untouched if the confirmation is cancelled.

#### Scenario: Deleting a checked notification
**ID**: SCN-ADMIN-NOTIF-002-A
- **GIVEN** a submitted notification exists
- **WHEN** the operator checks its checkbox, chooses to delete, and confirms
- **THEN** a success message confirms the notification was deleted
- **AND** it no longer appears in the notification list

#### Scenario: Cancelling the delete confirmation leaves the notification untouched
**ID**: SCN-ADMIN-NOTIF-002-B
- **GIVEN** the operator has checked a notification and chosen to delete it
- **WHEN** they cancel the confirmation instead of confirming
- **THEN** the notification is still shown in the list

#### Scenario: Deleting a checked plant notification
**ID**: SCN-ADMIN-NOTIF-002-C
- **GIVEN** a plant notification exists
- **WHEN** the operator checks its checkbox, chooses to delete, and confirms
- **THEN** a success message confirms the notification was deleted
- **AND** it no longer appears in the plant notification list

#### Scenario: Cancelling the delete confirmation leaves the plant notification untouched
**ID**: SCN-ADMIN-NOTIF-002-D
- **GIVEN** the operator has checked a plant notification and chosen to delete it
- **WHEN** they cancel the confirmation instead of confirming
- **THEN** the plant notification is still shown in the list

#### Scenario: Deleting every notification ticked with select all
**ID**: SCN-ADMIN-NOTIF-002-E
- **GIVEN** the operator has ticked select all on the animal notifications page
- **WHEN** they choose to delete and confirm
- **THEN** a success message confirms the notifications were deleted
- **AND** none of them appears in the notification list

### Requirement: An operator can select or clear every animal notification on a page at once
**ID**: REQ-ADMIN-NOTIF-007
The system MUST offer a select all checkbox on the animal notifications page that ticks or clears every notification listed on that page, and MUST show it as partly selected when only some of them are ticked.

#### Scenario: Ticking select all ticks every notification
**ID**: SCN-ADMIN-NOTIF-007-A
- **GIVEN** the animal notifications page lists more than one notification
- **WHEN** the operator ticks select all
- **THEN** every listed notification is ticked

#### Scenario: Ticking only some notifications shows select all as partly selected
**ID**: SCN-ADMIN-NOTIF-007-B
- **GIVEN** the animal notifications page lists more than one notification and none is ticked
- **WHEN** the operator ticks one of them
- **THEN** select all is shown as partly selected

#### Scenario: Unticking select all clears every notification
**ID**: SCN-ADMIN-NOTIF-007-C
- **GIVEN** the operator has ticked select all
- **WHEN** they untick it
- **THEN** no listed notification is ticked

### Requirement: Deleting by an unknown reference number is rejected, not silently ignored
**ID**: REQ-ADMIN-NOTIF-003
The system MUST show an error when an operator attempts to delete a reference number that does not exist.

#### Scenario: An unknown reference number is rejected with an error
**ID**: SCN-ADMIN-NOTIF-003-A
- **GIVEN** the operator enters a reference number that does not match any notification
- **WHEN** they confirm deletion
- **THEN** an error explains that there was a problem deleting the notifications

#### Scenario: An unknown plant reference number is rejected with an error
**ID**: SCN-ADMIN-NOTIF-003-B
- **GIVEN** the operator enters a plant reference number that does not match any notification
- **WHEN** they confirm deletion
- **THEN** an error explains that there was a problem deleting the notifications

### Requirement: An operator can delete every notification on a journey at once, behind a typed confirmation
**ID**: REQ-ADMIN-NOTIF-006
The system MUST let an operator delete every notification of a journey from one control, MUST offer that control only when the journey has at least one notification, MUST refuse to act until the operator has typed a fixed confirmation word, and MUST say how many notifications were deleted.

#### Scenario: Clearing every notification on a journey
**ID**: SCN-ADMIN-NOTIF-006-A
- **GIVEN** a journey has notifications
- **WHEN** the operator chooses to delete them all, types the confirmation word and confirms
- **THEN** every notification of that journey is deleted
- **AND** a success message says how many were deleted

#### Scenario: The confirmation will not act until the word is typed exactly
**ID**: SCN-ADMIN-NOTIF-006-B
- **GIVEN** the operator has opened the delete-all confirmation
- **WHEN** the confirmation field is empty or holds anything other than the confirmation word
- **THEN** the confirm control will not act

#### Scenario: Cancelling the delete-all confirmation leaves the notifications untouched
**ID**: SCN-ADMIN-NOTIF-006-C
- **GIVEN** the operator has opened the delete-all confirmation
- **WHEN** they cancel it instead of confirming
- **THEN** every notification is still shown in the list

#### Scenario: The delete-all control is not offered when there is nothing to delete
**ID**: SCN-ADMIN-NOTIF-006-D
- **GIVEN** a journey has no notifications
- **WHEN** the operator opens that journey's notifications page
- **THEN** no delete-all control is offered

#### Scenario: Clearing a journey that already has no notifications
**ID**: SCN-ADMIN-NOTIF-006-E
- **GIVEN** a journey has no notifications
- **WHEN** a clear of that journey is requested
- **THEN** it reports that no notifications were deleted

### Requirement: Every delete attempt is written to an audit trail, whether it succeeds or fails
**ID**: REQ-ADMIN-NOTIF-004
The system MUST record an audit entry for every notification-delete attempt, naming the action, its result, who performed it, and which reference numbers were involved.

#### Scenario: A successful delete is audited
**ID**: SCN-ADMIN-NOTIF-004-A
- **GIVEN** an operator has successfully deleted one notification
- **WHEN** the audit trail is checked
- **THEN** it holds one entry recording a successful notification-delete action, naming that operator and that reference number

#### Scenario: A failed delete is also audited
**ID**: SCN-ADMIN-NOTIF-004-B
- **GIVEN** an operator has attempted to delete an unknown reference number
- **WHEN** the audit trail is checked
- **THEN** it holds one entry recording a failed notification-delete action, naming that operator and the attempted reference number

#### Scenario: Deleting several notifications together is audited once
**ID**: SCN-ADMIN-NOTIF-004-D
- **GIVEN** an operator has successfully deleted several notifications together
- **WHEN** the audit trail is checked
- **THEN** it holds one entry recording a successful notification-delete action, naming that operator and every deleted reference number

#### Scenario: Clearing every notification is audited by its count, not by reference
**ID**: SCN-ADMIN-NOTIF-004-C
- **GIVEN** an operator has cleared every notification of a journey
- **WHEN** the audit trail is checked
- **THEN** it holds one entry recording a successful delete-all action, naming that operator and how many notifications were deleted
- **AND** that entry names no reference numbers
