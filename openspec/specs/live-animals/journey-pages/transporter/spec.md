# Transporter Page Specification

## Purpose

**Maturity**: agreed

**Page**: transporters

Lists the organisation's own transporters, held in the address book, followed by the ones the service ships, letting the user choose one for the consignment or add a new one. Once a transporter is saved, the page shows it on its own with Change and Remove. The page is titled "Transporter details". Which transporter is required, and what adding one asks, is governed by `live-animals/journey-obligations/transporter`.

## Requirements

### Requirement: The list shows the organisation's own transporters ahead of the ones the service ships, in headed columns, with a status tag
**ID**: REQ-TRANSPORTER-001
The system MUST list every transporter the organisation added in the address book, newest first and including two added under one name, followed by the ones the service ships whose name none of those carries, each row showing its name, address, approval number ("Not applicable" for a transporter with none), type, and a status tag — green for "Approved", magenta for "New" — under columns headed to match, alongside a radio to choose it.

#### Scenario: The list shows every transporter's key facts under the right column
**ID**: SCN-TRANSPORTER-001-A
- **GIVEN** the user has reached the transporter list
- **WHEN** the page loads
- **THEN** every transporter shown is a row under columns headed Name, Address, Approval number, Type and Status
- **AND** a transporter with no approval number reads "Not applicable" in that column

#### Scenario: An approved transporter is tagged green, a newly added one magenta
**ID**: SCN-TRANSPORTER-001-B
**Signed off**: 2026-11-11
- **GIVEN** the transporter list is shown
- **WHEN** a row is for a transporter already approved
- **THEN** it carries a green "Approved" tag
- **WHEN** a row is for a transporter added but not yet approved
- **THEN** it carries a magenta "New" tag

#### Scenario: A transporter the organisation added through the address book is on the list and can be picked
**ID**: SCN-TRANSPORTER-001-C
**Signed off**: 2026-11-11
- **GIVEN** the organisation has added a transporter through the address book
- **WHEN** the user opens the transporter list on their next notification
- **THEN** that transporter is shown as a row, tagged "New"
- **AND** the user can choose it and save

#### Scenario: Two transporters added under one name are both listed, newest first
**ID**: SCN-TRANSPORTER-001-D
- **GIVEN** the organisation has added two transporters under one name, with different addresses
- **WHEN** the user opens the transporter list
- **THEN** both are shown as rows of that name, the newest first

#### Scenario: A shipped transporter is hidden by an added one of the same name
**ID**: SCN-TRANSPORTER-001-E
- **GIVEN** the organisation has added a transporter with the name of one the service ships
- **WHEN** the user opens the transporter list
- **THEN** only the added transporter is shown under that name

### Requirement: After adding a transporter, the page shows it under "Selected transporter" under a one-time success banner, and Change shows it as the first row, already chosen
**ID**: REQ-TRANSPORTER-007
The system MUST, after the user saves a complete transporter from either add form, return them to the transporter page showing the added transporter under "Selected transporter", under a notification banner titled "Success" reading the transporter's name — with only its first letter capitalised — followed by " transporter added". Choosing Change MUST show the list with the added transporter as its first row and its radio already checked. The system MUST show that banner on that one view of the page only: reloading the page, or returning to it later, MUST show the page without it. When the added transporter is saved to the address book but the notification cannot record which address book record it is, the system MUST show the list with the added transporter's radio checked and the error "Select a transporter from the list. The one you chose is no longer available.", with no banner.

#### Scenario: The page returns showing the added transporter, and names it in the banner
**ID**: SCN-TRANSPORTER-007-A
- **GIVEN** the user has saved a complete private or commercial transporter from its add form
- **WHEN** the save lands back on the transporter page
- **THEN** the added transporter is shown under "Selected transporter"
- **AND** a success notification banner titled "Success" reads the transporter's name, with only its first letter capitalised, followed by " transporter added"
- **WHEN** the user chooses Change
- **THEN** the list opens on its first page with the added transporter as the first row, its radio checked

