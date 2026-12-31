# Notification Lifecycle Specification

## Purpose

A notification's life from draft through submission, amendment and deletion — the statuses it moves through, what may be changed at each, and the durability of its answers.

## Requirements

### Requirement: A notification moves through a fixed lifecycle as the user acts on it
**ID**: REQ-LIFECYCLE-001
The system MUST move a notification through Draft, Submitted, Amend, and Deleted as it is created, submitted, amended, and removed, and MUST treat a repeated delete as idempotent. The state recorded as Amend MUST be shown to the user as "Amend" wherever a notification's state is displayed.

#### Scenario: A full lifecycle walk moves the notification through each status in turn
**ID**: SCN-LIFECYCLE-001-A
- **GIVEN** a new notification has just been created
- **WHEN** it is submitted, then an amendment is started on it, then that amendment is cancelled, then it is soft-deleted
- **THEN** the notification's status is Draft, then Submitted, then Amend, then Submitted again, then Deleted, at each corresponding step

#### Scenario: Deleting an already-deleted notification is idempotent
**ID**: SCN-LIFECYCLE-001-B
- **GIVEN** a notification has already been soft-deleted
- **WHEN** it is soft-deleted again
- **THEN** it remains Deleted and the repeat delete does not error

### Requirement: Copying an unchanged notification produces a new, independent draft that keeps the source's origin country, commodity, import reason, certification, means of transport and parties
**ID**: REQ-LIFECYCLE-002
The system MUST create a distinct new draft notification each time an unchanged notification is copied, of the source's submitted version, and MUST leave the original unchanged. The copy MUST keep the source's country of origin, commodity code, species and common name, main reason for import, purpose in the internal market, what the animals are certified for, means of transport to the port of entry, place of origin, consignor, consignee, importer and place of destination. The copy MUST clear whether the consignment has a region of origin code, the region of origin code, the internal reference number, the destination country, the port of exit, the exit date, the numbers of animals and packages, the animal identifiers, the permanent addresses, whether the consignment contains unweaned animals, the port of entry, the arrival date, the transport identification, the transport document reference, the countries the consignment travels through, the transporter, the documents and the CPH number. Both the source and the copy MUST remain separately listed afterwards. If the notification has changed since the user last saw it, the system MUST create no notification at all.

#### Scenario: Copying a notification twice produces two distinct drafts
**ID**: SCN-LIFECYCLE-002-A
- **GIVEN** a notification exists
- **WHEN** it is copied twice
- **THEN** two new notifications are created, each with its own reference number, both in Draft status
- **AND** the original notification is unchanged by either copy

#### Scenario: A copy shows the source's kept answers
**ID**: SCN-LIFECYCLE-002-B
- **GIVEN** a fully answered notification whose main reason for import is the internal market
- **WHEN** it is copied
- **THEN** the new draft's commodities and main import reason tasks show as Complete
- **AND** the copy shows the source's country of origin, commodity and species, main reason for import and purpose in the internal market, what the animals are certified for, means of transport to the port of entry, and parties
- **AND** both the source and the copy are listed separately afterwards

#### Scenario: A copy clears the source's other answers
**ID**: SCN-LIFECYCLE-002-C
- **GIVEN** a fully answered notification for a commodity that takes a CPH number and an unweaned animals answer, travelling to the port of entry by road
- **WHEN** it is copied
- **THEN** the new draft's origin, additional details, consignment addresses, commodity details, identification details, arrival details, transport details and upload documents tasks show as To do
- **AND** the origin page has no answer chosen for whether the consignment has a region of origin code, and a blank internal reference number
- **AND** the copy holds no region of origin code, and no animal records, so no animal identifiers and no permanent address for any animal
- **AND** the additional details page has no answer chosen for whether the consignment contains unweaned animals
- **AND** the arrival details page has a blank port of entry, arrival date, transport identification and transport document reference
- **AND** the consignment addresses page offers to add a CPH number
- **AND** its running total of animals reads 0, and its running total of packages reads 0
- **AND** the transit countries task shows as To do and opens with no country chosen

