# Check Your Answers Page Specification

## Purpose

**Maturity**: exploring

**Page**: notification-view

The page on which a whole high-risk plants notification is read back before submission, and read again once submitted. An amendment's check answers is titled "Check your answers". A draft and a submitted notification are titled and headed by their notification reference.

## Requirements

### Requirement: Check-your-answers numbers three sections over the answers it renders
**ID**: REQ-PLANTS-CYA-001
The system MUST group the page under three numbered section headings — About the consignment, Arrival and destination, and Addresses — showing the entered values as cards under those headings.

#### Scenario: Check-your-answers shows the three numbered sections
**ID**: SCN-PLANTS-CYA-001-A
- **GIVEN** the user has completed every section of a potato notification
- **WHEN** they view check-your-answers
- **THEN** the numbered section headings read "1. About the consignment", "2. Arrival and destination" and "3. Addresses"

#### Scenario: A fully answered notification's check-your-answers reflects entered values
**ID**: SCN-PLANTS-CYA-001-B
- **GIVEN** the user has completed every section of a notification and submitted it
- **WHEN** they view the read-only check-your-answers
- **THEN** cards show the country of origin, each commodity line's details, the arrival date, the Place of destination, identification numbers and the contact

### Requirement: Cards that do not apply to the commodity type are omitted
**ID**: REQ-PLANTS-CYA-002
The system MUST omit the consignor card for a potatoes notification, and MUST show it when the commodity type is plants for planting or wood and cut trees.

#### Scenario: A potatoes notification omits the consignor card
**ID**: SCN-PLANTS-CYA-002-A
- **GIVEN** a potatoes notification is open on check-your-answers
- **WHEN** the user reads the Addresses section
- **THEN** no "Consignor" card is shown

#### Scenario: A plants-for-planting notification shows the consignor card
**ID**: SCN-PLANTS-CYA-002-B
- **GIVEN** a plants-for-planting notification has a consignor selected
- **WHEN** the user views check-your-answers after submission
- **THEN** the "Consignor" card shows that party's name

### Requirement: The party cards show the selected party's name and address
**ID**: REQ-PLANTS-CYA-003
The system MUST show the selected party's name and address on the Place of destination, Consignor and Contact cards, reading the address one address line per line followed by the country, and MUST NOT show a telephone number or email address row on them. A copy whose telephone number or email address breaks the address book's rules MUST show that message above the Name row.

#### Scenario: Party details appear on the party cards
**ID**: SCN-PLANTS-CYA-003-A
- **GIVEN** a notification has a place of destination, a consignor and a consignment contact selected
- **WHEN** the user views check-your-answers
- **THEN** each of those cards has a "Name" row and an "Address" row, and no "Telephone number" or "Email address" row
- **AND** each card's "Address" row reads each non-empty address line on its own line, followed by the country on its own line

#### Scenario: A copy whose email breaks the address book's rules shows that message on the Name row
**ID**: SCN-PLANTS-CYA-003-B
- **GIVEN** a notification whose copied party has an email address that breaks the address book's rules
- **WHEN** the user views check-your-answers
- **THEN** that party's card shows the email message above the name, on its "Name" row

### Requirement: Anything not yet answered is shown as "Not provided"
**ID**: REQ-PLANTS-CYA-004
The system MUST show "Not provided" against any field or party role that has not yet been answered, and MUST NOT show an unanswered role as an error. A party's card shows the address copied onto the notification, which a later change to the address book does not reach, as governed by `plants/addresses`.

#### Scenario: An unanswered destination reads Not provided, with no address error, and is named as outstanding
**ID**: SCN-PLANTS-CYA-004-A
- **GIVEN** a notification whose place of destination has never been answered
- **WHEN** the user views check-your-answers
- **THEN** the destination card's rows each read "Not provided", no address error is shown against it, and the error summary names "Complete place of destination", linking to that card

### Requirement: A Change link opens the page that collects the answer, and Save and continue goes on through the journey to check your answers
**ID**: REQ-PLANTS-CYA-005
The system MUST open the page that collects an answer when the user follows its Change link, and Save and continue on it MUST go on through the journey to the next page that applies and, past the last, to check-your-answers, showing the new value. This holds on a draft and while the notification is being amended.