#### Scenario: Reloading the page, or returning to it later, shows it with no banner
**ID**: SCN-TRANSPORTER-007-B
**Signed off**: 2026-11-11
- **GIVEN** the transporter page has just shown the added-transporter banner
- **WHEN** the user reloads the page, or leaves and comes back to it later
- **THEN** the page is shown with no banner

#### Scenario: An added transporter the notification could not record shows the list with it checked and an error
**ID**: SCN-TRANSPORTER-007-C
- **GIVEN** the user has saved a complete transporter from its add form
- **AND** the transporter is saved to the address book but the notification cannot record which address book record it is
- **WHEN** the save lands back on the transporter page
- **THEN** the list is shown with the added transporter's radio checked
- **AND** "Select a transporter from the list. The one you chose is no longer available." is shown in a "There is a problem" summary
- **AND** no success banner is shown

### Requirement: The list can be searched by name, address, approval number, type or status, narrowing as the user types
**ID**: REQ-TRANSPORTER-002
The system MUST offer a labelled search over the transporter list, hinted with what it matches and run from a button named "Search". It MUST narrow the list to transporters matching the term by name, address, approval number, type or status, ignoring case and accents, as the user types when JavaScript is on, and MUST show a message rather than an empty table when nothing matches. A transporter with no approval number MUST be matched by the words its Approval number column shows.

#### Scenario: Searching narrows the list by name, address, approval number, type or status
**ID**: SCN-TRANSPORTER-002-A
**Signed off**: 2026-11-11
- **GIVEN** the user is on the transporter list
- **WHEN** they search by a transporter's name, its address, its approval number, its type or its status
- **THEN** only the matching transporters are shown

#### Scenario: A search matching nothing says so, rather than showing an empty table
**ID**: SCN-TRANSPORTER-002-B
**Signed off**: 2026-11-11
- **GIVEN** the user searches the transporter list for a term matching no transporter
- **WHEN** the results are shown
- **THEN** a message says nothing matched, not an empty table

#### Scenario: Typing narrows the list across every page, with no reload, bold matches and an announced count
**ID**: SCN-TRANSPORTER-002-C
- **GIVEN** the user is on the transporter list with JavaScript on
- **WHEN** they type the plain letters "garcia" into the search box
- **THEN** only the transporter named "García Livestock Transport SL" is shown, with the letters "García" in bold
- **AND** the page does not reload and the search box keeps focus
- **AND** the number of transporters found, across every page, is announced
- **WHEN** they press the "Search" button or Enter and then type a term matching another transporter
- **THEN** that transporter is shown
- **WHEN** they type a term matching transporters that are not on the page on screen
- **THEN** the first eight of the matches are shown from the first page
- **AND** the pagination is updated to match

#### Scenario: A transporter chosen before searching or paging stays chosen when its row is out of view
**ID**: SCN-TRANSPORTER-002-D
- **GIVEN** the user has chosen a transporter on the list with JavaScript on
- **WHEN** they type a term that filters that transporter out of view, or move to another page, and save
- **THEN** the transporter they chose is the one saved

#### Scenario: Without JavaScript the button or Enter narrows the list on the server
**ID**: SCN-TRANSPORTER-002-E
**Signed off**: 2026-11-11
- **GIVEN** the user is on the transporter list with JavaScript off
- **WHEN** they enter a term and press the "Search" button or Enter
- **THEN** the list comes back narrowed to the matching transporters
- **AND** the search box still holds the term

#### Scenario: Searching for the words shown where a transporter has no approval number leaves exactly those transporters
**ID**: SCN-TRANSPORTER-002-F
**Signed off**: 2026-11-11
- **GIVEN** the user is on the transporter list
- **WHEN** they search for the words the Approval number column shows for a transporter without one
- **THEN** only the transporters with no approval number are shown
- **WHEN** they search for a real approval number instead
- **THEN** only the transporter it belongs to is shown

