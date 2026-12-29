# Addresses Specification

## Purpose

The rules holding for every address a notification uses: how a consignment role's address is chosen from the address book and copied onto the notification, how that copy is edited in place without touching the book, and what an address must contain.

## Requirements

### Requirement: Each consignment role's list offers only that role's addresses, and any address saved with no role is on all of them
**ID**: REQ-ADDR-018
The system MUST list, for each consignment role, only the organisation's addresses saved for that role, together with any address saved with no role at all; the consignor's list is the addresses saved as consignor.

#### Scenario: An address saved for one role is listed only on that role's list
**ID**: SCN-ADDR-018-A
- **GIVEN** an address is saved for the consignee role alone
- **WHEN** the user opens any of the five consignment role lists
- **THEN** the address is listed on the consignee list, and on none of the other four

#### Scenario: An address saved for two roles is listed on both
**ID**: SCN-ADDR-018-B
- **GIVEN** an address is saved for both the consignee and the importer roles
- **WHEN** the user opens either role's list
- **THEN** the address is listed on both

#### Scenario: An address saved with no role is listed on every role's list
**ID**: SCN-ADDR-018-C
- **GIVEN** an address is saved with no role at all
- **WHEN** the user opens any of the five consignment role lists
- **THEN** the address is listed on all five

### Requirement: The list shows eight of the addresses it found a page
**ID**: REQ-ADDR-017
The system MUST show eight a page of the addresses a role's list found — the role's whole list, or the matches when a search narrows it — with the results heading, the count of the rows shown out of every address found, and one table, between the search box and the save controls. Where more than eight were found it MUST offer GOV.UK pagination under the table, whose links carry the search term, the page and the address held as chosen; where eight or fewer were found it MUST offer none. A submitted search MUST start again at the first page. A page past the last page MUST serve the last page, and a page that is not a page number MUST serve the first; each MUST be logged once with the page asked for and the page served.

#### Scenario: A role holding more than eight addresses shows the first eight with pagination
**ID**: SCN-ADDR-017-A
- **GIVEN** a role's list holds more than eight addresses
- **WHEN** the user opens that role's list
- **THEN** the first eight are shown, between the search box and the save controls, with the results heading and the count of eight out of the total above the table
- **AND** GOV.UK pagination is offered under the table

#### Scenario: A role holding eight addresses or fewer shows no pagination
**ID**: SCN-ADDR-017-B
- **GIVEN** a role's list holds eight addresses or fewer
- **WHEN** the user opens that role's list
- **THEN** every one of them is shown, and no pagination is offered

#### Scenario: A search narrowing a long list to eight or fewer shows them all, with no pagination
**ID**: SCN-ADDR-017-F
- **GIVEN** a role's list holds more than eight addresses
- **WHEN** the user searches it for a term eight or fewer of them match
- **THEN** every match is shown, counted out of the matches, and no pagination is offered

#### Scenario: A submitted search starts again at the first page
**ID**: SCN-ADDR-017-G
- **GIVEN** the user is on a page after the first of a role's list
- **WHEN** they submit a search
- **THEN** the first page of the matches is shown

#### Scenario: Moving to another page keeps the search term, its results and the chosen address
**ID**: SCN-ADDR-017-C
- **GIVEN** the user has searched a role's list, which matched more than eight addresses, and an address is chosen
- **WHEN** they move to another page
- **THEN** the search term is still in the box, the page holds only addresses matching it, and the chosen address is still chosen

#### Scenario: Every page holds only the role's addresses
**ID**: SCN-ADDR-017-D
- **GIVEN** a role's list runs to more than one page
- **WHEN** the user moves through its pages
- **THEN** every page holds addresses saved for that role or with no role, and none saved only for another role

#### Scenario: A page past the last page serves the last page
**ID**: SCN-ADDR-017-E
- **GIVEN** a role's list runs to two pages
- **WHEN** the user asks for a page after the last
- **THEN** the last page is shown, and the page asked for and the page served are logged once

#### Scenario: A page that is not a page number serves the first page
**ID**: SCN-ADDR-017-H
- **GIVEN** the user opens a role's list
- **WHEN** the page they ask for is not a whole number of one or more
- **THEN** the first page is shown, and the page asked for and the page served are logged once