#### Scenario: Editing an answer via Change and saving and continuing through the journey shows the new value on check-your-answers
**ID**: SCN-PLANTS-CYA-005-A
- **GIVEN** the user is on check-your-answers
- **WHEN** they follow a Change link for country of origin, choose a different country and save and continue through the journey
- **THEN** they arrive at check-your-answers, showing the new country
- **WHEN** they follow a Change link for a commodity line, change its quantity and save and continue through the commodities list
- **THEN** they arrive at check-your-answers, showing the new quantity

### Requirement: A draft notification invites submission and offers Copy as new and a red Delete notification in its header
**ID**: REQ-PLANTS-CYA-006
The system MUST invite the user to submit a draft notification, offering a continue action under a "Now submit your notification" heading, and MUST keep "Save and return to overview" and the "Cancel and return to overview" link. It MUST offer "Copy as new" and a red "Delete notification" button in the draft's header, opening the delete page, and MUST NOT offer cancel-amendment while the notification is still a draft. How lateness is warned on a draft is governed by `plants/journey-obligations/review`.

#### Scenario: The draft view invites submission, and its header offers Copy as new and Delete notification
**ID**: SCN-PLANTS-CYA-006-A
- **GIVEN** a draft notification is open on check-your-answers
- **WHEN** the user views it
- **THEN** it invites them to continue to the declaration to submit
- **AND** the continue action is followed by "Save and return to overview"
- **AND** the "Cancel and return to overview" link stays below the buttons
- **AND** the header offers "Copy as new" then a red "Delete notification" button, neither beside the continue action
- **AND** no cancel-amendment action is offered

#### Scenario: Delete notification on a draft opens the delete page
**ID**: SCN-PLANTS-CYA-006-B
- **GIVEN** a draft notification is open on check-your-answers
- **WHEN** the user presses "Delete notification" in the header
- **THEN** the notification's delete page opens

### Requirement: Continuing from a ready draft moves on to the declaration
**ID**: REQ-PLANTS-CYA-007
The system MUST take the user from a draft notification's check-your-answers to the declaration page when they continue, once every task is ready and no continue-blocking error applies.

#### Scenario: Continuing opens the declaration
**ID**: SCN-PLANTS-CYA-007-A
- **GIVEN** a draft notification is open on check-your-answers, with every task ready
- **WHEN** the user continues
- **THEN** the declaration page opens

### Requirement: A submitted notification is read-only and offers Amend this notification, Copy as new and Delete notification in its header
**ID**: REQ-PLANTS-CYA-008
The system MUST show a submitted notification read-only, with no Change or Edit details links and no continue action. Its header MUST offer a link "Amend this notification" styled as the primary action that opens the notification's amend confirmation page, a "Copy as new" button beside it that posts from a form of its own, and a red "Delete notification" link that leads to the delete page. "Amend this notification" and "Delete notification" MUST each be a link to their own confirmation page, "Copy as new" MUST post from a form of its own carrying only what it needs, with no action inside another action's form, and all three MUST work without JavaScript. The foot MUST NOT offer Delete notification again. The view MUST NOT offer cancel-amendment. What delete does is owned by `plants/notification-lifecycle`.

#### Scenario: The submitted view is read-only and offers Amend this notification, Copy as new and Delete notification
**ID**: SCN-PLANTS-CYA-008-A
- **GIVEN** a submitted notification is open on check-your-answers
- **WHEN** the user views it
- **THEN** the status tag in the header reads "Submitted"
- **AND** no Change or Edit details links and no continue action are offered
- **AND** the header offers "Amend this notification" and "Delete notification" as links to their own confirmation pages, and "Copy as new" posting from a form of its own
- **AND** no cancel-amendment action is shown
- **AND** Delete notification is offered only in the header, and not at the foot of the view

#### Scenario: Amend this notification opens the amend confirmation page, and confirming there starts an amendment
**ID**: SCN-PLANTS-CYA-008-C
- **GIVEN** a submitted notification is open on check-your-answers
- **WHEN** the user selects "Amend this notification"
- **THEN** the amend confirmation page opens, asking "Are you sure you want to change this notification?"
- **WHEN** the user selects "Yes, continue"
- **THEN** the notification is opened for amendment and its status bar reads "Amend"