### Requirement: The list shows eight transporters a page, under GOV.UK pagination when more than eight can be chosen
**ID**: REQ-TRANSPORTER-011
The system MUST show eight transporters a page, counted against every transporter the user can choose or, when they search, every transporter the search matches. It MUST show the GOV.UK pagination component under the list when more than eight are counted and no pagination otherwise. The pagination links MUST keep the search term and the transporter held as chosen. When the user chooses Change, it MUST open the list on the page holding the transporter already on the notification, with its radio checked, and on the first page for a search. A page number below 1 or not a number MUST show the first page, and one above the last page MUST show the last page. Paging and search MUST work with JavaScript off. With JavaScript off, a pagination link carries only the transporter already held as chosen, which is the saved one or one ticked before a search, so a radio ticked since then is not carried across a page move, as on the address pickers.

#### Scenario: More than eight transporters show the first eight with pagination, and the next page shows the others
**ID**: SCN-TRANSPORTER-011-A
- **GIVEN** the user has more than eight transporters to choose from
- **WHEN** they open the transporter list
- **THEN** the list shows the first eight, with the GOV.UK pagination component below it
- **AND** the pagination offers "Next"
- **WHEN** they move to another page
- **THEN** the next transporters are shown

#### Scenario: Eight transporters or fewer show all of them with no pagination
**ID**: SCN-TRANSPORTER-011-B
- **GIVEN** the user has eight transporters or fewer to choose from
- **WHEN** they open the transporter list
- **THEN** the list shows all of them, with no pagination

#### Scenario: A search matches every transporter, starts at the first page and keeps its term in the pagination links
**ID**: SCN-TRANSPORTER-011-C
- **GIVEN** the user is on a page of the transporter list other than the first
- **WHEN** they search with JavaScript off
- **THEN** the search has matched every transporter, not only the page on screen
- **AND** the results start at the first page, eight a page
- **AND** the pagination links keep the search term

#### Scenario: The list opens on the page holding the saved transporter
**ID**: SCN-TRANSPORTER-011-D
- **GIVEN** the notification already has a transporter saved that is not on the first page
- **WHEN** the user chooses Change on the "Selected transporter" summary
- **THEN** the list opens at the page holding that transporter, with its radio checked

#### Scenario: A page number outside the list shows the first or last page
**ID**: SCN-TRANSPORTER-011-E
- **GIVEN** the user opens the transporter list with a page number below 1, above the last page, or not a number
- **WHEN** the list is shown
- **THEN** it shows the first page when the number is below 1 or not a number
- **AND** it shows the last page when the number is above the last page

#### Scenario: Without JavaScript a page move keeps the transporter ticked before the search
**ID**: SCN-TRANSPORTER-011-F
- **GIVEN** the user has JavaScript off, has ticked a transporter and then searched the list
- **WHEN** they follow a pagination link and save
- **THEN** the transporter they ticked before searching is the one saved

### Requirement: The page explains that only a DAERA-authorised transporter is valid, not an EU-authorised one
**ID**: REQ-TRANSPORTER-003
The system MUST tell the user that a transporter authorisation issued by DAERA or APHA is required for transporting live vertebrate animals in, to, from or through Great Britain on journeys over 65 km as part of an economic activity, MUST tell them that documents issued by DAERA are valid for use in GB and that documents issued by any EU member state are not, and MUST offer a link to further guidance.

#### Scenario: The list carries the full authorisation guidance and a link to more detail
**ID**: SCN-TRANSPORTER-003-A
**Signed off**: 2026-11-11
- **GIVEN** the user is on the transporter list
- **WHEN** they read the guidance
- **THEN** it states when a transporter authorisation is required, that DAERA authorisation is valid and EU authorisation is not
- **AND** a link is offered to further guidance

### Requirement: The list offers Add a transporter beside the search, above the transporter choices
**ID**: REQ-TRANSPORTER-004
The system MUST offer "Add a transporter" on the same row as the search, above the list and before the transporter choices in page order, and it MUST open "Choose a transporter type".