### Requirement: The journey reads the address book and never writes to it
**ID**: REQ-ADDR-001
The system MUST NOT let a user create, edit or remove an address book record from within the notification journey, by control or by URL, and MUST NOT serve its own create-address page; the book is maintained only in the address book's own service. Outside stub mode, the journey MAY hand the user off to that service's add-address page, guarded by a single-use handshake token, and MUST return them through the journey afterwards, to the page each hand-off action's own scenario names.

#### Scenario: Choosing an address for a consignment role offers no way to add one in stub mode
**ID**: SCN-ADDR-001-A
- **GIVEN** the user is choosing an address for one of the consignment roles, and the address book service is not available (stub mode)
- **WHEN** they view the page
- **THEN** no control to add a new address is offered

#### Scenario: The create-address page is not served from the notification journey
**ID**: SCN-ADDR-001-C
- **GIVEN** a notification journey is in progress
- **WHEN** the user navigates directly to that journey's create-address URL
- **THEN** the page responds with a 404, not a create-address form

#### Scenario: The consignment contact select page is not served from the notification journey
**ID**: SCN-ADDR-001-N
- **GIVEN** a notification journey is in progress
- **WHEN** the user navigates directly to that journey's consignment contact select URL
- **THEN** the page responds with a 404

#### Scenario: Choosing an address links out to the address book's own service when it is available
**ID**: SCN-ADDR-001-D
- **GIVEN** the user is choosing an address for a consignment role, and the address book service is available
- **WHEN** they view the page
- **THEN** a button named "Add a new address" is offered beside the page heading
- **AND** it leads to the address book's own add-address page, and no add-address form is served within the journey itself

#### Scenario: Saving with Save and select lands on the consignment addresses page with the address chosen for the role
**ID**: SCN-ADDR-001-E
- **GIVEN** the user has followed "Add a new address" from a consignment role's picker to the address book's own add-address page
- **WHEN** they save a new address there with "Save and select"
- **THEN** the Consignment addresses page opens with a "Success" banner reading "<name> address added to your address book", naming the address as it is stored
- **AND** the role shows the address with a "Change" link

#### Scenario: Cancelling out of the address book's own service lands on the overview with nothing added
**ID**: SCN-ADDR-001-F
- **GIVEN** the user has followed "Add a new address" from the picker of a consignment role that holds no address yet to the address book's own add-address page
- **WHEN** they follow "Cancel and return to hub"
- **THEN** the notification's Overview opens
- **AND** the Consignment addresses page still offers the role only its add link, and the address book holds nothing new

#### Scenario: Saving with Save and return to address page lands on the role's picker with the new address listed first and none selected
**ID**: SCN-ADDR-001-G
- **GIVEN** the user has followed "Add a new address" from the picker of a consignment role that holds no address yet to the address book's own add-address page
- **WHEN** they save a new address there with "Save and return to address page"
- **THEN** the role's picker opens with a "Success" banner reading "<name> address added to your address book"
- **AND** the new address is listed above the addresses that were already in the book, and no address is selected

#### Scenario: The added address banner stays until the user leaves or reloads the page
**ID**: SCN-ADDR-001-H
- **GIVEN** the user has saved a new address from the address book's own add-address page and returned to the journey
- **WHEN** the page has been open for ten seconds
- **THEN** the "Success" banner is still shown
- **WHEN** they reload the page
- **THEN** no banner is shown

#### Scenario: Back on the address book's own add-address page returns to the role's picker
**ID**: SCN-ADDR-001-I
- **GIVEN** the user has followed "Add a new address" from a consignment role's picker to the address book's own add-address page
- **WHEN** they follow "Back"
- **THEN** the role's picker opens

#### Scenario: A return with an unknown role or a token that is missing or already used is refused for each action
**ID**: SCN-ADDR-001-J
- **GIVEN** the address book's own add-address page returns the user to the journey with "Save and select", "Save and return to address page" or "Cancel and return to hub"
- **WHEN** the return names a role the journey does not know, or carries a handshake token that is missing or has already been used
- **THEN** the return is refused as a bad request
- **AND** nothing is saved to the notification

### Requirement: A chosen address is copied onto the notification, and later changes to the address book never reach it
**ID**: REQ-ADDR-002
The system MUST copy the chosen address-book record onto the notification when the user picks it for a consignment role — consignor, consignee, importer, place of destination or place of origin — and MUST keep no link back to the record. A later edit or deletion of that record in the address book MUST NOT change what the notification shows or submits, whatever the notification's status.

