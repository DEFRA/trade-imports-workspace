# Germinal Products Upload Documents Page Specification

## Purpose

**Maturity**: detailing

**Page**: accompanying-documents

The documents a trader attaches to a germinal products notification: the guidance on what to attach, adding a document with its reference, type, date of issue and file, the limits on file size, file type and number of files, virus scanning, viewing documents, removing a document, and keeping documents, and where each save button and the back link lead. The page is titled "Upload documents" under the section caption "Documents", and a germinal products notification's documents are never listed on, or opened through, a live animals notification.

## Requirements

### Requirement: The page asks the four document fields in a File upload card
**ID**: REQ-GERMINAL-DOCS-001
The system MUST show the caption "Documents", the fields Document reference, Document type, Date of issue and Attachment in that order inside a "File upload" card with a "Save and add another" button, and the buttons "Save and continue", "Save and return to overview" and "Cancel and return to overview" at the foot of the page.

#### Scenario: The page holds the four fields and the foot buttons
**ID**: SCN-GERMINAL-DOCS-001-A
- **GIVEN** the trader has opened the Upload documents task of a germinal products notification
- **WHEN** the page loads
- **THEN** it shows the caption "Documents" and the four fields in order inside the "File upload" card with "Save and add another"
- **AND** "Save and continue", "Save and return to overview" and "Cancel and return to overview" end the page

### Requirement: The Document type list offers thirteen types
**ID**: REQ-GERMINAL-DOCS-002
The system MUST offer "Select one" and then, in this order, "ITAHC (Intra Trade Animal Health Certificate)", "Other veterinary certificate / veterinary declaration", "Self-declaration", "Journey log", "Import permit / authorisation", "CITES permit/certificate", "Air waybill", "Sea waybill", "Rail waybill", "Bill of lading", "Commercial invoice", "Packing list / species list" and "Other supporting documents".

#### Scenario: The list offers the thirteen types in order
**ID**: SCN-GERMINAL-DOCS-002-A
- **GIVEN** the Upload documents page of a germinal products notification
- **WHEN** the trader opens the Document type list
- **THEN** it offers "Select one" followed by the thirteen types in the order given

### Requirement: The Attachment hint states the file rules
**ID**: REQ-GERMINAL-DOCS-003
The system MUST word the Attachment hint "Your file must be:" followed by "files that are smaller than 50MB", "PDF, DOC, DOCX, JPEG, JPG, PNG, XLS or XLSX", "up to a maximum of 15 files" and "ZIP files are not allowed for security reasons".

#### Scenario: The hint lists the four rules
**ID**: SCN-GERMINAL-DOCS-003-A
- **GIVEN** the Upload documents page of a germinal products notification
- **WHEN** the page loads
- **THEN** the Attachment hint reads "Your file must be:" with the four bullets given

### Requirement: An added document is scanned, listed, kept and downloadable
**ID**: REQ-GERMINAL-DOCS-004
The system MUST list an added document with the tag "Scanning for virus" and then "Check completed", MUST keep it listed after the page is reloaded, and MUST let its "View file" link download the file that was attached.

#### Scenario: A document is listed as scanning and then checked and is kept after a reload
**ID**: SCN-GERMINAL-DOCS-004-A
- **GIVEN** the trader adds a PDF with the reference "ITAHC-001", a document type and a date of issue
- **WHEN** they save and add another, the scan completes and the page is reloaded
- **THEN** the document is first listed with a "Scanning for virus" tag and then with a "Check completed" tag
- **AND** its "View file" link downloads the file that was attached
- **AND** it is still listed after the reload

#### Scenario: The View file link downloads the attached file
**ID**: SCN-GERMINAL-DOCS-004-B
- **GIVEN** a checked document listed on the Upload documents page of a germinal products notification
- **WHEN** the trader follows its "View file" link
- **THEN** the file that was attached is downloaded

### Requirement: Saving with nothing entered lists four errors
**ID**: REQ-GERMINAL-DOCS-005
The system MUST show, on "Save and add another" with nothing entered, an error summary titled "There is a problem" listing in order "Enter a document reference", "Select a document type", "Enter a date of issue" and "Upload a document", each repeated inline on its own field.

#### Scenario: An empty add lists the four errors in order
**ID**: SCN-GERMINAL-DOCS-005-A
- **GIVEN** the Upload documents page of a germinal products notification with nothing entered
- **WHEN** the trader chooses "Save and add another"
- **THEN** the error summary titled "There is a problem" lists the four errors in order and each is repeated on its field