#### Scenario: Copying a notification being amended copies its submitted version
**ID**: SCN-LIFECYCLE-002-D
- **GIVEN** an amendment is open on a submitted notification, and an answer has been changed on it without resubmitting
- **WHEN** the notification is copied
- **THEN** the copy shows the submitted answer, not the changed one

#### Scenario: A notification changed since it was last seen cannot be copied
**ID**: SCN-LIFECYCLE-002-E
- **GIVEN** a notification exists
- **AND** it is then changed after the user last saw it
- **WHEN** the user then copies it
- **THEN** no new notification is created
- **AND** the original notification is unchanged

#### Scenario: A copy asks again for the destination country, port of exit or exit date its import reason needs
**ID**: SCN-LIFECYCLE-002-F
- **GIVEN** a fully answered notification whose main reason for import is transit, transhipment or onward travel, or temporary admission of horses
- **WHEN** it is copied
- **THEN** the new draft's main import reason task shows as To do
- **AND** the copy keeps the source's main reason for import
- **AND** the copy holds no destination country, port of exit or exit date

### Requirement: A draft notification's answers are recorded as they are saved, and survive being reopened
**ID**: REQ-LIFECYCLE-003
The system MUST record a notification's answers as each is saved, keeping it in a draft state until it is submitted, so that reopening an unfinished notification shows everything already entered.

#### Scenario: An unfinished notification is recorded as a draft under its own reference number
**ID**: SCN-LIFECYCLE-003-A
- **GIVEN** the user has started a notification and answered at least one section, without submitting
- **WHEN** that notification is looked up as the system holds it
- **THEN** it exists under the same reference number, still in a draft state, carrying the answers entered so far

### Requirement: A submitted notification keeps every answer entered, and reopens showing them unchanged
**ID**: REQ-LIFECYCLE-004
The system MUST keep every section's answers when a notification is submitted, and MUST show the same answers, under a Submitted status, when it is reopened.

#### Scenario: A submitted notification's answers are all kept and shown again on reopening
**ID**: SCN-LIFECYCLE-004-A
- **GIVEN** the user has completed and submitted a full notification
- **WHEN** that notification is looked up as the system holds it
- **THEN** it carries the same reference number, a submitted status, and every section's answers as entered
- **WHEN** the user then reopens that notification
- **THEN** it shows as Submitted, with the same answers

### Requirement: A submitted notification is read-only until an amendment is started
**ID**: REQ-LIFECYCLE-005
The system MUST NOT offer any way to change a submitted notification's answers until an amendment has been started on it.

#### Scenario: A submitted notification shows no change controls
**ID**: SCN-LIFECYCLE-005-A
- **GIVEN** a notification has been submitted
- **WHEN** the user views it
- **THEN** the status shown is "Submitted"
- **AND** no "Change" links are shown against any answer
- **AND** no option to cancel an amendment is shown

### Requirement: Amending a submitted notification opens its check your answers
**ID**: REQ-LIFECYCLE-006
The system MUST let the user start an amendment on a submitted notification from either the dashboard card or the notification view header's "Amend this notification", through one confirmation page titled and headed "Amend notification" that asks "Are you sure you want to change this notification?", leaving the notification Submitted until the user confirms. "Yes, continue" MUST submit the page's form, start the amendment and land on the notification's check your answers marked "Amend". "No, go back" and the page's Back link MUST both return to the notification's view with nothing changed. The amendment MUST be startable in any browser session, not only the one that submitted the notification, and the whole exchange MUST work without JavaScript.

#### Scenario: Starting an amendment opens check your answers with editing enabled
**ID**: SCN-LIFECYCLE-006-A
- **GIVEN** a submitted notification exists
- **WHEN** the user starts an amendment on it from the dashboard and confirms on the amend confirmation page
- **THEN** they land on check your answers, with the notification's status shown as "Amend"

#### Scenario: An amendment can be started in a later browser session than the one that submitted the notification
**ID**: SCN-LIFECYCLE-006-C
- **GIVEN** a notification was submitted in an earlier browser session
- **WHEN** the user signs in again, starts an amendment on it from the dashboard and confirms on the amend confirmation page
- **THEN** they land on check your answers, with the notification's status shown as "Amend" and its reference number shown

