# Germinal Products Transporter Details Page Specification

## Purpose

**Maturity**: detailing

**Page**: transporters

Lists the transporters a germinal products consignment may travel with, the organisation's own transporters held in the address book followed by the ones the service ships, eight to a page, letting the trader choose one or add a new one. The organisation's transporters are the ones it added in any of its notifications. The page is titled "Transporter details" and sits under the section caption "Transport and arrival".

## Requirements

### Requirement: The page lists the transporters and offers a new one to add
**ID**: REQ-GERMINAL-TRANSPORTER-001
The system MUST show the section caption "Transport and arrival" above the heading "Transporter details", and MUST list, under the heading "Select a transporter", every transporter the organisation has added to the address book, newest first and including two added under one name, followed by the ones the service ships whose name none of those carries. Each row MUST carry a radio to choose it and show the transporter's name, address, approval number ("Not applicable" for a transporter with none), type ("Commercial" or "Private") and a status tag (green "Approved" or magenta "New"), under columns headed Name, Address, Approval number, Type and Status, and MUST end with a "View details" link. The system MUST offer a search labelled "Search", hinted "Name, address or approval number" and run from a "Search" button, that narrows the list to transporters matching the term by name, address, approval number, type or status, ignoring case and accents, and MUST show "No transporters match your search." in place of the table when nothing matches. The system MUST offer an "Add a transporter" button that opens "Choose a transporter type".

#### Scenario: The page is headed and offers Add a new transporter
**ID**: SCN-GERMINAL-TRANSPORTER-001-A
- **GIVEN** the trader has reached the transporter list of a germinal products notification
- **WHEN** the page loads
- **THEN** it is headed "Transporter details" under the caption "Transport and arrival" and offers the button to add a new transporter

#### Scenario: The list shows every transporter's key facts under the right column
**ID**: SCN-GERMINAL-TRANSPORTER-001-B
- **GIVEN** the trader has reached the transporter list of a germinal products notification
- **WHEN** the page loads
- **THEN** every transporter shown is a row under columns headed Name, Address, Approval number, Type and Status, ending with a "View details" link
- **AND** a transporter with no approval number reads "Not applicable" in that column

#### Scenario: An approved transporter is tagged green, a newly added one magenta
**ID**: SCN-GERMINAL-TRANSPORTER-001-C
- **GIVEN** the transporter list of a germinal products notification is shown
- **WHEN** a row is for a transporter already approved
- **THEN** it carries a green "Approved" tag
- **WHEN** a row is for a transporter added but not yet approved
- **THEN** it carries a magenta "New" tag

#### Scenario: Searching narrows the list by name, address, approval number, type or status
**ID**: SCN-GERMINAL-TRANSPORTER-001-D
- **GIVEN** the trader is on the transporter list of a germinal products notification
- **WHEN** they search by a transporter's name, its address, its approval number, its type or its status
- **THEN** only the matching transporters are shown

#### Scenario: A search matching nothing says so, rather than showing an empty table
**ID**: SCN-GERMINAL-TRANSPORTER-001-E
- **GIVEN** the trader searches the transporter list of a germinal products notification for a term matching no transporter
- **WHEN** the results are shown
- **THEN** "No transporters match your search." is shown in place of the table

#### Scenario: Add a transporter opens the transporter type question
**ID**: SCN-GERMINAL-TRANSPORTER-001-F
- **GIVEN** the trader is on the transporter list of a germinal products notification
- **WHEN** they choose "Add a transporter"
- **THEN** the "Choose a transporter type" page opens

#### Scenario: Two transporters added under one name are both listed, newest first, and the saved one is checked
**ID**: SCN-GERMINAL-TRANSPORTER-001-G
- **GIVEN** the organisation has added two transporters under one name
- **AND** the notification holds one of them
- **WHEN** the trader opens the transporter list
- **THEN** both are shown as rows of that name, the newest first
- **AND** only the held transporter's radio is checked