### Requirement: A notification's documents are kept apart from the live animals set's
**ID**: REQ-GERMINAL-DOCS-006
The system MUST NOT list a document added on a germinal products notification on any live animals notification's Upload documents page, and MUST show "Page not found" when a germinal products notification is opened through the live animals set's Upload documents page.

#### Scenario: A germinal document is not listed on a live animals notification
**ID**: SCN-GERMINAL-DOCS-006-A
- **GIVEN** a document added on a germinal products notification and a new live animals notification
- **WHEN** the trader opens the live animals notification's Upload documents page
- **THEN** the document is not listed

#### Scenario: The live animals page refuses a germinal products reference
**ID**: SCN-GERMINAL-DOCS-006-B
- **GIVEN** a germinal products notification's reference
- **WHEN** the trader opens the live animals set's Upload documents page with it
- **THEN** "Page not found" is shown

### Requirement: Save and return to overview makes the same checks as Save and continue
**ID**: REQ-GERMINAL-DOCS-007
The system MUST, when "Save and return to overview" is pressed with a document reference and no document type, keep the trader on the page, show "Select a document type", "Enter a date of issue" and "Upload a document" in the error summary and inline, keep what was entered and save nothing.

#### Scenario: Save and return to overview refuses a document reference and no document type
**ID**: SCN-GERMINAL-DOCS-007-A
- **GIVEN** a germinal products notification on the "Upload documents" page
- **WHEN** the trader presses Save and return to overview with a document reference and no document type
- **THEN** the page stays open and the error summary and the field show "Select a document type", "Enter a date of issue" and "Upload a document"
- **AND** what was entered is kept and nothing is saved

### Requirement: The page tells the trader what to attach, above the upload form
**ID**: REQ-GERMINAL-DOCS-008
The system MUST show, above the upload form, the opening sentence "You must attach an ITAHC if this consignment requires one. If you do not have it now, you can add it later. All documents should be uploaded before the consignment arrives at the UK port. Documents must be in English and you must upload all pages.", followed by "Other documents you may need to attach include:" with "import licences or authorisations" and "commercial documents or invoices". The system MUST keep a table of additional documents by type of consignment behind a closed expander headed "Check which additional documents you must upload", with a link to the GOV.UK guidance that opens in a new tab.

#### Scenario: The guidance sits above the form
**ID**: SCN-GERMINAL-DOCS-008-A
- **GIVEN** the trader opens the Upload documents page of a germinal products notification
- **WHEN** the page loads
- **THEN** the opening sentence "You must attach an ITAHC if this consignment requires one. If you do not have it now, you can add it later. All documents should be uploaded before the consignment arrives at the UK port. Documents must be in English and you must upload all pages." is shown before the form
- **AND** "Other documents you may need to attach include:" follows it with the bullets "import licences or authorisations" and "commercial documents or invoices", then the expander "Check which additional documents you must upload"

#### Scenario: The additional documents table is behind a closed expander with a GOV.UK link
**ID**: SCN-GERMINAL-DOCS-008-B
- **GIVEN** the Upload documents page of a germinal products notification
- **WHEN** the page loads
- **THEN** the additional documents table is hidden behind the expander headed "Check which additional documents you must upload"
- **WHEN** the trader opens the expander
- **THEN** a table lists, for each type of consignment, the documents needed
- **AND** its link to the GOV.UK guidance opens in a new tab

### Requirement: A notification holds at most fifteen documents
**ID**: REQ-GERMINAL-DOCS-009
The system MUST accept up to fifteen documents on a germinal products notification, MUST close the add control at fifteen with "You can upload a maximum of 15 files" beside it, and MUST refuse a further document with that message in the error summary, linked to the list of added documents and shown on no field, keeping the fifteen already added.

#### Scenario: A fifteenth document is accepted and a sixteenth is refused
**ID**: SCN-GERMINAL-DOCS-009-A
- **GIVEN** a germinal products notification with fourteen documents added
- **WHEN** the trader adds a fifteenth document
- **THEN** it is listed and the add control is closed with "You can upload a maximum of 15 files" beside it
- **WHEN** the trader tries to save a further document
- **THEN** the error summary reads "You can upload a maximum of 15 files" and links to the list of added documents, and no field shows an error
- **AND** the list still shows the fifteen documents