#### Scenario: A Change link on the amend review opens the page that collects that answer
**ID**: SCN-LIFECYCLE-006-E
- **GIVEN** a notification is being amended and its check your answers is shown
- **WHEN** the user follows a Change link
- **THEN** the page that collects that answer opens

#### Scenario: Choosing Amend asks for confirmation before anything changes
**ID**: SCN-LIFECYCLE-006-F
- **GIVEN** a submitted notification exists
- **WHEN** the user chooses Amend, on its dashboard card or from its notification view header
- **THEN** a page opens titled and headed "Amend notification", asking "Are you sure you want to change this notification?"
- **AND** its status strip shows the notification's reference and "Submitted"
- **AND** a Back link above the heading opens the notification's view
- **AND** nothing about the notification has changed

#### Scenario: The view header's Amend this notification opens the same confirmation page
**ID**: SCN-LIFECYCLE-006-G
- **GIVEN** a submitted notification's view is open
- **WHEN** the user selects "Amend this notification" in the header
- **THEN** the amend confirmation page opens, and the notification remains Submitted

#### Scenario: Going back from the confirmation page leaves the notification unchanged
**ID**: SCN-LIFECYCLE-006-H
- **GIVEN** the user has opened the amend confirmation page
- **WHEN** they select "No, go back"
- **THEN** they return to the notification's view, still "Submitted", with no Change links

#### Scenario: The confirmation page's Back link returns to the notification's view
**ID**: SCN-LIFECYCLE-006-I
- **GIVEN** the user has opened the amend confirmation page
- **WHEN** they select the Back link
- **THEN** they return to the notification's view

#### Scenario: Confirming without JavaScript starts the amendment, from either entry
**ID**: SCN-LIFECYCLE-006-J
- **GIVEN** JavaScript is off and a submitted notification exists
- **WHEN** the user chooses Amend, from the dashboard card or from the notification view header, and selects "Yes, continue" on the confirmation page
- **THEN** the notification shows "Amend"

#### Scenario: A refused amend changes nothing and opens the notification list
**ID**: SCN-LIFECYCLE-006-K
- **GIVEN** a notification's amend address is opened or posted to for a reference that is unknown, has been deleted, is a draft, or is already being amended
- **WHEN** the request is made
- **THEN** nothing changes
- **AND** the notification list opens, with no message

### Requirement: Resubmitting an amendment keeps the edited answers and returns the notification to Submitted
**ID**: REQ-LIFECYCLE-007
The system MUST let the user change an answer while amending, then resubmit through check-your-answers and the declaration, returning the notification to Submitted with the edited answer kept and the dashboard offering to amend it again.

#### Scenario: An edited answer survives resubmission
**ID**: SCN-LIFECYCLE-007-A
- **GIVEN** the user has started an amendment and is on check-your-answers
- **WHEN** they change an answer via its Change link and then resubmit through the declaration
- **THEN** the notification returns to Submitted, showing the edited answer
- **AND** no Change links are shown any longer
- **AND** searching the dashboard for the notification shows the option to amend it again

### Requirement: An in-progress amendment can be cancelled, discarding its edits
**ID**: REQ-LIFECYCLE-008
The system MUST let the user cancel an in-progress amendment, after confirming, restoring the notification to its previously submitted answers and status.

While amending, a status bar above each page's caption and heading MUST offer a "Cancel amend" link to that confirmation, with or without JavaScript, except on the declaration page, which shows no status bar at all; the confirmation page shows no status bar either, and nothing else above its heading.

#### Scenario: A Cancel amend option is offered while amending
**ID**: SCN-LIFECYCLE-008-A
- **GIVEN** a notification is being amended
- **WHEN** the user views Overview, check-your-answers or any question page
- **THEN** a status bar above the caption and heading shows "Amend", the reference number and "Cancel amend"

#### Scenario: Choosing to cancel asks for confirmation before discarding anything
**ID**: SCN-LIFECYCLE-008-B
- **GIVEN** a notification is being amended
- **WHEN** the user selects "Cancel amend"
- **THEN** a confirmation page opens titled, and headed, "Are you sure you want to cancel this amendment?"
- **AND** its whole content is that heading, the button "Yes, cancel amendment" and a link-styled "Go back", with no caption, status tag, reference or back link above the heading