#### Scenario: A submitted notification can be deleted from check-your-answers
**ID**: SCN-PLANTS-CYA-008-B
- **GIVEN** a submitted notification is open on check-your-answers
- **WHEN** the user deletes it and confirms
- **THEN** they return to the dashboard with the notification no longer listed
- **AND** a deleted banner is shown

#### Scenario: The header actions work without JavaScript
**ID**: SCN-PLANTS-CYA-008-D
- **GIVEN** a submitted notification's view, with JavaScript off
- **WHEN** the user selects "Amend this notification" and confirms on the amend confirmation page
- **THEN** the amendment opens
- **WHEN** the user uses "Delete notification"
- **THEN** the delete confirmation page opens
- **WHEN** the user presses "Copy as new" on a draft or a submitted notification's view
- **THEN** the new draft opens at its overview

### Requirement: An amending notification offers cancel-amendment instead of delete
**ID**: REQ-PLANTS-CYA-009
While a notification is being amended, check-your-answers MUST offer "Cancel amend" only as a secondary button beside the continue action, and MUST NOT show a "Cancel amend" link in the status bar under the heading. The button MUST open the cancel-amendment confirmation. Check-your-answers MUST NOT offer delete in that state. What cancel-amendment does is owned by `plants/notification-lifecycle`.

#### Scenario: Cancel amendment is offered only while amending
**ID**: SCN-PLANTS-CYA-009-A
- **GIVEN** a notification is being amended
- **WHEN** the user views check-your-answers
- **THEN** a secondary "Cancel amend" button sits beside the continue action, before "Save and return to overview", and opens the cancel-amendment confirmation
- **AND** no "Cancel amend" link is shown in the status bar under the heading
- **AND** no delete action is offered

#### Scenario: Cancelling an amendment from check-your-answers restores the submitted answers
**ID**: SCN-PLANTS-CYA-009-B
- **GIVEN** a notification is being amended with an edited identification number
- **WHEN** the user cancels the amendment from check-your-answers and confirms
- **THEN** they return to a read-only check-your-answers showing the previously submitted answers, with nothing above its reference heading
- **AND** the discarded edit is not shown

### Requirement: A review's back link goes to the place the user came from; the submitted view's back link opens the notification list
**ID**: REQ-PLANTS-CYA-010
The system MUST return the user from the back link of a draft or amendment review to the page they saved and continued from, to Overview when they opened it from Overview or by its address, and to the dashboard when they opened it from a dashboard card. A Change link, an error-summary link or a refused Continue MUST leave that back link as it was. A submitted notification's view MUST go back to the plants notification list, and save and return MUST open Overview.

#### Scenario: Back goes to the last page Save and continue was pressed on
**ID**: SCN-PLANTS-CYA-010-A
- **GIVEN** the user selected "Save and continue" on the contact address page and reached the review of a draft
- **WHEN** they follow the back link
- **THEN** the contact address page is shown

#### Scenario: The submitted view's back link opens the notification list
**ID**: SCN-PLANTS-CYA-010-B
- **GIVEN** a submitted notification's read-only view is open
- **WHEN** the user follows the back link
- **THEN** the plants notification list is shown

#### Scenario: An amendment's review opened by its address has a back link to Overview
**ID**: SCN-PLANTS-CYA-010-C
- **GIVEN** a notification being amended, with the review opened by its address
- **WHEN** the user follows the back link from its review
- **THEN** Overview is shown

#### Scenario: The submitted view shown after an amendment is cancelled has a back link to the notification list
**ID**: SCN-PLANTS-CYA-010-D
- **GIVEN** the submitted view shown after an amendment is cancelled
- **WHEN** the user follows the back link
- **THEN** the plants notification list is shown

#### Scenario: A review opened from Overview has a back link to Overview, and save and return opens Overview
**ID**: SCN-PLANTS-CYA-010-E
- **GIVEN** the user opened the review from Overview
- **WHEN** they follow the back link, or choose save and return
- **THEN** Overview is shown