#### Scenario: Add a transporter sits beside the search and opens the transporter type question
**ID**: SCN-TRANSPORTER-004-A
**Signed off**: 2026-11-11
- **GIVEN** the user is on the transporter list, with nothing saved or after choosing Change
- **WHEN** the page loads
- **THEN** "Add a transporter" is shown on the search row, above the list of transporters
- **AND** pressing Tab from the search box reaches the "Search" button, then "Add a transporter", then the transporter choices
- **WHEN** they choose "Add a transporter"
- **THEN** the "Choose a transporter type" page opens

### Requirement: The page names the choice once, above the search and the list
**ID**: REQ-TRANSPORTER-005
The system MUST show a heading "Select a transporter" above the search box and the transporter choices, and MUST offer the choices as one group with that same name for screen readers.

#### Scenario: The heading and the group share the one name
**ID**: SCN-TRANSPORTER-005-A
**Signed off**: 2026-11-11
- **GIVEN** the user is on the transporter list
- **WHEN** the page loads
- **THEN** "Select a transporter" is shown once as a heading above the search box and the table
- **AND** the transporter choices are offered as one group named "Select a transporter"

### Requirement: The page has no serious or critical accessibility violations, in its plain state, with paging shown, with a refused pick, with the selected transporter shown, after Change and after Remove, and on a second page with the chosen transporter named
**ID**: REQ-TRANSPORTER-006
The system MUST show the transporter page with no serious or critical accessibility violations against the WCAG 2.0, 2.1 and 2.2 A and AA rules, with nothing chosen, with the pagination shown, with a submitted pick that is not on the list refused, with the "Selected transporter" summary shown, after Change and after Remove, and on a second page of results with the chosen transporter named in an inset above the table.

#### Scenario: The list has no serious or critical accessibility violations, plain or with a refused pick
**ID**: SCN-TRANSPORTER-006-A
**Signed off**: 2026-11-11
- **GIVEN** the user is on the transporter list with nothing chosen
- **WHEN** the page loads
- **THEN** the page has no serious or critical accessibility violations
- **WHEN** the user submits a transporter that is not on the list
- **THEN** the page, now showing the error summary and the in-fieldset error message, has no serious or critical accessibility violations

#### Scenario: The list has no serious or critical accessibility violations with the pagination shown
**ID**: SCN-TRANSPORTER-006-B
- **GIVEN** the user has more than eight transporters to choose from
- **WHEN** they open the transporter list
- **THEN** the page, with the pagination shown, has no serious or critical accessibility violations

#### Scenario: The page has no serious or critical accessibility violations with the summary shown, after Change and after Remove
**ID**: SCN-TRANSPORTER-006-C
- **GIVEN** the notification holds a transporter
- **WHEN** the page shows it under "Selected transporter"
- **THEN** the page has no serious or critical accessibility violations
- **WHEN** the user chooses Change
- **THEN** the page, with the list shown, has no serious or critical accessibility violations
- **WHEN** the user returns to the summary and chooses Remove
- **THEN** the page, with the list shown, has no serious or critical accessibility violations

#### Scenario: A second page of results with the chosen transporter named has no serious or critical accessibility violations
**ID**: SCN-TRANSPORTER-006-D
- **GIVEN** the user has ticked a transporter on the first page of more than eight
- **WHEN** they move to the second page, where inset text names the chosen transporter
- **THEN** the page has no serious or critical accessibility violations

### Requirement: Each row ends with a "View details" link to that transporter's record, whose Back returns to this list
**ID**: REQ-TRANSPORTER-008
The system MUST end every row of the transporter list with a "View details" link whose visually hidden text names that transporter. For a transporter the organisation added through the address book, following that link MUST open that transporter's record, whose Back link MUST return to this same transporter list. For a transporter the service ships, which has no address book record, following that link MUST return the user to this same transporter list.

#### Scenario: Every row carries a named "View details" link
**ID**: SCN-TRANSPORTER-008-A
**Signed off**: 2026-11-11
- **GIVEN** the user is on the transporter list
- **WHEN** the page loads
- **THEN** every row ends with a "View details" link whose visually hidden text names that row's own transporter