#### Scenario: Selecting Go back keeps the amendment in progress
**ID**: SCN-LIFECYCLE-008-C
- **GIVEN** the user has opened the cancel-amendment confirmation page
- **WHEN** they select "Go back"
- **THEN** they return to the notification, still "Amend", with its edits and Change links intact

#### Scenario: Confirming the cancellation restores the submitted answers
**ID**: SCN-LIFECYCLE-008-D
- **GIVEN** the user has changed an answer while amending and then opened the cancel-amendment confirmation page
- **WHEN** they confirm the cancellation
- **THEN** the notification's view opens read only, headed by its reference with the "Submitted" tag and nothing above that heading
- **AND** the changed answer is reverted and no Change links are shown

#### Scenario: Cancel amend on a question page opens the confirmation page
**ID**: SCN-LIFECYCLE-008-E
- **GIVEN** a notification is being amended and the user is on a question page
- **WHEN** the user selects "Cancel amend" in the status bar
- **THEN** the cancel-amendment confirmation page opens
- **AND** "Go back" returns to the notification, still "Amend"

#### Scenario: Cancel amend works without JavaScript
**ID**: SCN-LIFECYCLE-008-F
- **GIVEN** JavaScript is off and the notification is being amended
- **WHEN** the user selects "Cancel amend" on a question page and confirms
- **THEN** the notification shows "Submitted" with its submitted answers restored

#### Scenario: A draft offers no Cancel amend
**ID**: SCN-LIFECYCLE-008-G
- **GIVEN** a draft notification
- **WHEN** the user views Overview or a question page
- **THEN** the status bar shows "Draft" and the reference, and no "Cancel amend"

#### Scenario: A notification nobody is amending refuses the cancel-amendment address
**ID**: SCN-LIFECYCLE-008-H
- **GIVEN** a notification is not being amended, a submitted one included
- **WHEN** the user opens the cancel-amendment confirmation page, or confirms on it
- **THEN** nothing changes
- **AND** the notification list opens, with no message

### Requirement: Trader notification reads and writes are scoped to the caller's organisation
**ID**: REQ-LIFECYCLE-009
The backend MUST persist each new notification under the `Trade-Imports-Organisation-Id` header supplied at create, MUST reject trader requests without that header, and MUST treat reads and lifecycle writes for another organisation's reference as not found (403 for fulfilment reads when the reference exists under a different owner).

#### Scenario: A copied notification belongs to the copying organisation
**ID**: SCN-LIFECYCLE-009-A
- **GIVEN** a notification owned by organisation A
- **WHEN** organisation A copies it
- **THEN** the new draft notification is owned by organisation A

#### Scenario: Another organisation cannot change a notification through trader lifecycle writes
**ID**: SCN-LIFECYCLE-009-B
- **GIVEN** organisation A owns a submitted notification
- **WHEN** organisation B attempts to amend, replace, submit, copy, cancel-amend, or soft-delete it
- **THEN** the backend responds as if the notification were not found for organisation B

#### Scenario: A trader request without an organisation header is rejected
**ID**: SCN-LIFECYCLE-009-C
- **GIVEN** a trader-facing notification endpoint
- **WHEN** the caller sends no `Trade-Imports-Organisation-Id` header
- **THEN** the backend responds with a client error that names the missing header

#### Scenario: Another organisation cannot read fulfilments for a notification it does not own
**ID**: SCN-LIFECYCLE-009-D
- **GIVEN** organisation A owns a submitted notification
- **WHEN** organisation B requests that notification's fulfilments
- **THEN** the backend responds with forbidden

#### Scenario: When fulfilment read is refused for another organisation, the frontend treats the notification as not found
**ID**: SCN-LIFECYCLE-009-E
- **GIVEN** the backend refuses a fulfilment read with forbidden because the notification belongs to another organisation
- **WHEN** the live animals frontend loads that notification for display
- **THEN** the user sees a not-found response rather than the notification's answers