#### Scenario: A review opened from a dashboard card has a back link to the dashboard, before and after a Change link round trip
**ID**: SCN-PLANTS-CYA-010-F
- **GIVEN** the review opened by Amend on a dashboard card
- **WHEN** the user follows a Change link, follows the back link on the page it opens, and then follows the back link on the review
- **THEN** the plants notification list is shown

#### Scenario: A refused Continue keeps the review's back link
**ID**: SCN-PLANTS-CYA-010-G
- **GIVEN** a review whose Continue is refused because a contact address is missing
- **WHEN** the user follows the back link
- **THEN** the contact address page is shown

### Requirement: A draft that would be late shows a warning; a submitted late notification shows a banner
**ID**: REQ-PLANTS-CYA-011
The system MUST warn on a draft check-your-answers when submitting today would be late, quoting the commodity type's timing rule, and MUST show a late banner on the read-only view when the notification was recorded late at first submission. The timing rules and the recorded flag are governed by `plants/journey-obligations/review`.

#### Scenario: A draft that would be late shows the pre-submit warning
**ID**: SCN-PLANTS-CYA-011-A
- **GIVEN** a potato draft whose expected arrival is inside the two-day window
- **WHEN** the user views check-your-answers
- **THEN** a warning explains that submitting today will be late, quotes the potato rule, and says they can still submit it

#### Scenario: A submitted late notification shows the late banner on the read-only view
**ID**: SCN-PLANTS-CYA-011-B
- **GIVEN** a notification was submitted late
- **WHEN** the user views the read-only check-your-answers
- **THEN** a banner explains the notification was made outside the required timing
- **AND** an on-time submission shows no such banner

### Requirement: Each party card offers Change and, once an address is held, Edit details
**ID**: REQ-PLANTS-CYA-012
The system MUST offer, on a draft's consignor, place-of-destination and contact cards, a Change action that reopens the role's picker to choose a different address and, once the role holds an address, an Edit details action that opens that address's edit page and returns to check-your-answers. A card whose role is not yet answered MUST offer only Change. What editing an address changes is governed by `plants/addresses`.

#### Scenario: An answered party card offers Change and Edit details; an unanswered one only Change
**ID**: SCN-PLANTS-CYA-012-A
- **GIVEN** a draft notification whose contact address is held and whose place of destination is not yet answered
- **WHEN** the user views check-your-answers
- **THEN** the Contact card offers Change and Edit details as two separate actions, Edit details opening the contact address's edit page
- **AND** the Place of destination card offers only Change

### Requirement: An unfinished draft names every unfinished card and links to it
**ID**: REQ-PLANTS-CYA-013
The system MUST show check-your-answers for an unfinished draft under an error summary titled "There is a problem" that names each card still holding outstanding answers once, in page order, as "Complete" and the card's title, linking to that card, which MUST be marked with the same words; commodity details link to the "About the consignment" heading. It MUST keep the user on the page when they continue while any card is unfinished.

#### Scenario: Viewing an unfinished notification names each unfinished card and links to it
**ID**: SCN-PLANTS-CYA-013-A
- **GIVEN** a draft notification with one or more cards still holding outstanding answers
- **WHEN** the user views check-your-answers
- **THEN** an error summary titled "There is a problem" names each unfinished card in page order, such as "Complete arrival details" and "Complete contact"
- **AND** each entry links to the card it names, which is itself marked with the same words
- **AND** "Complete commodity details" links to the "About the consignment" heading

#### Scenario: A half-done card is named once and links to the card, not to a page
**ID**: SCN-PLANTS-CYA-013-C
- **GIVEN** a plants-for-planting draft whose arrival status is answered and whose arrival date is not
- **WHEN** the user views check-your-answers
- **THEN** the error summary names "Complete arrival details" once
- **AND** that entry links to the Arrival details card on the page

#### Scenario: Continuing from an unfinished notification is refused, keeping the user on the page
**ID**: SCN-PLANTS-CYA-013-B
- **GIVEN** a draft notification with a task still to complete is open on check-your-answers
- **WHEN** the user continues
- **THEN** they stay on check-your-answers, the error summary is shown and focus moves to it
- **AND** the declaration is not opened

