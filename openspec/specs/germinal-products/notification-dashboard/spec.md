# Germinal Products Notification Dashboard Specification

## Purpose

The germinal products notifications list, served at the germinal products set's own root, where a trader starts a germinal products notification and finds the ones they have started.

## Requirements

### Requirement: The germinal products set root shows its own notification list
**ID**: REQ-GERMINAL-DASH-001
The system MUST show a signed-in trader the germinal products notification list at the germinal products set's root, with the caption "Dashboard", a heading and an introduction naming germinal products, a start button, a search by keyword or reference, a sort with an "Update sort" button, the results count, a summary card for each notification with its facts, status tag and status-driven actions, "Previous" and "Next" paging, the empty-list text and the deletion banner, each as the live animals list has it.

#### Scenario: The list shows its parts and names germinal products in its introduction
**ID**: SCN-GERMINAL-DASH-001-A
- **GIVEN** a signed-in trader
- **WHEN** they open the germinal products set's root
- **THEN** the list shows the caption "Dashboard", its heading, an introduction naming germinal products, the start button, the search, the sort and its "Update sort" button

#### Scenario: A notification card shows its facts, status and actions
**ID**: SCN-GERMINAL-DASH-001-B
- **GIVEN** the trader has started a germinal products draft
- **WHEN** they open the list
- **THEN** the draft's card shows its reference, its status tag "Draft" and the actions Resume, Copy as new and Delete

#### Scenario: Results are counted, paged and sorted
**ID**: SCN-GERMINAL-DASH-001-C
- **GIVEN** the trader has more notifications than one page holds
- **WHEN** they open the list and move between pages or change the sort
- **THEN** the results count, the "Previous" and "Next" links and the sort order follow as they do on the live animals list

#### Scenario: A search with no match and an empty list say so
**ID**: SCN-GERMINAL-DASH-001-D
- **GIVEN** the trader has started no notifications, or searches for a reference that matches none
- **WHEN** the list is shown
- **THEN** it shows the empty-list text, or "No notifications found" for the search

#### Scenario: The deletion banner follows a deletion
**ID**: SCN-GERMINAL-DASH-001-E
- **GIVEN** the trader has just deleted a notification
- **WHEN** the list is shown
- **THEN** a banner says the notification has been deleted

### Requirement: The start button starts a germinal products notification
**ID**: REQ-GERMINAL-DASH-002
The system MUST start a germinal products notification in the germinal products set when the start button is pressed, and take the trader to the origin of the import page.

#### Scenario: The start button opens the germinal products origin page
**ID**: SCN-GERMINAL-DASH-002-A
- **GIVEN** the trader is on the germinal products list
- **WHEN** they press the start button
- **THEN** a germinal products notification is started and the origin of the import page is shown

### Requirement: Each list shows only its own category's notifications
**ID**: REQ-GERMINAL-DASH-003
The system MUST show only germinal products notifications on the germinal products list, and MUST keep them off the live animals list. A notification stored with no category is shown on the live animals list and not on the germinal products list.

#### Scenario: A germinal products notification reaches only the germinal products list
**ID**: SCN-GERMINAL-DASH-003-A
- **GIVEN** the trader has started a germinal products notification and a live animals notification
- **WHEN** they search each list for each reference
- **THEN** each list finds its own notification and none finds the other's

#### Scenario: A notification with no category is on the live animals list only
**ID**: SCN-GERMINAL-DASH-003-B
- **GIVEN** a notification is stored with no category
- **WHEN** the trader views the live animals list and the germinal products list
- **THEN** the live animals list shows it and the germinal products list does not