#### Scenario: Another organisation cannot use document routes for a notification it does not own
**ID**: SCN-LIFECYCLE-009-F
- **GIVEN** organisation A owns a notification with upload sessions registered
- **WHEN** organisation B calls register, session lookup, or list document-upload routes for that reference
- **THEN** the backend responds as if the notification were not found for organisation B

### Requirement: Submitting records Submitted whether or not an ITAHC passed its virus scan
**ID**: REQ-LIFECYCLE-010
The system MUST record a notification as "Submitted" with the date it was submitted when it is submitted, whether or not an uploaded ITAHC passed its virus scan, and MUST return a cancelled amendment to "Submitted" with its original date submitted.

#### Scenario: A submission with no ITAHC is recorded as Submitted
**ID**: SCN-LIFECYCLE-010-A
- **GIVEN** a notification with no uploaded documents, or only a veterinary certificate
- **WHEN** the user submits it
- **THEN** its status is "Submitted"
- **AND** its date submitted is the day it was submitted

#### Scenario: A submission with an ITAHC is recorded as Submitted
**ID**: SCN-LIFECYCLE-010-B
- **GIVEN** a notification with an ITAHC uploaded and scanned clean
- **WHEN** the user submits it
- **THEN** its status is "Submitted"
- **AND** its date submitted is the day it was submitted

#### Scenario: Cancelling an amendment returns the notification to Submitted
**ID**: SCN-LIFECYCLE-010-C
- **GIVEN** a notification submitted without an ITAHC, on which an amendment has been started
- **WHEN** the user cancels the amendment
- **THEN** its status is "Submitted" again, with its original date submitted

### Requirement: The fulfilments read always says whether an amendment's answers differ from the submitted version
**ID**: REQ-LIFECYCLE-011
The backend's fulfilments read MUST always answer yes or no to whether the notification's answers differ from the submitted version, and MUST NOT leave the answer empty. Only a change to a notification answer counts as a difference: a change to the uploaded documents or the fulfilments payload MUST NOT.

#### Scenario: A draft and a submitted notification read no
**ID**: SCN-LIFECYCLE-011-A
- **GIVEN** a draft notification, or a submitted one
- **WHEN** its fulfilments are read
- **THEN** the answers are reported as not differing

#### Scenario: An amendment just started reads no
**ID**: SCN-LIFECYCLE-011-B
- **GIVEN** a notification on which an amendment has just been started
- **WHEN** its fulfilments are read
- **THEN** the answers are reported as not differing

#### Scenario: An amendment reads yes once a saved answer differs, and no once every changed answer is put back
**ID**: SCN-LIFECYCLE-011-C
- **GIVEN** a notification being amended
- **WHEN** a saved notification answer differs from the submitted version
- **THEN** the answers are reported as differing
- **AND** once every changed answer is put back, the answers are reported as not differing

#### Scenario: A notification stored with no answer recorded reads no
**ID**: SCN-LIFECYCLE-011-D
- **GIVEN** a notification stored with no record of whether its answers differ
- **WHEN** its fulfilments are read
- **THEN** the answers are reported as not differing

#### Scenario: Resubmitting or cancelling an amendment reads no
**ID**: SCN-LIFECYCLE-011-E
- **GIVEN** an amendment whose answers differ from the submitted version
- **WHEN** the user resubmits it, or cancels it
- **THEN** the answers are reported as not differing

#### Scenario: A change to the uploaded documents or the fulfilments payload alone reads no
**ID**: SCN-LIFECYCLE-011-F
- **GIVEN** a notification on which an amendment has been started
- **WHEN** only its fulfilments payload or uploaded documents change
- **THEN** the answers are reported as not differing