#### Scenario: An added transporter is shown in place of a shipped one of the same name
**ID**: SCN-GERMINAL-TRANSPORTER-001-H
- **GIVEN** the organisation has added a transporter with the name of one the service ships
- **WHEN** the trader opens the transporter list
- **THEN** the added transporter is shown under that name and the shipped one is not

#### Scenario: With JavaScript on the list narrows as the trader types
**ID**: SCN-GERMINAL-TRANSPORTER-001-I
- **GIVEN** the trader is on the transporter list of a germinal products notification with JavaScript on
- **WHEN** they type a term in the search box
- **THEN** the list narrows as they type, without a reload, and the number found is announced
- **AND** a transporter chosen before the search stays chosen when its row is out of view
- **AND** the matches are counted across every page and shown from the first

### Requirement: A chosen transporter is saved and the Upload documents page follows
**ID**: REQ-GERMINAL-TRANSPORTER-002
The system MUST save the transporter the trader chooses against the notification and open the Upload documents page on Save and continue. After a transporter is added, the system MUST show it as the first row of the list, already checked, under a notification banner titled "Success" reading the transporter's name, with only its first letter capitalised, followed by " transporter added", on that one view of the list only. When the added transporter is saved to the address book but the notification cannot record which address book record it is, the system MUST show the list with the added transporter's radio checked and the error "Select a transporter from the list. The one you chose is no longer available.", with no banner.

#### Scenario: Choosing a listed transporter opens Upload documents
**ID**: SCN-GERMINAL-TRANSPORTER-002-A
- **GIVEN** the trader has chosen a listed transporter on a germinal products notification
- **WHEN** they save and continue
- **THEN** the Upload documents page is shown

#### Scenario: An added transporter is listed with the success banner
**ID**: SCN-GERMINAL-TRANSPORTER-002-B
- **GIVEN** the trader has added a commercial or a private transporter to a germinal products notification
- **WHEN** the transporter list is shown
- **THEN** the added transporter is the first row, its radio checked
- **AND** a banner titled "Success" reads its name followed by " transporter added"

#### Scenario: Reloading the list shows it with no banner
**ID**: SCN-GERMINAL-TRANSPORTER-002-C
- **GIVEN** the transporter list of a germinal products notification has just shown the added-transporter banner
- **WHEN** the trader reloads the list
- **THEN** the same transporters are listed with no banner, and the added one stays checked

#### Scenario: An added transporter the notification could not record shows the list with it checked and an error
**ID**: SCN-GERMINAL-TRANSPORTER-002-D
- **GIVEN** the trader has saved a complete transporter from its add form
- **AND** the transporter is saved to the address book but the notification cannot record which address book record it is
- **WHEN** the save lands back on the transporter list
- **THEN** the list is shown with the added transporter's radio checked
- **AND** "Select a transporter from the list. The one you chose is no longer available." is shown
- **AND** no success banner is shown

### Requirement: Save and return to overview makes the same checks as Save and continue
**ID**: REQ-GERMINAL-TRANSPORTER-003
The system MUST, when "Save and return to overview" is pressed with no transporter chosen, keep the trader on the page, show "Select a transporter from the list" in the error summary and inline, keep what was entered and save nothing. On Save and continue with no transporter chosen, the system MUST keep the trader on the list and show "Select a transporter from the list" as the only error, in the error summary and against the list.

#### Scenario: Save and return to overview refuses no transporter chosen
**ID**: SCN-GERMINAL-TRANSPORTER-003-A
- **GIVEN** a germinal products notification on the "Transporter details" page
- **WHEN** the trader presses Save and return to overview with no transporter chosen
- **THEN** the page stays open and the error summary and the field show "Select a transporter from the list"
- **AND** what was entered is kept and nothing is saved

#### Scenario: Save and continue refuses no transporter chosen
**ID**: SCN-GERMINAL-TRANSPORTER-003-B
- **GIVEN** a germinal products notification on the "Transporter details" page
- **WHEN** the trader presses Save and continue with no transporter chosen
- **THEN** the trader stays on the list
- **AND** "Select a transporter from the list" is the only error, shown in the error summary and against the list

