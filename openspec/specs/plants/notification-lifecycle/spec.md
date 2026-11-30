# Notification Lifecycle Specification

## Purpose

A high-risk plants notification's life from draft through submission, amendment and deletion — the statuses it moves through, what may be changed at each, and the durability of its answers.

## Requirements

### Requirement: A notification moves through a fixed lifecycle as the user acts on it
**ID**: REQ-PLANTS-LIFECYCLE-001
The system MUST move a notification through Draft, Submitted, Amend, and Deleted as it is created, submitted, amended, and removed. The state recorded as Amend MUST be shown to the user as "Amend" wherever a notification's state is displayed.

#### Scenario: A full lifecycle walk moves the notification through each status in turn
**ID**: SCN-PLANTS-LIFECYCLE-001-A
- **GIVEN** a new notification has just been created
- **WHEN** it is submitted, then an amendment is started on it, then that amendment is cancelled, then it is soft-deleted
- **THEN** the notification's status is Draft, then Submitted, then Amend, then Submitted again, then Deleted, at each corresponding step

### Requirement: A draft notification's answers are recorded as they are saved, and survive being reopened
**ID**: REQ-PLANTS-LIFECYCLE-002
The system MUST record a notification's answers as each is saved, keeping it in a draft state until it is submitted, so that reopening an unfinished notification shows everything already entered.

#### Scenario: An unfinished notification is recorded as a draft under its own reference number
**ID**: SCN-PLANTS-LIFECYCLE-002-A
- **GIVEN** the user has started a notification and answered at least one section, without submitting
- **WHEN** that notification is looked up as the system holds it
- **THEN** it exists under the same reference number, still in a draft state, carrying the answers entered so far

### Requirement: A submitted notification keeps every answer entered, and reopens showing them unchanged
**ID**: REQ-PLANTS-LIFECYCLE-003
The system MUST keep every section's answers when a notification is submitted, and MUST show the same answers, under a Submitted status, when it is reopened.

#### Scenario: A submitted notification's answers are all kept and shown again on reopening
**ID**: SCN-PLANTS-LIFECYCLE-003-A
- **GIVEN** the user has completed and submitted a full notification
- **WHEN** that notification is looked up as the system holds it
- **THEN** it carries the same reference number, a submitted status, and every section's answers as entered
- **WHEN** the user then reopens that notification
- **THEN** it shows as Submitted, with the same answers

### Requirement: A submitted notification is read-only until an amendment is started
**ID**: REQ-PLANTS-LIFECYCLE-004
The system MUST NOT offer any way to change a submitted notification's answers until an amendment has been started on it.

#### Scenario: A submitted notification shows no change controls
**ID**: SCN-PLANTS-LIFECYCLE-004-A
- **GIVEN** a notification has been submitted
- **WHEN** the user views it
- **THEN** the status shown is "Submitted"
- **AND** no "Change" links are shown against any answer
- **AND** no option to cancel an amendment is shown

### Requirement: Amending a submitted notification opens its check your answers
**ID**: REQ-PLANTS-LIFECYCLE-005
The system MUST let the user start an amendment on a submitted notification from either the dashboard card or the notification view header's "Amend this notification", through one confirmation page titled and headed "Amend notification" that asks "Are you sure you want to change this notification?", leaving the notification Submitted until the user confirms. "Yes, continue" MUST submit the page's form, start the amendment and land on the notification's check your answers marked "Amend". "No, go back" and the page's Back link MUST both return to the notification's view with nothing changed. The amendment MUST be startable in any browser session, not only the one that submitted the notification, and the whole exchange MUST work without JavaScript.

#### Scenario: Starting an amendment opens check your answers with editing enabled
**ID**: SCN-PLANTS-LIFECYCLE-005-A
- **GIVEN** a submitted notification exists
- **WHEN** the user starts an amendment on it from the dashboard and confirms on the amend confirmation page
- **THEN** they land on check your answers, with the notification's status shown as "Amend"

#### Scenario: An amendment can be started in a later browser session than the one that submitted the notification
**ID**: SCN-PLANTS-LIFECYCLE-005-C
- **GIVEN** a notification was submitted in an earlier browser session
- **WHEN** the user signs in again, starts an amendment on it from the dashboard and confirms on the amend confirmation page
- **THEN** they land on check your answers, with the notification's status shown as "Amend" and its reference number shown

