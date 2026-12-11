# Delete Document Page Specification

## Purpose

**Maturity**: detailing

Asks the user to confirm before a document is removed from a germinal products notification, showing the document so they can check it is the right one. Reached only from a document's "Remove" link on `germinal-products/journey-pages/upload-documents`. The page is titled "Delete this document?".

## Requirements

### Requirement: The page asks whether to delete the document and shows what will be deleted
**ID**: REQ-GERMINAL-DEL-DOC-001
The system MUST head the page "Delete this document?", title the browser tab "Delete this document? - Import notification service - GOV.UK", show the inset text "This will remove the document from this notification." below the heading, and show a summary list of "Document reference", "Document type", "Date of issue" and "File", in that order and with no change links. Where the document was saved with no date of issue, the "Date of issue" row MUST read "Not applicable". Below the summary list the page MUST say "This action cannot be undone.", then show a red warning button "Yes, delete" with a "No, cancel" link beside it. The page MUST sit in the two-thirds column journey layout under the Alpha phase banner, with no caption above the heading and no notification status block.

#### Scenario: The page shows the document being deleted
**ID**: SCN-GERMINAL-DEL-DOC-001-A
- **GIVEN** a germinal products notification holds a document with the reference "ITAHC-001", the type "ITAHC (Intra Trade Animal Health Certificate)", the date of issue 3 April 2026 and an attached file
- **WHEN** the user follows that document's "Remove" link
- **THEN** the page is headed "Delete this document?" and titled "Delete this document? - Import notification service - GOV.UK"
- **AND** the inset text "This will remove the document from this notification." is shown below the heading
- **AND** the summary list shows "Document reference" with "ITAHC-001", "Document type" with the type's name, "Date of issue" as "3/4/2026" and "File" with the attached file's name, in that order and with no change links
- **AND** below the summary list the page says "This action cannot be undone." and shows a red "Yes, delete" button with a "No, cancel" link beside it
- **AND** the content sits in the two-thirds column with no caption above the heading and no notification status block

#### Scenario: A document saved with no date of issue shows Not applicable
**ID**: SCN-GERMINAL-DEL-DOC-001-B
- **GIVEN** a germinal products notification holds a document saved with no date of issue
- **WHEN** the user opens that document's "Delete this document?" page
- **THEN** the "Date of issue" row reads "Not applicable"

### Requirement: Cancelling leaves the document listed
**ID**: REQ-GERMINAL-DEL-DOC-002
The system MUST return the user to Upload documents, with the document still listed and an empty add form, when they choose "No, cancel" or the Back link, including when they had typed a document reference into the add form before following "Remove".

#### Scenario: No, cancel and Back return to the documents page with the document listed
**ID**: SCN-GERMINAL-DEL-DOC-002-A
- **GIVEN** the user typed a document reference into the add form and then followed a listed document's "Remove" link
- **WHEN** they choose "No, cancel", or follow the Back link
- **THEN** Upload documents is shown with the same documents listed as before
- **AND** the add form is empty

### Requirement: Confirming deletes the document and its uploaded file
**ID**: REQ-GERMINAL-DEL-DOC-003
The system MUST remove the document and its uploaded file when the user chooses "Yes, delete", and return them to Upload documents with an empty add form and no success banner. Where the notification holds no such document, the system MUST show Upload documents instead of the page. Where the document was already deleted in another browser tab, choosing "Yes, delete" MUST return the user to Upload documents with the remaining documents listed and no error. Where the notification was changed elsewhere after the page was shown, choosing "Yes, delete" MUST delete neither the document nor its uploaded file, and MUST return the user to Upload documents with the "The notification has been updated" message.

#### Scenario: Yes, delete removes the document for good
**ID**: SCN-GERMINAL-DEL-DOC-003-A
- **GIVEN** a germinal products notification holds one document and the user is on its "Delete this document?" page
- **WHEN** they choose "Yes, delete"
- **THEN** Upload documents is shown with no success banner and an empty add form
- **AND** the document is not listed, including after the page is reloaded
- **AND** the "View file" address the document had no longer serves the file
- **AND** the File upload card shows no table and no message after its "Save and add another" button