#### Scenario: Picking an address shows its full details on the notification
**ID**: SCN-ADDR-002-C
- **GIVEN** a consignment role has no address chosen
- **WHEN** the user picks a record from the address book for it
- **THEN** the notification holds that record's name, address lines, town or city, county, postcode, country, telephone and email
- **AND** the review reads back its name, address lines and country, each on its own line, without the telephone number or email address

#### Scenario: Editing the record in the address book leaves a draft notification unchanged
**ID**: SCN-ADDR-002-A
- **GIVEN** a role's address has been chosen for a draft notification from the address book
- **WHEN** that address record is edited in the address book
- **THEN** the notification's summary row for that role still shows the name as it was chosen
- **AND** the notification's full address details (shown on the check-your-answers view) still show the values that were current when it was chosen

#### Scenario: Deleting the record in the address book leaves a draft notification unchanged, but removes it from the picker
**ID**: SCN-ADDR-002-B
- **GIVEN** a role's address has been chosen for a draft notification from the address book
- **WHEN** that address record is deleted from the address book
- **THEN** that role's row still shows the address as it was chosen, and no error is shown
- **AND** the deleted address no longer appears when searching the picker

### Requirement: A copied address can be edited on the notification without changing the address book
**ID**: REQ-ADDR-014
The system MUST let the user edit the details of an address copied onto the notification, for each consignment role, wherever that address is shown with its actions. Each copied address MUST offer both choosing a different address from the book and editing its details on this notification. An edit MUST change only this notification — never the address book or any other notification — and MUST apply the address book's own field rules and error messages. For the consignee, importer and place of destination, the Country list MUST offer United Kingdom alone; for the place of origin and consignor, it MUST offer every country the address book offers.

#### Scenario: Editing a copied address changes only this notification
**ID**: SCN-ADDR-014-A
- **GIVEN** a role's address has been chosen for a draft notification from the address book
- **WHEN** the user chooses to edit that address's details, changes them and saves
- **THEN** the notification shows the edited details
- **AND** the address book record and the user's other notifications are unchanged

#### Scenario: The edit form opens with the copied details, including the county
**ID**: SCN-ADDR-014-B
- **GIVEN** a role's address has been chosen for a draft notification
- **WHEN** the user chooses to edit that address's details
- **THEN** the form shows name, both address lines, town or city, county, postcode, country, phone number and email, filled in with the copied values

#### Scenario: An edit that breaks the address book's rules is refused with its messages
**ID**: SCN-ADDR-014-C
- **GIVEN** the user is editing a copied address
- **WHEN** they save with a required field empty, a field too long, an email in the wrong format, or a country not in the list
- **THEN** the save is refused, the address book's message for that rule is shown at the top of the page and against the field, and nothing is saved

#### Scenario: Cancelling an edit leaves the copy unchanged
**ID**: SCN-ADDR-014-D
- **GIVEN** the user is editing a copied address and has changed a field
- **WHEN** they cancel
- **THEN** they return to where they came from and the address is as it was before

#### Scenario: A copied address offers both choosing another address and editing its details
**ID**: SCN-ADDR-014-E
- **GIVEN** a role's address has been chosen for a draft notification
- **WHEN** the user views that role on the consignment addresses page
- **THEN** they can choose a different address from the book and they can edit this address's details, as two separate actions
- **AND** a role with no address chosen offers only adding one

#### Scenario: An edit is held to the address book's field rules
**ID**: SCN-ADDR-014-F
- **GIVEN** the user is editing a copied address
- **WHEN** the edit is checked
- **THEN** name, address line 1, town or city, postcode, country, phone number and email are required, and address line 2 and county are optional
- **AND** each field is held to the address book's length limit, the email must be in the correct format, and the country must be one from the list

#### Scenario: An edit with a phone number holding anything but digits, spaces and + ( ) - is refused
**ID**: SCN-ADDR-014-G
- **GIVEN** the user is editing a copied address for any consignment role
- **WHEN** they save with a phone number holding a letter
- **THEN** the save is refused, "Enter a phone number, like 01632 960 001, 07700 900 982 or +44 808 157 0192" is shown at the top of the page and against the phone number field, and nothing is saved
- **AND** a phone number over 20 characters is refused with "Phone number must be 20 characters or fewer" instead