#### Scenario: Choosing Amend asks for confirmation before anything changes
**ID**: SCN-PLANTS-LIFECYCLE-005-E
- **GIVEN** a submitted notification exists
- **WHEN** the user chooses Amend, on its dashboard card or from its notification view header
- **THEN** a page opens titled and headed "Amend notification", asking "Are you sure you want to change this notification?"
- **AND** its status strip shows the notification's reference and "Submitted"
- **AND** a Back link above the heading opens the notification's view
- **AND** nothing about the notification has changed

#### Scenario: The view header's Amend this notification opens the same confirmation page
**ID**: SCN-PLANTS-LIFECYCLE-005-F
- **GIVEN** a submitted notification's view is open
- **WHEN** the user selects "Amend this notification" in the header
- **THEN** the amend confirmation page opens, and the notification remains Submitted

#### Scenario: Going back from the confirmation page leaves the notification unchanged
**ID**: SCN-PLANTS-LIFECYCLE-005-G
- **GIVEN** the user has opened the amend confirmation page
- **WHEN** they select "No, go back"
- **THEN** they return to the notification's view, still "Submitted", with no Change links

#### Scenario: The confirmation page's Back link returns to the notification's view
**ID**: SCN-PLANTS-LIFECYCLE-005-H
- **GIVEN** the user has opened the amend confirmation page
- **WHEN** they select the Back link
- **THEN** they return to the notification's view

#### Scenario: Confirming without JavaScript starts the amendment, from either entry
**ID**: SCN-PLANTS-LIFECYCLE-005-I
- **GIVEN** JavaScript is off and a submitted notification exists
- **WHEN** the user chooses Amend, from the dashboard card or from the notification view header, and selects "Yes, continue" on the confirmation page
- **THEN** the notification shows "Amend"

#### Scenario: A refused amend changes nothing and opens the notification list
**ID**: SCN-PLANTS-LIFECYCLE-005-J
- **GIVEN** a notification's amend address is opened or posted to for a reference that is unknown, has been deleted, is a draft, or is already being amended
- **WHEN** the request is made
- **THEN** nothing changes
- **AND** the notification list opens, with no message

### Requirement: Resubmitting an amendment keeps the edited answers and returns the notification to Submitted
**ID**: REQ-PLANTS-LIFECYCLE-006
The system MUST let the user change an answer while amending, then resubmit through check-your-answers and the declaration, returning the notification to Submitted with the edited answer kept and the dashboard offering to amend it again.

#### Scenario: An edited answer survives resubmission
**ID**: SCN-PLANTS-LIFECYCLE-006-A
- **GIVEN** the user has started an amendment and is on check-your-answers
- **WHEN** they change an answer via its Change link and then resubmit through the declaration
- **THEN** the notification returns to Submitted, showing the edited answer
- **AND** no Change links are shown any longer
- **AND** searching the dashboard for the notification shows the option to amend it again

### Requirement: An in-progress amendment can be cancelled, discarding its edits
**ID**: REQ-PLANTS-LIFECYCLE-007
The system MUST let the user cancel an in-progress amendment, after confirming, restoring the notification to its previously submitted answers and status.

While amending, a status bar above each page's caption and heading MUST offer a "Cancel amend" link to that confirmation, with or without JavaScript, except on check-your-answers, which offers a "Cancel amend" button beside Continue instead, and on the declaration page, which shows no status bar at all; the confirmation page shows no status bar either, and nothing else above its heading.

#### Scenario: A Cancel amend option is offered while amending
**ID**: SCN-PLANTS-LIFECYCLE-007-A
- **GIVEN** a notification is being amended
- **WHEN** the user views it on the dashboard, Overview, check-your-answers or any question page
- **THEN** the dashboard shows a "Cancel amendment" action alongside its "Amend" status
- **AND** on Overview and any question page a status bar above the caption and heading shows "Amend", the reference number and "Cancel amend"
- **AND** check-your-answers shows a secondary "Cancel amend" button beside Continue

#### Scenario: Choosing to cancel asks for confirmation before discarding anything
**ID**: SCN-PLANTS-LIFECYCLE-007-B
- **GIVEN** a notification is being amended
- **WHEN** the user selects "Cancel amendment" or "Cancel amend"
- **THEN** a confirmation page opens titled, and headed, "Are you sure you want to cancel this amendment?"
- **AND** its whole content is that heading, the button "Yes, cancel amendment" and a link-styled "Go back", with no caption, status tag, reference or back link above the heading

#### Scenario: Selecting Go back keeps the amendment in progress
**ID**: SCN-PLANTS-LIFECYCLE-007-C
- **GIVEN** the user has opened the cancel-amendment confirmation page
- **WHEN** they select "Go back"
- **THEN** they return to the notification, still "Amend", with its edits intact