#### Scenario: A document the notification does not hold shows Upload documents
**ID**: SCN-GERMINAL-DEL-DOC-003-B
- **GIVEN** a document has been deleted from the notification
- **WHEN** the user opens that document's "Delete this document?" page
- **THEN** Upload documents is shown

#### Scenario: A document already deleted in another tab returns to Upload documents without an error
**ID**: SCN-GERMINAL-DEL-DOC-003-C
- **GIVEN** the user is on a document's "Delete this document?" page, and the document has since been deleted in another browser tab
- **WHEN** they choose "Yes, delete"
- **THEN** Upload documents is shown with the remaining documents listed
- **AND** no error is shown

#### Scenario: A delete posted after the notification changed elsewhere keeps the document and says so
**ID**: SCN-GERMINAL-DEL-DOC-003-D
- **GIVEN** the user is on a document's "Delete this document?" page, and the notification has since been changed in another browser tab
- **WHEN** they choose "Yes, delete"
- **THEN** Upload documents is shown with the message "The notification has been updated"
- **AND** the document is still listed, and its uploaded file is still held

### Requirement: Every way back leaves Upload documents going back to where the user came from
**ID**: REQ-GERMINAL-DEL-DOC-004
The system MUST keep where the user opened Upload documents from. Whether the user chooses "No, cancel", follows the Back link or chooses "Yes, delete", the Upload documents page they return to MUST have a Back link to the overview when they opened it from the overview, and to the review when they opened it from a review Change link.

#### Scenario: Opened from the overview, every way back keeps the overview as Back
**ID**: SCN-GERMINAL-DEL-DOC-004-A
- **GIVEN** the user opened Upload documents from the overview and followed a document's "Remove" link
- **WHEN** they choose "No, cancel", follow the Back link or choose "Yes, delete"
- **THEN** Upload documents is shown with a Back link to the overview

#### Scenario: Opened from a review Change link, every way back keeps the review as Back
**ID**: SCN-GERMINAL-DEL-DOC-004-B
- **GIVEN** the user opened Upload documents from a Change link on the review and followed a document's "Remove" link
- **WHEN** they choose "No, cancel", follow the Back link or choose "Yes, delete"
- **THEN** Upload documents is shown with a Back link to the review

### Requirement: The page works without JavaScript
**ID**: REQ-GERMINAL-DEL-DOC-005
The system MUST let a user with JavaScript turned off open the page from a document's "Remove" link and remove the document with "Yes, delete", returning to Upload documents.

#### Scenario: With JavaScript off, Remove and Yes, delete remove the document
**ID**: SCN-GERMINAL-DEL-DOC-005-A
- **GIVEN** JavaScript is turned off and a germinal products notification holds a document
- **WHEN** the user follows the document's "Remove" link and chooses "Yes, delete"
- **THEN** Upload documents is shown without that document

### Requirement: A delete without the page's request-forgery token is refused
**ID**: REQ-GERMINAL-DEL-DOC-006
The system MUST refuse a "Yes, delete" post that does not carry the page's request-forgery token, and MUST leave the document listed on Upload documents.

#### Scenario: A post without the token is refused
**ID**: SCN-GERMINAL-DEL-DOC-006-A
- **GIVEN** a germinal products notification holds a document
- **WHEN** a "Yes, delete" post for that document arrives without the page's request-forgery token
- **THEN** the post is refused
- **AND** the document is still listed on Upload documents

### Requirement: The page has no serious or critical accessibility violations
**ID**: REQ-GERMINAL-DEL-DOC-007
The system MUST show the page with no serious or critical accessibility violations against WCAG 2.2 AA as it opens.

#### Scenario: The page opens with no serious or critical accessibility violations
**ID**: SCN-GERMINAL-DEL-DOC-007-A
- **GIVEN** a germinal products notification holds a document
- **WHEN** the user opens that document's "Delete this document?" page
- **THEN** it has no serious or critical accessibility violations against WCAG 2.2 AA