#### Scenario: Following it shows the record; Back returns to this list
**ID**: SCN-TRANSPORTER-008-B
**Signed off**: 2026-11-11
- **GIVEN** the user has added a transporter through the address book
- **WHEN** they follow its "View details" link
- **THEN** a page headed with that transporter's name shows its record
- **AND** following its Back link returns to this same transporter list

### Requirement: A transporter must be chosen
**ID**: REQ-TRANSPORTER-009
The system MUST refuse either save control when no transporter is chosen, keeping the user on the list with the message "Select a transporter from the list" in a "There is a problem" summary linking to the first transporter option and shown inline above the table, and MUST leave the notification's transporter unchanged.

#### Scenario: Continuing with nothing chosen is refused
**ID**: SCN-TRANSPORTER-009-A
**Signed off**: 2026-11-11
- **GIVEN** the user is on the transporter list
- **WHEN** they press "Save and continue" with nothing chosen
- **THEN** they stay on the list with "Select a transporter from the list" in a "There is a problem" summary linking to the first transporter option and shown inline above the table

#### Scenario: Returning to overview with nothing chosen is refused the same way
**ID**: SCN-TRANSPORTER-009-B
**Signed off**: 2026-11-11
- **GIVEN** the user is on the transporter list
- **WHEN** they press "Save and return to overview" with nothing chosen
- **THEN** they stay on the list with the same summary and the same inline error
- **AND** the notification's transporter is left as it was

### Requirement: The back link returns to where the user came from, and an Add a transporter round trip keeps it
**ID**: REQ-TRANSPORTER-010
The system MUST return the user, when they follow the back link from the transporter list, to the page they saved and continued from, to Overview when they opened the list from its Overview task, and to the review when they opened it from a Change link on the review, as `live-animals/journey-flow` describes. Choosing "Add a transporter" and coming back to the list MUST leave that back link as it was.

#### Scenario: The back link opens the page before after Save and continue there
**ID**: SCN-TRANSPORTER-010-A
**Signed off**: 2026-11-11
- **GIVEN** the user reached the transporter list by saving and continuing from the page before it
- **WHEN** they follow the back link
- **THEN** that page is shown

#### Scenario: The back link opens Overview when the list was opened from Overview
**ID**: SCN-TRANSPORTER-010-B
**Signed off**: 2026-11-11
- **GIVEN** the user opened the transporter list from its task on Overview
- **WHEN** they follow the back link
- **THEN** Overview is shown

#### Scenario: The back link opens the review when the list was opened from a Change link
**ID**: SCN-TRANSPORTER-010-C
**Signed off**: 2026-11-11
- **GIVEN** the review of a draft notification
- **WHEN** the user follows the Change link that opens the transporter list and then the back link
- **THEN** the review is shown

#### Scenario: Adding a transporter keeps the list's back link
**ID**: SCN-TRANSPORTER-010-D
**Signed off**: 2026-11-11
- **GIVEN** the user opened the transporter list from a Change link on the review, with nothing saved or after choosing Change on the summary, and chose "Add a transporter"
- **WHEN** they follow the back link on the type question and then the back link on the list
- **THEN** the review is shown

### Requirement: With a transporter saved, the page shows it on its own under "Selected transporter"
**ID**: REQ-TRANSPORTER-012
The system MUST, when the notification holds a transporter, show a sub-heading "Selected transporter" and, as GOV.UK inset text, the transporter's name, then its address when it has one, "Approval number: <approval number>" ("Not applicable" for a transporter with none) and its type, in place of "Select a transporter", the search box, "Add a transporter" and the transporter table. The system MUST show the search box, "Add a transporter" and the table, with no "Selected transporter" summary, when the notification holds no transporter, after the user chooses Change, after the user searches and when the page shows an error. "Save and continue" from the summary MUST go on in the journey and keep the same transporter on the notification.