### Requirement: A file must be smaller than 50MB, of an accepted type and not empty
**ID**: REQ-GERMINAL-DOCS-010
The system MUST refuse, without adding it to the notification, a file of 50MB or more with "The selected file must be smaller than 50MB", a file that is not a PDF, DOC, DOCX, JPEG, JPG, PNG, XLS or XLSX, and a file that holds no bytes with "The selected file is empty". Each refusal MUST link to and focus the file field and keep the reference, document type and date of issue already entered, and an oversize file MUST be refused whether or not the browser checked its size first.

#### Scenario: An oversize file is refused, keeping the details entered
**ID**: SCN-GERMINAL-DOCS-010-A
- **GIVEN** the trader has entered a reference, a document type and a date of issue on a germinal products notification
- **WHEN** they submit a file of 50MB or more, with or without the browser's own size check running
- **THEN** the error "The selected file must be smaller than 50MB" links to and focuses the file field
- **AND** the details entered are kept and no document is added

#### Scenario: A file of an unaccepted type is refused, keeping the details entered
**ID**: SCN-GERMINAL-DOCS-010-B
- **GIVEN** the trader has entered a reference, a document type and a date of issue on a germinal products notification
- **WHEN** they add a file that is not a PDF, DOC, DOCX, JPEG, JPG, PNG, XLS or XLSX
- **THEN** an error links to and focuses the file field
- **AND** the details entered are kept and no document is added

#### Scenario: An empty file is refused, keeping the details entered
**ID**: SCN-GERMINAL-DOCS-010-C
- **GIVEN** the trader has entered a reference, a document type and a date of issue on a germinal products notification
- **WHEN** they add a file that holds no bytes
- **THEN** the error summary reads "The selected file is empty", linking to and focusing the file field
- **AND** the details entered are kept and no document is added

### Requirement: The reference and date of issue are checked
**ID**: REQ-GERMINAL-DOCS-011
The system MUST accept a document reference of up to 58 characters made only of letters, numbers, spaces, hyphens, full stops and forward slashes. It MUST refuse a longer one with "Document reference must be 58 characters or fewer", one carrying any other character with "Document reference must only include letters, numbers, spaces, hyphens, full stops and forward slashes", and a date of issue that is not a real date with "Enter a real date", linking to and focusing the field at fault and keeping what was typed. The Document reference field MUST carry no hint and the Date of issue field the hint "For example, 27/3/2026".

#### Scenario: A reference of 58 characters in a real document's shape is accepted
**ID**: SCN-GERMINAL-DOCS-011-A
- **GIVEN** the trader enters a 58-character reference made of letters, numbers, hyphens, full stops, spaces and forward slashes on a germinal products notification
- **WHEN** they add the document
- **THEN** it is listed with that reference as typed

#### Scenario: A reference that is too long or carries a disallowed character is refused
**ID**: SCN-GERMINAL-DOCS-011-B
- **GIVEN** the trader enters a reference longer than 58 characters, or one carrying a character other than those allowed
- **WHEN** they try to add the document
- **THEN** the matching error links to and focuses the Document reference field, which still holds what was typed
- **AND** no document is added

#### Scenario: A date of issue that is not a real date is refused
**ID**: SCN-GERMINAL-DOCS-011-C
- **GIVEN** the trader types a date of issue that is not a real date
- **WHEN** they try to add the document
- **THEN** "Enter a real date" links to and focuses the date field, which still holds what was typed
- **AND** the reference already entered is kept

#### Scenario: The reference has no hint and the date of issue hints an example
**ID**: SCN-GERMINAL-DOCS-011-D
- **GIVEN** the Upload documents page of a germinal products notification
- **WHEN** the page loads
- **THEN** the Document reference field has no hint and the Date of issue hint reads "For example, 27/3/2026"

### Requirement: A refused scan names its reason and blocks continuing until removed
**ID**: REQ-GERMINAL-DOCS-012
The system MUST show a document whose scan refuses it as "Virus found", "Upload failed" or "Download failed" as the reason given, or "Rejected" for any other reason, with an error saying it cannot be used and must be removed, no "View file" link, and the same said to assistive technology. The system MUST let the trader continue while a scan is still running, MUST refuse to let them continue while a refused document remains, and MUST let them continue once it is removed.