#### Scenario: An edit with a phone number of digits, spaces and + ( ) - is saved
**ID**: SCN-ADDR-014-H
- **GIVEN** the user is editing a copied address for any consignment role
- **WHEN** they save with a phone number of 20 characters using digits, spaces, "+", "(", ")" and "-"
- **THEN** the edit is saved with that phone number

#### Scenario: A consignee, importer or place of destination edit offers United Kingdom alone
**ID**: SCN-ADDR-014-I
- **GIVEN** a consignee, importer or place of destination address has been copied onto a draft notification
- **WHEN** the user chooses to edit that address's details
- **THEN** the Country list offers "Select a country" then "United Kingdom", and no other country
- **AND** "United Kingdom" is selected for a copy held in the United Kingdom

#### Scenario: A consignee, importer or place of destination edit with a country other than United Kingdom is refused
**ID**: SCN-ADDR-014-J
- **GIVEN** the user is editing a copied consignee, importer or place of destination address, including one held outside the United Kingdom
- **WHEN** they save with a country other than United Kingdom, such as France
- **THEN** the save is refused, "Enter a country" is shown at the top of the page and against the country field, and nothing is saved
- **AND** the Country list still offers "Select a country" then "United Kingdom" alone

#### Scenario: A place of origin or consignor edit offers every address book country and saves one outside the United Kingdom
**ID**: SCN-ADDR-014-K
- **GIVEN** the user is editing a copied place of origin or consignor address
- **WHEN** the edit form is shown
- **THEN** the Country list offers every country the address book offers
- **WHEN** they save with a country outside the United Kingdom from that list, such as the United States
- **THEN** the edit is saved with that country

#### Scenario: A consignee, importer or place of destination copy held outside the United Kingdom opens with no country selected
**ID**: SCN-ADDR-014-L
- **GIVEN** a consignee, importer or place of destination address held outside the United Kingdom has been copied onto a draft notification
- **WHEN** the user chooses to edit that address's details
- **THEN** no country is selected in the Country list

### Requirement: A submitted notification keeps its copied addresses, through amendment and cancellation
**ID**: REQ-ADDR-013
Once a notification is SUBMITTED, the system MUST show the address details copied onto it, and amending or cancelling an amendment MUST NOT replace them with the address book's current record.

#### Scenario: A submitted notification's address is unaffected by a later edit to the record
**ID**: SCN-ADDR-013-A
- **GIVEN** a notification has been submitted with a role's address chosen from the address book
- **WHEN** that address record is later edited in the address book
- **THEN** the submitted notification still shows the details as they were copied

#### Scenario: Amending a submitted notification keeps its copied addresses
**ID**: SCN-ADDR-013-B
- **GIVEN** a submitted notification's address record has since been edited in the address book
- **WHEN** the user starts amending that notification
- **THEN** the role's details still show what was copied onto the notification, not the address book's current record
- **WHEN** the user cancels the amendment
- **THEN** the role's details still show what was copied

#### Scenario: Deleting the record behind a submitted notification's role leaves it unaffected
**ID**: SCN-ADDR-013-C
- **GIVEN** a notification has been submitted with a role's address chosen from the address book
- **WHEN** that address record is later deleted from the address book
- **THEN** the submitted notification, and an amendment of it, still show that role's details in full, and no error is shown

### Requirement: The review page blocks submission while a copied address breaks the address book's rules
**ID**: REQ-ADDR-005
The system MUST refuse to continue past the review page, and refuse the submit, while any copied address on the notification breaks the address book's field rules, and MUST guide the user to edit that address on a draft; while the notification is being amended the review opens without naming the role and names it once Continue is refused (`live-animals/journey-pages/check-your-answers` REQ-CYA-012).

#### Scenario: An address that breaks the rules is named on the review page and blocks submission until corrected
**ID**: SCN-ADDR-005-A
- **GIVEN** a draft notification has a copied address that breaks the address book's rules
- **WHEN** the user opens the review page
- **THEN** an error naming that role is shown at the top of the page and against the role's own row, with the address still shown
- **AND** attempting to continue past the review page, or to submit, is refused
- **WHEN** the user follows the error to edit that address and corrects it
- **THEN** the error clears and the notification can then be submitted

