# Germinal Products Notification Dashboard Specification

## Purpose

The germinal products notifications list, served at the germinal products set's own root, where a trader starts a germinal products notification and finds the ones they have started.

## Requirements

### Requirement: The germinal products set root shows its own notification list
**ID**: REQ-GERMINAL-DASH-001
The system MUST show a signed-in trader the germinal products notification list at the germinal products set's root. The list MUST carry the caption "Dashboard", the heading "Import notification service", an introduction saying the service is for telling the authorities about germinal products being imported, a "Start a new notification" button, a "Filter notifications" search by keyword or reference, and a "Sort by" choice of four orders with an "Update sort" button, ordered by arrival with the newest first until the trader chooses otherwise. It MUST show the results count and, under the heading "Your notifications", a card for each notification giving its reference, commodity, origin, arrival at destination, consignee, consignor, status tag, date created and date submitted, with the actions its status allows: Resume, Copy as new and Delete on a draft; View, Amend, Copy as new and Delete on a submitted notification; Resume, Copy as new, Cancel amendment and Delete on one being amended. It MUST page the list with "Previous" and "Next" links that keep the chosen sort, and MUST show "You have not started any notifications in this session." when the trader has started none, "No notifications found" when a search matches none, and a banner saying the notification has been deleted straight after a deletion.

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
- **THEN** the results count reads "Showing <first> to <last> of <total> Results" for the page shown, or "Showing <item> of <total> Results" when the page holds one notification
- **AND** a "Next" link opens the next page and a "Previous" link opens the one before
- **AND** both links keep the sort order the trader chose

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

#### Scenario: A submitted notification's card offers view, amend, copy and delete
**ID**: SCN-GERMINAL-DASH-001-F
- **GIVEN** the trader has submitted a germinal products notification
- **WHEN** they open the list
- **THEN** its card shows the status tag "Submitted", its date submitted and the actions View, Amend, Copy as new and Delete

#### Scenario: A notification being amended offers resume and cancel amendment
**ID**: SCN-GERMINAL-DASH-001-G
- **GIVEN** the trader has started an amendment on a submitted germinal products notification
- **WHEN** they open the list
- **THEN** its card shows the status tag "Amend" and the actions Resume, Copy as new, Cancel amendment and Delete

#### Scenario: The list is ordered four ways, newest arrival first by default
**ID**: SCN-GERMINAL-DASH-001-H
- **GIVEN** a signed-in trader
- **WHEN** they open the list and open the "Sort by" choice
- **THEN** it offers, in order, "Arrival (newest to oldest)", "Arrival (oldest to newest)", "Date created (newest to oldest)" and "Date created (oldest to newest)"
- **AND** "Arrival (newest to oldest)" is chosen until the trader picks another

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