### Requirement: An amendment that is not yet ready opens without an error and refuses Continue with one
**ID**: REQ-PLANTS-CYA-014
While a notification is being amended, the system MUST show check-your-answers with no error summary and no error message when it is opened, and MUST refuse Continue while any answer is incomplete or breaks its rules, keeping the user on check-your-answers, still amending and without opening the declaration, under an error summary titled "There is a problem" that names each reason and takes focus, as a draft's refused Continue does.

#### Scenario: An incomplete amendment's review opens with no error
**ID**: SCN-PLANTS-CYA-014-A
- **GIVEN** a notification being amended whose arrival date has been cleared and saved
- **WHEN** the user opens check-your-answers
- **THEN** no error summary and no error message is shown

#### Scenario: Continuing from an incomplete amendment stays on check-your-answers, naming what is missing
**ID**: SCN-PLANTS-CYA-014-B
- **GIVEN** a notification being amended whose arrival date has been cleared and saved
- **WHEN** the user continues
- **THEN** they stay on check-your-answers, under an error summary titled "There is a problem" that names the unfinished Arrival details card and takes focus
- **AND** the notification is still being amended
- **AND** the declaration is not opened

### Requirement: The place of landing and a territory of origin read back as they were offered
**ID**: REQ-PLANTS-CYA-015
The system MUST show the proposed place of landing exactly as the port was offered when it was chosen, reading "<port name> - <port code>", and MUST name a territory chosen as the country of origin "<territory> (<country>)".

#### Scenario: The place of landing row reads the option the user chose
**ID**: SCN-PLANTS-CYA-015-A
- **GIVEN** a potatoes notification with a proposed place of landing
- **WHEN** the user views check-your-answers
- **THEN** the place of landing row reads the same "<port name> - <port code>" text as the option they chose

#### Scenario: A territory of origin is named with its country
**ID**: SCN-PLANTS-CYA-015-B
- **GIVEN** a notification whose country of origin is the Canary Islands
- **WHEN** the user views check-your-answers
- **THEN** the country of origin row reads "Canary Islands (Spain)"

### Requirement: A submitted notification's read-only view is headed by its reference and status, and dated
**ID**: REQ-PLANTS-CYA-016
The system MUST head a submitted notification's read-only view with its reference number and a "Submitted" tag, with no status bar, and start the browser title with the reference before the service name. It MUST show "Date submitted: " and the UK day of submission under the header. An amendment's review MUST keep its own heading, title and status bar.

#### Scenario: The submitted view is headed by its reference with a Submitted tag and no status bar
**ID**: SCN-PLANTS-CYA-016-A
- **GIVEN** a submitted notification
- **WHEN** the user views it
- **THEN** the level-1 heading is the notification's reference number
- **AND** a green "Submitted" tag stands beside the heading
- **AND** no status bar is shown above it

#### Scenario: The submitted view and a draft's check answers are titled by their references, and an amendment keeps its title
**ID**: SCN-PLANTS-CYA-016-B
- **GIVEN** a submitted notification, a draft notification and an amendment
- **WHEN** the user views each
- **THEN** the submitted view's browser title reads "<reference> - Import notification service - GOV.UK"
- **AND** the draft's check answers is titled by its reference in the same way
- **AND** the amendment's review is headed "Check your answers" with an "Amend" status bar

#### Scenario: The date submitted is the UK day of the submission
**ID**: SCN-PLANTS-CYA-016-C
- **GIVEN** a notification submitted at 23:30 UTC on 21 July 2026
- **WHEN** the user views it
- **THEN** the header reads "Date submitted: 22 July 2026"

### Requirement: A notification's view shows its import reference numbers as text to copy
**ID**: REQ-PLANTS-CYA-017
The system MUST show, on a draft's check answers and on a submitted notification's read-only view, an "Import reference numbers" section with the warning "You must use the correct reference and code on the customs declaration or your consignment will be delayed.", a "Notification reference" row reading the reference number and a "Customs document code" row reading "C085". Both values MUST be plain text the user can select with JavaScript on or off, and the section MUST NOT show a Copy button.