#### Scenario: Confirming the cancellation restores the submitted answers
**ID**: SCN-PLANTS-LIFECYCLE-007-D
- **GIVEN** the user has changed an answer while amending and then opened the cancel-amendment confirmation page
- **WHEN** they confirm the cancellation
- **THEN** the notification's view opens read only, headed by its reference with the "Submitted" tag and nothing above that heading
- **AND** the changed answer is reverted and no Change links are shown

#### Scenario: Cancel amend on a question page opens the confirmation page
**ID**: SCN-PLANTS-LIFECYCLE-007-E
- **GIVEN** a notification is being amended and the user is on a question page
- **WHEN** the user selects "Cancel amend" in the status bar
- **THEN** the cancel-amendment confirmation page opens
- **AND** "Go back" returns to the notification, still "Amend"

#### Scenario: Cancel amend works without JavaScript
**ID**: SCN-PLANTS-LIFECYCLE-007-F
- **GIVEN** JavaScript is off and the notification is being amended
- **WHEN** the user selects "Cancel amend" on a question page and confirms
- **THEN** the notification shows "Submitted" with its submitted answers restored

#### Scenario: A draft offers no Cancel amend
**ID**: SCN-PLANTS-LIFECYCLE-007-G
- **GIVEN** a draft notification
- **WHEN** the user views Overview or a question page
- **THEN** the status bar shows "Draft" and the reference, and no "Cancel amend"

#### Scenario: A notification nobody is amending refuses the cancel-amendment address
**ID**: SCN-PLANTS-LIFECYCLE-007-H
- **GIVEN** a notification is not being amended, a submitted one included
- **WHEN** the user opens the cancel-amendment confirmation page, or confirms on it
- **THEN** nothing changes
- **AND** the notification list opens, with no message

### Requirement: A draft, submitted or amending notification can be deleted after confirmation
**ID**: REQ-PLANTS-LIFECYCLE-008
The system MUST let the user delete a draft from the dashboard or from its check-your-answers, a submitted notification from its check-your-answers read-only view or from its dashboard card, and an amending notification from its dashboard card, each after confirming, removing it from the dashboard listing. While an amendment is in progress, check-your-answers MUST NOT offer delete. The delete confirmation page MUST show a GOV.UK summary list of the notification's reference number, its commodity (the distinct categories its lines carry), its quantity and its country of origin, reading "Not applicable" for a row the notification has no value for. Below the summary the page MUST ask the trader to confirm, "Confirm that you want to delete this notification.", and MUST warn, "This action cannot be undone." It MUST offer a red warning button "Yes, delete" and, beside it, a plain link "No, cancel". Both that link and the page's Back link MUST leave the notification unchanged and return the trader to its view, or to the journey's first question where the notification carries no answer the trader has entered. The heading MUST be the first thing in the page's content, with no status tag, reference number or Cancel amendment control above it.

#### Scenario: Deleting a draft removes it from the dashboard
**ID**: SCN-PLANTS-LIFECYCLE-008-A
- **GIVEN** a draft notification exists
- **WHEN** the user confirms its deletion from the dashboard
- **THEN** a message confirms the notification has been deleted
- **AND** searching the dashboard for its reference number shows no card

#### Scenario: Deleting a submitted notification removes it from the dashboard
**ID**: SCN-PLANTS-LIFECYCLE-008-B
- **GIVEN** a submitted notification is open on check-your-answers
- **WHEN** the user confirms its deletion
- **THEN** they return to the dashboard with a deletion confirmation
- **AND** searching for its reference number shows no card

#### Scenario: An amendment's check answers offers no delete
**ID**: SCN-PLANTS-LIFECYCLE-008-D
- **GIVEN** a notification is being amended
- **WHEN** the user views it on check-your-answers
- **THEN** no "Delete notification" is offered

#### Scenario: A draft's check answers opens the delete confirmation
**ID**: SCN-PLANTS-LIFECYCLE-008-E
- **GIVEN** a draft notification is open on check-your-answers
- **WHEN** the user chooses "Delete notification"
- **THEN** the delete confirmation opens

#### Scenario: The summary shows the notification's reference, commodity, quantity and origin
**ID**: SCN-PLANTS-LIFECYCLE-008-F
- **GIVEN** a notification carrying a commodity line, a quantity and a country of origin
- **WHEN** the trader opens its delete confirmation page
- **THEN** the summary list shows the reference number, the distinct categories its lines carry, the quantity and the origin the notification carries

