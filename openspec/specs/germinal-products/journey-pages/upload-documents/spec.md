# Germinal Products Upload Documents Page Specification

## Purpose

**Maturity**: detailing

**Page**: accompanying-documents

The documents attached to a germinal products notification: uploading, virus scanning, listing and downloading them. The page is titled "Upload documents" under the section caption "Documents". It is a copy of `live-animals/journey-pages/upload-documents`, and a notification's documents are kept apart from every live animals notification's.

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