### Requirement: Choosing a role's address offers a search of the role's list, reporting how many matched
**ID**: REQ-ADDR-006
The system MUST let the user search the role's list when choosing an address for any consignment role, place of origin included, narrowing the list to the matching records. A record MUST match when its name, its address or its country's name contains the search term. It MUST report under the heading "Select an address" how many were shown out of how many the role's list holds, and offer the addresses as one group with that name. The search box MUST be labelled "Search" with the hint "Name, address or country", and run on the server from the "Search" button or Enter.

#### Scenario: Searching narrows the list and reports the count
**ID**: SCN-ADDR-006-A
- **GIVEN** the user is choosing an address for a consignment role
- **WHEN** they search for a term matching two records in the book
- **THEN** only the matching records are listed
- **AND** under the heading "Select an address" the page reads "Showing 2 out of 2 results"

#### Scenario: Searching for a country's name lists the role's addresses in that country
**ID**: SCN-ADDR-006-E
- **GIVEN** the user is choosing an address for a consignment role, place of origin included
- **WHEN** they search for the name of a country, such as "France" or "United Kingdom"
- **THEN** the list is narrowed to the role's addresses in that country, whether or not the name or address holds the country's name
- **AND** the page reports how many were found

#### Scenario: Clearing the search restores the role's whole list, from its first page
**ID**: SCN-ADDR-006-B
- **GIVEN** the user has searched the role's list
- **WHEN** they clear the search and search again with nothing entered
- **THEN** the first page of the role's whole list is shown again

#### Scenario: Without JavaScript, Enter in the search box narrows the list
**ID**: SCN-ADDR-006-C
- **GIVEN** the user is choosing an address for a consignment role with JavaScript off
- **WHEN** they enter a term in the search box and press Enter
- **THEN** only the matching records are listed
- **AND** the search box still holds the term

#### Scenario: The listed addresses are one group named "Select an address"
**ID**: SCN-ADDR-006-D
- **GIVEN** the user is choosing an address for a consignment role
- **WHEN** they view the list
- **THEN** every listed address belongs to one group named "Select an address"

### Requirement: Saving a role's address with nothing chosen is not refused, and an address not in the book is
**ID**: REQ-ADDR-007
The system MUST NOT refuse a role's address page when nothing has been chosen: it MUST return to the consignment addresses page without an error, committing nothing, so the role stays empty or keeps the address it held. It MUST refuse a chosen address that is not in the address book, or no longer in it, with the role's error, and MUST focus the first address in the list when the user follows the error, or the search field when the list is empty.

#### Scenario: Saving with nothing selected returns to the consignment addresses page with the role still empty
**ID**: SCN-ADDR-007-A
- **GIVEN** the user is choosing an address for a consignment role that holds no address yet
- **WHEN** they save without selecting an address
- **THEN** they return to the consignment addresses page with no error
- **AND** the role still shows no address added

#### Scenario: An address not in the book is refused and the first address is focused
**ID**: SCN-ADDR-007-B
- **GIVEN** the user is choosing an address for a consignment role and submits an address that is not in the book
- **WHEN** the save is attempted
- **THEN** an error is shown naming that role, and nothing is saved
- **WHEN** they follow the error
- **THEN** the first address in the list is focused, with none checked, and the search term they entered is kept

#### Scenario: Saving with nothing selected keeps the address the role already holds
**ID**: SCN-ADDR-007-C
- **GIVEN** a consignment role holds an address whose details have been edited on the notification, so no row is checked
- **WHEN** the user reopens the list and saves without selecting another
- **THEN** they return to the consignment addresses page, where the role still shows the address it held

#### Scenario: An address not in the book is refused after a search that matched nothing, and the search field is focused
**ID**: SCN-ADDR-007-D
- **GIVEN** the user is choosing an address for a consignment role and a search has matched nothing
- **WHEN** they save with an address id that the book no longer holds
- **THEN** the role's error is shown, and following it focuses the search field
- **AND** the search field still holds the term

### Requirement: A search with no matches shows its own empty state
**ID**: REQ-ADDR-008
The system MUST show an empty-state message in place of the results count when a search matches nothing, and MUST keep the search term in the search field.

#### Scenario: A search with no matches shows an empty state and preserves the term
**ID**: SCN-ADDR-008-A
- **GIVEN** the user is choosing an address for a consignment role
- **WHEN** they search for a term that matches nothing
- **THEN** an empty-state message is shown in place of the count, and the search field still holds the term they searched for