#### Scenario: A file found to carry a virus is flagged and cannot be viewed
**ID**: SCN-GERMINAL-DOCS-012-A
- **GIVEN** the trader has added a document to a germinal products notification
- **WHEN** the scan refuses the file for carrying a virus
- **THEN** its row shows "Virus found", an error says the file cannot be used and must be removed, and there is no "View file" link
- **AND** assistive technology is told the file contains a virus

#### Scenario: A refusal with no wording of its own reads Rejected
**ID**: SCN-GERMINAL-DOCS-012-B
- **GIVEN** the trader has added a document to a germinal products notification
- **WHEN** the scan refuses the file for a reason the service has no wording for
- **THEN** its row shows "Rejected" and there is no "View file" link

#### Scenario: Continuing waits on a refused document but not on a running scan
**ID**: SCN-GERMINAL-DOCS-012-C
- **GIVEN** a germinal products notification with a document still "Scanning for virus"
- **WHEN** the trader saves and continues
- **THEN** they move on
- **GIVEN** a germinal products notification with a refused document
- **WHEN** the trader saves and continues
- **THEN** the rejection error is shown again
- **WHEN** they remove the refused document and save and continue
- **THEN** they move on

### Requirement: Each document's scan status is followed and announced
**ID**: REQ-GERMINAL-DOCS-013
The system MUST update a document's row when its own scan finishes without changing any other row still scanning, MUST announce a finished scan to assistive technology, and MUST offer a trader without JavaScript a "Refresh virus scan status" button that shows the current status each time, until the scan finishes.

#### Scenario: One document settles while another is still scanning
**ID**: SCN-GERMINAL-DOCS-013-A
- **GIVEN** two documents on a germinal products notification, both "Scanning for virus"
- **WHEN** one of them finishes clean
- **THEN** its row shows "Check completed" with a "View file" link and the result is announced
- **AND** the other row still shows "Scanning for virus"

#### Scenario: A trader without JavaScript refreshes the scan status
**ID**: SCN-GERMINAL-DOCS-013-B
- **GIVEN** a trader without JavaScript whose document on a germinal products notification is "Scanning for virus"
- **WHEN** they select "Refresh virus scan status", again if the scan has not finished
- **THEN** each refresh shows the current status
- **AND** once the scan finishes the row shows "Check completed" with a "View file" link and the refresh button is gone

### Requirement: The added-documents table lists each document with its actions, and a document can be removed
**ID**: REQ-GERMINAL-DOCS-014
The system MUST head the table of added documents "Document reference", "Document type", "Date of issue", "Status" and a visually hidden "Action", MUST show each row's chosen document type, and MUST end each row with "View file", once the scan has finished clean, and "Remove". "Remove" MUST be a button styled as a link, read as "Remove document" followed by the document's place in the list, shown whatever the scan status. Selecting it MUST take the document and its uploaded file off the notification at once, with no page in between asking the trader to confirm, and the File upload card MUST show no table when no documents are added.

#### Scenario: The table shows its headings and each row's actions
**ID**: SCN-GERMINAL-DOCS-014-A
- **GIVEN** a document added to a germinal products notification whose scan has finished clean
- **WHEN** the page shows the table of added documents
- **THEN** its headings are "Document reference", "Document type", "Date of issue", "Status" and a visually hidden "Action"
- **AND** the row shows the document type chosen and ends with "View file" and a "Remove" button styled as a link, read as "Remove document 1"

#### Scenario: Removing the only document empties the list
**ID**: SCN-GERMINAL-DOCS-014-B
- **GIVEN** a germinal products notification with one document
- **WHEN** the trader selects "Remove"
- **THEN** it is no longer listed and the File upload card shows no table, including after the page is reloaded

#### Scenario: A document still being scanned offers the Remove button and no View file
**ID**: SCN-GERMINAL-DOCS-014-C
- **GIVEN** a germinal products notification holds a document with the reference "ITAHC-001" whose scan has not finished
- **WHEN** the page shows the table of added documents
- **THEN** the row offers the Remove button, read as "Remove document 1", and no "View file" link

#### Scenario: Remove on a page shown before the notification changed elsewhere keeps the document and says so
**ID**: SCN-GERMINAL-DOCS-014-D
- **GIVEN** the trader is on Upload documents with a document listed, and the germinal products notification has since been changed in another browser tab
- **WHEN** they select that document's Remove
- **THEN** neither the document nor its uploaded file is deleted
- **AND** "The notification has been updated" is shown with the document still listed