#### Scenario: The section shows the warning, the reference row and the customs document code row
**ID**: SCN-PLANTS-CYA-017-A
- **GIVEN** a submitted notification
- **WHEN** the user views it
- **THEN** an "Import reference numbers" section shows the warning
- **AND** its rows are "Notification reference", reading the notification's reference number, and "Customs document code", reading "C085"

#### Scenario: The values read as text and no button shows without JavaScript
**ID**: SCN-PLANTS-CYA-017-B
- **GIVEN** a submitted notification and a browser with JavaScript off
- **WHEN** the user views it
- **THEN** the section shows the warning, the reference and "C085" as text
- **AND** the section shows no button

#### Scenario: A draft shows the warning, the notification reference and the customs document code
**ID**: SCN-PLANTS-CYA-017-C
- **GIVEN** a draft notification
- **WHEN** the user opens its check answers
- **THEN** the "Import reference numbers" section shows its warning, a "Notification reference" row and a "Customs document code" row reading "C085" as text
- **AND** the section has no Copy button

### Requirement: Opening the view of a notification that does not exist shows the standard page not found
**ID**: REQ-PLANTS-CYA-018
The system MUST show the service's standard page not found, with the same status and wording as every other journey page, when the user opens the view of a notification that does not exist.

#### Scenario: An unknown notification shows page not found
**ID**: SCN-PLANTS-CYA-018-A
- **GIVEN** a signed-in user
- **WHEN** they open the view of a notification that does not exist
- **THEN** the page not found status is returned
- **AND** the page is headed "404" and reads "Page not found"

### Requirement: A draft's check answers is headed by its reference with a Draft tag, dated by its creation, and stays editable
**ID**: REQ-PLANTS-CYA-019
The system MUST head a draft's check answers with its reference number and a "Draft" tag, with no status bar, and MUST show "Date created: " and the UK day of creation under the header. The header MUST offer "Copy as new" and a red "Delete notification" button, with no "Amend this notification". The page MUST keep its Change links and error summary, and end with a continue action.

#### Scenario: A draft's check answers is headed by its reference with a Draft tag and no status bar
**ID**: SCN-PLANTS-CYA-019-A
- **GIVEN** a draft notification
- **WHEN** the user views its check answers
- **THEN** the level-1 heading is the notification's reference number
- **AND** a blue "Draft" tag stands beside the heading
- **AND** no status bar is shown above it

#### Scenario: The date created is the UK day the notification was created
**ID**: SCN-PLANTS-CYA-019-B
- **GIVEN** a draft notification created at 23:30 UTC on 21 July 2026
- **WHEN** the user views its check answers
- **THEN** the header reads "Date created: 22 July 2026"

#### Scenario: The header offers Copy as new and Delete notification
**ID**: SCN-PLANTS-CYA-019-C
- **GIVEN** a draft notification
- **WHEN** the user views its check answers
- **THEN** the header offers "Copy as new" then a red "Delete notification" button
- **AND** the header offers no "Amend this notification"

#### Scenario: Change links, errors and Continue stay
**ID**: SCN-PLANTS-CYA-019-D
- **GIVEN** a draft notification with incomplete sections
- **WHEN** the user views its check answers
- **THEN** its cards keep their Change links
- **AND** the error summary lists each incomplete section
- **AND** the page ends with a continue action

### Requirement: Copying a notification as new is refused if it has changed since check answers was shown
**ID**: REQ-PLANTS-CYA-020
The system MUST refuse to copy a notification as new from check answers if it has changed since that page was shown — in another tab or by another user — copying nothing, and MUST return the user to check answers under a message that it has been updated since they opened it.

#### Scenario: A change made in another tab after check answers was shown sends a copy pressed there back to the page, copying nothing
**ID**: SCN-PLANTS-CYA-020-A
- **GIVEN** a notification's check answers is open
- **AND** the notification is then changed in another tab
- **WHEN** the user copies it as new from check answers
- **THEN** check answers is shown again under a message that the notification has been updated since they opened it
- **AND** no new draft is opened