### Requirement: The delete confirmation page identifies the notification in a summary before asking the trader to confirm
**ID**: REQ-LIFECYCLE-012
The delete confirmation page MUST show a GOV.UK summary list of the notification's reference number, commodity, number and origin, reading "Not applicable" for a row the notification has no value for. The commodity row MUST name each commodity with its species' Latin names in brackets, comma-separated, naming a commodity reference data does not name by its commodity code and naming the per-species commodity by each species' common name. The number MUST be the notification's total number of animals. Below the summary the page MUST ask the trader to confirm, "Confirm that you want to delete this notification.", and MUST warn, "This action cannot be undone." It MUST offer a red warning button "Yes, delete" and, beside it, a plain link "No, cancel". Both that link and the page's Back link MUST leave the notification unchanged and return the trader to its view, or to the journey's first question where the notification carries no answer the trader has entered. The heading MUST be the first thing in the page's content, with no status tag, reference number or Cancel amendment control above it.

#### Scenario: The summary shows the notification's reference, commodity, number and origin
**ID**: SCN-LIFECYCLE-012-A
- **GIVEN** a notification carrying a commodity, a number of animals and a country of origin
- **WHEN** the trader opens its delete confirmation page
- **THEN** the summary list shows the reference number, the commodity, the number and the origin the notification carries

#### Scenario: A commodity reference data names is shown with its species' Latin names in brackets
**ID**: SCN-LIFECYCLE-012-B
- **GIVEN** a notification whose commodity is one reference data names
- **WHEN** the trader opens its delete confirmation page
- **THEN** the commodity row reads that name followed by its species' Latin names in brackets, comma-separated

#### Scenario: A commodity reference data does not name is shown by its code
**ID**: SCN-LIFECYCLE-012-C
- **GIVEN** a notification whose commodity is one reference data does not name
- **WHEN** the trader opens its delete confirmation page
- **THEN** the commodity row reads that commodity's code followed by its species' Latin names in brackets

#### Scenario: A commodity listed per species is shown by each species' common name
**ID**: SCN-LIFECYCLE-012-D
- **GIVEN** a notification whose commodity is other live mammals, listed per species
- **WHEN** the trader opens its delete confirmation page
- **THEN** the commodity row shows one entry per species, each named by that species' common name

#### Scenario: A row the notification has no value for reads "Not applicable"
**ID**: SCN-LIFECYCLE-012-E
- **GIVEN** a notification carrying no commodity line, no number of animals or no country of origin
- **WHEN** the trader opens its delete confirmation page
- **THEN** each such row reads "Not applicable"

#### Scenario: The page asks the trader to confirm and warns the deletion cannot be undone
**ID**: SCN-LIFECYCLE-012-F
- **GIVEN** the delete confirmation page is open
- **THEN** below the summary it reads "Confirm that you want to delete this notification." followed by "This action cannot be undone."

#### Scenario: The two controls leave the notification for the trader to confirm or go back
**ID**: SCN-LIFECYCLE-012-G
- **GIVEN** a notification carrying an answer the trader has entered, and its delete confirmation page is open
- **WHEN** the trader looks at the button group
- **THEN** a red warning button reads "Yes, delete"
- **AND** beside it a plain link reads "No, cancel"
- **AND** that link, and the page's Back link, both open the notification's view, with the notification still there

#### Scenario: For a notification carrying no answer, the way back is the journey's first question
**ID**: SCN-LIFECYCLE-012-H
- **GIVEN** a notification carries no answer the trader has entered, and its delete confirmation page is open
- **WHEN** the trader selects "No, cancel", or the page's Back link
- **THEN** the journey's first question opens, with the notification still there

#### Scenario: The heading is the first thing on the page
**ID**: SCN-LIFECYCLE-012-I
- **GIVEN** the delete confirmation page is open, for a notification in any deletable status
- **THEN** its heading is the first thing in the page's content, with no status tag, reference number or Cancel amendment control above it

### Requirement: A notification stored with no category opens, saves and submits as live animals
**ID**: REQ-LIFECYCLE-013
The system MUST open, save and submit a notification whose record holds no category in the live animals set, and MUST show "Page not found" for it through a germinal products page.

#### Scenario: A record with no category is a live animals notification
**ID**: SCN-LIFECYCLE-013-A
- **GIVEN** a notification whose record holds no category
- **WHEN** the trader opens, saves and submits it in the live animals set, and opens it through a germinal products page
- **THEN** it opens, saves and submits in the live animals set
- **AND** "Page not found" is shown through the germinal products page