### Requirement: The page says who a transporter is and when one must be authorised
**ID**: REQ-GERMINAL-TRANSPORTER-004
The system MUST show "This is the person or company responsible for transporting the consignment." and MUST tell the trader that their transporter must hold a valid transporter authorisation, issued by DAERA or APHA in the UK, if they are transporting live vertebrate animals in, to, from or through Great Britain, travelling on journeys of over 65 km and transporting as part of an economic (commercial) activity. It MUST say that documents issued by DAERA are valid for use in GB and that documents issued in any EU member state are not, and MUST link to further guidance in a new tab.

#### Scenario: The list carries the introduction and the authorisation guidance
**ID**: SCN-GERMINAL-TRANSPORTER-004-A
- **GIVEN** the trader is on the transporter list of a germinal products notification
- **WHEN** the page loads
- **THEN** it shows the introduction, the three conditions for needing an authorisation and the two statements about which documents are valid
- **AND** it offers the link "Find out how to transport animals in connection with an economic activity (opens in a new tab)"

### Requirement: The list shows eight transporters a page, under GOV.UK pagination when there are more
**ID**: REQ-GERMINAL-TRANSPORTER-005
The system MUST show eight transporters a page, with the GOV.UK pagination component under the list only when more than eight transporters can be chosen or match the search. The pagination links MUST keep the search term and the chosen transporter, with JavaScript on a transporter ticked on one page MUST be saved after moving to another, and the list MUST open on the page holding the transporter already on the notification. With JavaScript off, a pagination link carries only the transporter already held as chosen, which is the saved one or one ticked before a search, so a radio ticked since then is not carried across a page move.

#### Scenario: More than eight transporters are shown across pages
**ID**: SCN-GERMINAL-TRANSPORTER-005-A
- **GIVEN** the trader has more than eight transporters to choose from
- **WHEN** they open the transporter list and follow "Next"
- **THEN** the first page shows eight and the next shows the rest, without a reload when JavaScript is on

#### Scenario: Eight matches or fewer show no pagination
**ID**: SCN-GERMINAL-TRANSPORTER-005-B
- **GIVEN** the trader searches the list for a term matching eight transporters or fewer
- **WHEN** the results are shown
- **THEN** there is no pagination

#### Scenario: A transporter ticked on one page is saved from another
**ID**: SCN-GERMINAL-TRANSPORTER-005-C
- **GIVEN** the trader has ticked a transporter on the first page with JavaScript on
- **WHEN** they move to the next page and save
- **THEN** the ticked transporter is the one saved

#### Scenario: The list opens on the page holding the saved transporter
**ID**: SCN-GERMINAL-TRANSPORTER-005-D
- **GIVEN** the notification holds a transporter that is not on the first page
- **WHEN** the trader opens the transporter list
- **THEN** the page holding it is shown with its radio checked

### Requirement: An organisation's transporters are listed in every one of its notifications
**ID**: REQ-GERMINAL-TRANSPORTER-006
The system MUST list, in a germinal products notification, a transporter the organisation added in a live animals notification, and MUST put a transporter added in a germinal products notification on the live animals list.

#### Scenario: A transporter added in a live animals notification is listed
**ID**: SCN-GERMINAL-TRANSPORTER-006-A
- **GIVEN** the organisation added a transporter in a live animals notification
- **WHEN** the trader opens the transporter list of a germinal products notification
- **THEN** that transporter is listed

#### Scenario: A transporter added in a germinal products notification reaches the live animals list
**ID**: SCN-GERMINAL-TRANSPORTER-006-B
- **GIVEN** the trader adds a transporter in a germinal products notification
- **WHEN** the live animals transporter list is opened
- **THEN** that transporter is listed

### Requirement: The list checks the saved transporter's own radio, and saving another one replaces it
**ID**: REQ-GERMINAL-TRANSPORTER-007
The system MUST check the radio of the very transporter the notification holds, not another of the same name, and MUST replace it when the trader ticks another transporter and saves. A saved transporter whose record id is not on the organisation's list, matched by id and not by name, MUST be refused when the list opens with "Select a transporter from the list. The one you chose is no longer available.".