#### Scenario: A row the notification has no value for reads "Not applicable"
**ID**: SCN-PLANTS-LIFECYCLE-008-G
- **GIVEN** a notification carrying no commodity line, no quantity or no country of origin
- **WHEN** the trader opens its delete confirmation page
- **THEN** each such row reads "Not applicable"

#### Scenario: The page asks the trader to confirm and warns the deletion cannot be undone
**ID**: SCN-PLANTS-LIFECYCLE-008-H
- **GIVEN** the delete confirmation page is open
- **THEN** below the summary it reads "Confirm that you want to delete this notification." followed by "This action cannot be undone."

#### Scenario: The two controls leave the notification for the trader to confirm or go back
**ID**: SCN-PLANTS-LIFECYCLE-008-I
- **GIVEN** a notification carrying an answer the trader has entered, and its delete confirmation page is open
- **WHEN** the trader looks at the button group
- **THEN** a red warning button reads "Yes, delete"
- **AND** beside it a plain link reads "No, cancel"
- **AND** that link, and the page's Back link, both open the notification's view, with the notification still there

#### Scenario: For a notification carrying no answer, the way back is the commodity-type question
**ID**: SCN-PLANTS-LIFECYCLE-008-J
- **GIVEN** a notification carries no answer the trader has entered, and its delete confirmation page is open
- **WHEN** the trader selects "No, cancel", or the page's Back link
- **THEN** the commodity-type question opens, with the notification still there

#### Scenario: The heading is the first thing on the page
**ID**: SCN-PLANTS-LIFECYCLE-008-K
- **GIVEN** the delete confirmation page is open, for a notification in any deletable status
- **THEN** its heading is the first thing in the page's content, with no status tag, reference number or Cancel amendment control above it

#### Scenario: Deleting a notification being amended removes it from the dashboard
**ID**: SCN-PLANTS-LIFECYCLE-008-L
- **GIVEN** an amendment is in progress on a submitted notification
- **WHEN** the user confirms its deletion from its dashboard card
- **THEN** a message confirms the notification has been deleted
- **AND** searching the dashboard for its reference number shows no card

### Requirement: Trader notification reads and writes are scoped to the caller's organisation
**ID**: REQ-PLANTS-LIFECYCLE-009
The plants backend MUST persist each new notification under the `Trade-Imports-Organisation-Id` header supplied at create, MUST reject trader requests without that header, and MUST treat reads and lifecycle writes for another organisation's reference as not found (403 for fulfilment reads when the reference exists under a different owner).

#### Scenario: A copied notification belongs to the copying organisation
**ID**: SCN-PLANTS-LIFECYCLE-009-A
- **GIVEN** a notification owned by organisation A
- **WHEN** organisation A copies it
- **THEN** the new draft notification is owned by organisation A

#### Scenario: Another organisation cannot change a notification through trader lifecycle writes
**ID**: SCN-PLANTS-LIFECYCLE-009-B
- **GIVEN** organisation A owns a submitted notification
- **WHEN** organisation B attempts to amend, replace, submit, copy, cancel-amend, or soft-delete it
- **THEN** the backend responds as if the notification were not found for organisation B

#### Scenario: A trader request without an organisation header is rejected
**ID**: SCN-PLANTS-LIFECYCLE-009-C
- **GIVEN** a trader-facing notification endpoint
- **WHEN** the caller sends no `Trade-Imports-Organisation-Id` header
- **THEN** the backend responds with a client error that names the missing header

#### Scenario: Another organisation cannot read fulfilments for a notification it does not own
**ID**: SCN-PLANTS-LIFECYCLE-009-D
- **GIVEN** organisation A owns a submitted notification
- **WHEN** organisation B requests that notification's fulfilments
- **THEN** the backend responds with forbidden

### Requirement: Copying a notification produces a new, independent draft
**ID**: REQ-PLANTS-LIFECYCLE-010
The system MUST create a distinct new draft notification when the user copies a notification from its view, and MUST leave the source unchanged. Both the source and the copy MUST remain separately listed afterwards.

#### Scenario: Copying a notification from its view creates a separate draft
**ID**: SCN-PLANTS-LIFECYCLE-010-A
- **GIVEN** a submitted plants notification
- **WHEN** the trader copies it from its view
- **THEN** a new draft notification exists under its own reference number
- **AND** the source notification is unchanged
- **AND** both the source and the copy are listed separately afterwards