### Requirement: A listed address opens in the INS address book, whose Back returns to the same list
**ID**: REQ-ADDR-009
When the address book service is available, the system MUST end each listed address with a 'View' link, named for screen readers by the address name, that opens it in the INS address book. Its Back link MUST return the user to the same list of the same notification, with its search, page and chosen address, and, when opened to change an answer, saving MUST still return them where a change of answer does.

#### Scenario: View opens the address in the INS address book and Back returns to the list with its search
**ID**: SCN-ADDR-009-A
- **GIVEN** the user is choosing an address for a consignment role, the address book service is available, and they have searched for an address
- **WHEN** they follow that address's 'View' link
- **THEN** the address opens in the INS address book
- **WHEN** they select Back
- **THEN** they return to the same list of the same notification, with their search still applied

#### Scenario: Back from View keeps the chosen address checked while changing an answer
**ID**: SCN-ADDR-009-B
- **GIVEN** the address book service is available, and the user opened the list to change a role's address and chose an address
- **WHEN** they follow an address's 'View' link and then select Back
- **THEN** the list is shown again with their chosen address still checked, and saving returns them where a change of answer does

#### Scenario: Each address ends with only a View link
**ID**: SCN-ADDR-009-C
- **GIVEN** the user is choosing an address for a consignment role, and the address book service is available
- **WHEN** the list is shown
- **THEN** each address's last column holds a single 'View' link, announced with the address's name, and nothing else

### Requirement: Reopening the list shows the address already chosen checked, and keeps it on save
**ID**: REQ-ADDR-011
The system MUST name the record a role's address was chosen from above the results as "Selected address: <name>" whenever the picker holds one as chosen — saved, carried in the query string or just posted — on every page and after a search, show it as the checked row on the page that holds it, and keep the address already on the notification when they save again. It MUST show no row checked, and name no address above the results, once the address's details have been edited on the notification, or once that record has been deleted from the address book. This MUST hold without relying on client-side JavaScript.

#### Scenario: Reopening the list names the saved choice above the results, checks its row, and keeps it on save
**ID**: SCN-ADDR-011-A
- **GIVEN** the user has chosen an address and saved it
- **WHEN** they reopen the list to change it
- **THEN** the list names that address above the results
- **WHEN** they reach the page holding it
- **THEN** its row is checked
- **WHEN** they save without choosing another
- **THEN** the role's row still shows the address they originally chose

#### Scenario: Reopening the list shows no row checked once the address is edited here or deleted from the book
**ID**: SCN-ADDR-011-B
- **GIVEN** the user has chosen an address and saved it
- **AND** they have since edited its details on the notification, or the record has been deleted from the address book
- **WHEN** they reopen the list to change it
- **THEN** the list opens with no row checked

### Requirement: The list spans the content column and shows each address on its own lines
**ID**: REQ-ADDR-015
The system MUST lay the list of addresses for a consignment role across the full width of the content column. It MUST show each address's street lines on their own lines, then its town or city, county and postcode together on one line, joined by commas, with blank parts left out. The country has its own column.

#### Scenario: An address shows its street lines, then its town, county and postcode on one line
**ID**: SCN-ADDR-015-A
- **GIVEN** the address book holds an address with two street lines, a town, a county and a postcode
- **WHEN** the user finds it on the list for a consignment role
- **THEN** its address shows each street line on its own line, then the town, county and postcode on one line, for example 'Carlisle, Cumbria, CA1 3CC'

#### Scenario: Blank parts are left out
**ID**: SCN-ADDR-015-B
- **GIVEN** an address has no second street line and no county
- **WHEN** it is listed
- **THEN** it shows its street line, then its town and postcode on one line, for example 'Leeds, LS1 6HB', with no blank line

#### Scenario: The list spans the full content column
**ID**: SCN-ADDR-015-C
- **GIVEN** the user is choosing an address for a consignment role
- **WHEN** the list is shown
- **THEN** it spans the full width of the content column

### Requirement: In stub mode a listed address ends at its country, with no View link
**ID**: REQ-ADDR-016
When the address book service is not available (stub mode), the system MUST end each listed address at its country, with no 'View' link.

#### Scenario: Each address ends at its country, with no View link, in stub mode
**ID**: SCN-ADDR-016-A
- **GIVEN** the user is choosing an address for a consignment role, and the address book service is not available (stub mode)
- **WHEN** the list is shown
- **THEN** the list's columns end at Country, and each address's last column holds its country, with no 'View' link