#### Scenario: Ticking a private transporter over a saved commercial one replaces it
**ID**: SCN-GERMINAL-TRANSPORTER-007-A
- **GIVEN** the notification holds a commercial transporter
- **WHEN** the trader ticks a private one and saves
- **THEN** the notification holds only the private transporter

#### Scenario: A saved transporter that is not on the organisation's list is refused when the list opens
**ID**: SCN-GERMINAL-TRANSPORTER-007-B
- **GIVEN** the notification holds a transporter whose record id is not on the organisation's list
- **WHEN** the trader opens the transporter list, even though the list holds its name
- **THEN** "Select a transporter from the list. The one you chose is no longer available." is shown

### Requirement: A save that fails recoverably keeps the transporter the notification held
**ID**: REQ-GERMINAL-TRANSPORTER-008
The system MUST, when saving the chosen transporter fails in a recoverable way, show the page again at HTTP 500 with the recoverable-error message, the pick and the search term kept and no success banner, and MUST leave the notification holding the transporter it held before.

#### Scenario: A failed save shows the page again and the notification keeps its transporter
**ID**: SCN-GERMINAL-TRANSPORTER-008-A
- **GIVEN** the notification holds a transporter and the trader has chosen another
- **WHEN** saving fails in a recoverable way
- **THEN** the page is shown again with the recoverable-error message and the new pick still chosen
- **AND** the notification still holds the first transporter

### Requirement: The back link returns to where the trader came from
**ID**: REQ-GERMINAL-TRANSPORTER-009
The system MUST return the trader from the transporter list to arrival details when they came from that page, to the overview when they opened the list from its transporter row and to the review when they opened it from a Change link, and adding a transporter MUST leave that back link as it was.

#### Scenario: The back link opens arrival details
**ID**: SCN-GERMINAL-TRANSPORTER-009-A
- **GIVEN** the trader reached the list from arrival details
- **WHEN** they follow the back link
- **THEN** arrival details is shown

#### Scenario: The back link opens the overview or the review
**ID**: SCN-GERMINAL-TRANSPORTER-009-B
- **GIVEN** the trader opened the list from the overview or from a Change link on the review
- **WHEN** they follow the back link
- **THEN** the page they came from is shown

#### Scenario: Adding a transporter keeps the list's back link
**ID**: SCN-GERMINAL-TRANSPORTER-009-C
- **GIVEN** the trader opened the list from the review and chose "Add a transporter"
- **WHEN** they follow the back link on the type question
- **THEN** the list is shown with the back link it had

### Requirement: The list can be searched, paged, picked from and added to without JavaScript
**ID**: REQ-GERMINAL-TRANSPORTER-010
The system MUST, with JavaScript off, narrow the list on the server when "Search" is pressed, move between pages keeping the search term, save a transporter picked and submitted from the page it is shown on and list an added transporter first and checked.

#### Scenario: Searching and paging work on the server
**ID**: SCN-GERMINAL-TRANSPORTER-010-A
- **GIVEN** the trader has JavaScript off
- **WHEN** they search the list and follow "Next"
- **THEN** the next page of matches is shown with the term still in the search box

#### Scenario: Picking and adding work on the server
**ID**: SCN-GERMINAL-TRANSPORTER-010-B
- **GIVEN** the trader has JavaScript off
- **WHEN** they pick a transporter on the second page and save, or add one
- **THEN** the picked transporter is saved, and an added one is listed first and checked

### Requirement: The page has no serious or critical accessibility violations
**ID**: REQ-GERMINAL-TRANSPORTER-011
The system MUST show the transporter list with no serious or critical accessibility violations against the WCAG 2.0, 2.1 and 2.2 A and AA rules, with nothing chosen, with the pagination shown and with a refused pick.

#### Scenario: The list has no violations, plain, paged or with a refused pick
**ID**: SCN-GERMINAL-TRANSPORTER-011-A
- **GIVEN** the trader is on the transporter list
- **WHEN** it is shown plain, with pagination or with a pick refused
- **THEN** it has no serious or critical accessibility violations