#### Scenario: Removing a document already removed in another tab shows the rest without an error
**ID**: SCN-GERMINAL-DOCS-014-E
- **GIVEN** the trader is on Upload documents, and a listed document has since been removed in another browser tab
- **WHEN** they select that document's Remove
- **THEN** Upload documents is shown with the remaining documents listed
- **AND** no error is shown

#### Scenario: With JavaScript off, Remove takes the document off
**ID**: SCN-GERMINAL-DOCS-014-F
- **GIVEN** JavaScript is turned off and a germinal products notification holds a document
- **WHEN** the trader selects that document's Remove
- **THEN** Upload documents is shown without that document

#### Scenario: A Remove posted without the page's request-forgery token is refused and the document stays listed
**ID**: SCN-GERMINAL-DOCS-014-G
- **GIVEN** a germinal products notification holds a document listed on Upload documents
- **WHEN** a Remove for that document is posted without the page's request-forgery token
- **THEN** the request is refused
- **AND** the document is still listed

### Requirement: The save buttons and the back link lead where the trader expects
**ID**: REQ-GERMINAL-DOCS-015
The system MUST add a complete document on either "Save and continue" or "Save and return to overview", MUST show "Consignment addresses" after "Save and continue" and the overview after "Save and return to overview", and MUST let an untouched form move on the same way. The back link MUST open "Transporter details" when the trader saved and continued from there, the overview when they opened the page from its task, and "Review your notification" when they opened it from a Change link there, and MUST stay the same after a refusal and after a removal.

#### Scenario: Save and continue with an untouched form shows Consignment addresses
**ID**: SCN-GERMINAL-DOCS-015-A
- **GIVEN** the Upload documents page of a germinal products notification with nothing entered
- **WHEN** the trader selects "Save and continue"
- **THEN** "Consignment addresses" is shown

#### Scenario: A complete document is added by either save button
**ID**: SCN-GERMINAL-DOCS-015-B
- **GIVEN** the trader has entered a reference, a document type, a date of issue and chosen a file on a germinal products notification
- **WHEN** they select "Save and continue"
- **THEN** the document is added once and "Consignment addresses" is shown
- **WHEN** they add another complete document and select "Save and return to overview"
- **THEN** the overview is shown and reopening Upload documents lists both documents

#### Scenario: The back link follows where the trader came from
**ID**: SCN-GERMINAL-DOCS-015-C
- **GIVEN** the trader reached the Upload documents page of a germinal products notification from "Transporter details", from the overview task or from a Change link on "Review your notification"
- **WHEN** they follow the back link, including after the page has refused a part-filled document
- **THEN** the page they came from is shown

#### Scenario: The back link still opens the review after a document is removed
**ID**: SCN-GERMINAL-DOCS-015-D
- **GIVEN** the trader opened the Upload documents page of a germinal products notification from a Change link on "Review your notification"
- **WHEN** they select a document's "Remove"
- **THEN** the back link still opens "Review your notification"

### Requirement: A document can be added after leaving the page and coming back
**ID**: REQ-GERMINAL-DOCS-016
The system MUST let the trader add another document after leaving the page and returning to it with the browser's back button, with or without JavaScript, and MUST serve the page with the browser forbidden to store it.

#### Scenario: Going back and adding another document
**ID**: SCN-GERMINAL-DOCS-016-A
- **GIVEN** the trader has added a document to a germinal products notification and left the Upload documents page
- **WHEN** they return with the browser's back button and add a second document
- **THEN** "Upload documents" is shown with both documents listed

#### Scenario: The page is served with the browser forbidden to store it
**ID**: SCN-GERMINAL-DOCS-016-B
- **GIVEN** the trader opens the Upload documents page of a germinal products notification
- **WHEN** the page is served
- **THEN** the response forbids the browser storing it

### Requirement: The page has no serious or critical accessibility violations
**ID**: REQ-GERMINAL-DOCS-017
The system MUST show the page with no serious or critical accessibility violations against WCAG 2.2 AA when it is empty, in its error state and with a saved document that has scanned clean.

#### Scenario: The page has no serious or critical accessibility violations in each state
**ID**: SCN-GERMINAL-DOCS-017-A
- **GIVEN** the Upload documents page of a germinal products notification
- **WHEN** it is shown empty, after a "Save and add another" with nothing entered, and with a saved document that has scanned clean
- **THEN** each has no serious or critical accessibility violations against WCAG 2.2 AA