#### Scenario: A saved commercial transporter is shown with its address, approval number and type
**ID**: SCN-TRANSPORTER-012-A
- **GIVEN** the notification holds a commercial transporter
- **WHEN** the user opens the transporter page
- **THEN** "Selected transporter" is shown as a sub-heading
- **AND** inset text reads the transporter's name, its address, "Approval number:" followed by its approval number, and "Commercial"
- **AND** the search box, "Add a transporter" and the transporter table are not shown

#### Scenario: A saved private transporter with no approval number reads Not applicable
**ID**: SCN-TRANSPORTER-012-B
- **GIVEN** the notification holds a private transporter with no approval number
- **WHEN** the user opens the transporter page
- **THEN** the inset text reads "Approval number: Not applicable" and "Private"

#### Scenario: With nothing saved the list is shown and no summary
**ID**: SCN-TRANSPORTER-012-C
- **GIVEN** the notification holds no transporter
- **WHEN** the user opens the transporter page
- **THEN** the search box, "Add a transporter" and the transporter table are shown
- **AND** no "Selected transporter" summary is shown

#### Scenario: After Change the list is shown and no summary
**ID**: SCN-TRANSPORTER-012-D
- **GIVEN** the notification holds a transporter and the page shows it under "Selected transporter"
- **WHEN** the user chooses Change
- **THEN** the search box, "Add a transporter" and the transporter table are shown
- **AND** no "Selected transporter" summary is shown

#### Scenario: After a search without JavaScript the list is shown and no summary
**ID**: SCN-TRANSPORTER-012-E
- **GIVEN** the notification holds a transporter, the user has chosen Change and JavaScript is off
- **WHEN** they search the list
- **THEN** the narrowed list is shown with no "Selected transporter" summary

#### Scenario: A page that shows an error shows the list and no summary
**ID**: SCN-TRANSPORTER-012-F
- **GIVEN** the notification holds a transporter
- **WHEN** the page shows an error, for a pick that is not on the list
- **THEN** the search box, "Add a transporter" and the transporter table are shown
- **AND** no "Selected transporter" summary is shown

#### Scenario: Save and continue from the summary keeps the same transporter
**ID**: SCN-TRANSPORTER-012-G
- **GIVEN** the page shows the notification's transporter under "Selected transporter"
- **WHEN** the user selects "Save and continue"
- **THEN** the journey goes on to the next page
- **AND** the transporter page shows the same transporter under "Selected transporter" when it is reopened

### Requirement: Change shows the list with the saved transporter checked and Remove clears it at once
**ID**: REQ-TRANSPORTER-013
The system MUST offer, on the "Selected transporter" summary, a "Change" link that reads "Change transporter" to a screen reader and a "Remove" button, styled as a link, that reads "Remove transporter" to a screen reader. Choosing Change MUST show the list with the saved transporter's radio checked, on the page holding it. Choosing Remove MUST clear the notification's transporter straight away and show the list with no radio checked, with no confirmation page and no banner, and MUST leave the transporter task not complete and refuse "Save and continue" with "Select a transporter from the list". The checked radio MUST be the saved transporter's own, even when the organisation added another transporter under the same name. Back from a row's "View details" MUST return to the list the user left, on the same page with the same transporter checked. Change and Remove MUST work with JavaScript off.

#### Scenario: Change shows the list with the saved transporter checked
**ID**: SCN-TRANSPORTER-013-A
- **GIVEN** the notification holds a transporter
- **WHEN** the user chooses Change
- **THEN** the list is shown with the saved transporter's radio checked

#### Scenario: Remove clears the transporter and shows the list with nothing checked
**ID**: SCN-TRANSPORTER-013-B
- **GIVEN** the page shows the notification's transporter under "Selected transporter"
- **WHEN** the user chooses Remove
- **THEN** the list is shown with no radio checked
- **AND** no confirmation page and no success banner are shown

#### Scenario: After Remove the task is not complete and a transporter is required
**ID**: SCN-TRANSPORTER-013-C
- **GIVEN** the user has removed the notification's transporter
- **WHEN** they open Overview
- **THEN** the transporter task is not complete
- **WHEN** they open the transporter page and select "Save and continue" with nothing chosen
- **THEN** they stay on the page with "Select a transporter from the list" in a "There is a problem" summary

#### Scenario: Of two transporters with one name, the saved one is checked
**ID**: SCN-TRANSPORTER-013-D
- **GIVEN** the organisation has added two transporters under one name, with different addresses
- **AND** the user has saved one of them on the notification
- **WHEN** the user chooses Change
- **THEN** the saved transporter's radio is checked and the other's is not

#### Scenario: Back from View details returns to the list the user left
**ID**: SCN-TRANSPORTER-013-E
- **GIVEN** the user has chosen Change and followed a row's "View details" link
- **WHEN** they follow Back on that transporter's record
- **THEN** the list is shown on the same page, with the saved transporter's radio checked

#### Scenario: Change and Remove work with JavaScript off
**ID**: SCN-TRANSPORTER-013-F
- **GIVEN** JavaScript is off and the page shows the notification's transporter under "Selected transporter"
- **WHEN** the user chooses Change
- **THEN** the list is shown with the saved transporter's radio checked
- **WHEN** the user returns to the summary and chooses Remove
- **THEN** the list is shown with no radio checked

### Requirement: A save that fails recoverably keeps the transporter the notification held
**ID**: REQ-TRANSPORTER-014
The system MUST, when saving the chosen transporter fails in a recoverable way, show the transporter page again at HTTP 500 with the recoverable-error message, the user's pick and search term kept and no success banner, and MUST leave the notification holding the transporter it held before the save.

#### Scenario: A failed save shows the page again and the notification keeps its transporter
**ID**: SCN-TRANSPORTER-014-A
- **GIVEN** the notification holds a private transporter and the user has chosen a commercial one
- **WHEN** saving fails in a recoverable way
- **THEN** the page is shown again with the recoverable-error message, the commercial transporter still chosen and no success banner
- **AND** the notification still holds the private transporter

### Requirement: With a transporter held as chosen, the list names it in an inset above the table on every page of results
**ID**: REQ-TRANSPORTER-015
The system MUST, when the list holds a transporter as chosen, show GOV.UK inset text between the search box and the table reading "Selected transporter: " followed by that transporter's name. The chosen transporter is the one ticked before the page was moved or searched, else the saved one. The inset MUST show on every page of results and after a search, including a page or search that leaves the transporter's row out. The system MUST show no inset when no transporter is held as chosen.

#### Scenario: A transporter ticked on one page is named above the table on another page
**ID**: SCN-TRANSPORTER-015-A
- **GIVEN** the user has JavaScript on and more than eight transporters to choose from
- **WHEN** they tick a transporter on the first page and move to the next page
- **THEN** inset text between the search box and the table reads "Selected transporter: " and the ticked transporter's name
- **AND** the table on that page does not hold the ticked transporter's row

#### Scenario: Without JavaScript a later page names the saved transporter
**ID**: SCN-TRANSPORTER-015-B
- **GIVEN** the user has JavaScript off, the notification holds a transporter and there are more than eight to choose from
- **WHEN** they choose Change and follow the pagination link to the next page
- **THEN** inset text between the search box and the table reads "Selected transporter: " and the saved transporter's name

#### Scenario: With nothing chosen the list shows no inset
**ID**: SCN-TRANSPORTER-015-C
- **GIVEN** the user has chosen no transporter and the notification holds none
- **WHEN** they open the transporter list
- **THEN** the list shows the search box, the table and any pagination, and names no transporter

#### Scenario: A search that leaves the chosen transporter's row out still names it
**ID**: SCN-TRANSPORTER-015-D
- **GIVEN** the user has ticked a transporter in the list
- **WHEN** they search with a term that does not match that transporter
- **THEN** inset text between the search box and the table reads "Selected transporter: " and the ticked transporter's name
- **AND** the table does not hold the ticked transporter's row
