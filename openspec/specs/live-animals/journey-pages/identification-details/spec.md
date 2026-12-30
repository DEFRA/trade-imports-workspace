# Identification Details Page Specification

## Purpose

**Maturity**: detailing

**Page**: animalIdentification

The identifier records entered for the animals of each species on a consignment: the page that groups identification into one section per commodity with one card per species, captures one record at a time, and limits how many records a species may hold. The page is titled "Identification details".

## Requirements

### Requirement: The page opens with a summary of every commodity the notification holds, above one section per commodity
**ID**: REQ-IDENT-001
The system MUST show, above the identification sections, a summary table with one row per chosen commodity — one row per chosen species under commodity code 01061900 — listing its code, the labels of its species and its number of animals (the total of that commodity's species), and MUST offer a Change link from each summary row back to commodity selection, showing what is already chosen, where saving returns the user to identification details.

#### Scenario: The summary lists every commodity with its species and a change link, ahead of the sections
**ID**: SCN-IDENT-001-A
- **GIVEN** the user has chosen more than one commodity
- **WHEN** they open the identification details page
- **THEN** a summary table headed Commodity code, Species and Number of animals lists every commodity, ahead of the identification sections
- **AND** each row offers a Change link that opens commodity selection

#### Scenario: Two species of one commodity share a row listing both labels and their total
**ID**: SCN-IDENT-001-B
- **GIVEN** the user has chosen two species under one commodity (for example, two cattle species with 2 and 3 animals)
- **WHEN** they open the identification details page
- **THEN** the summary shows one row for that commodity code, listing both labels
- **AND** its number of animals is the total of the two species

#### Scenario: Each species under commodity code 01061900 has its own row
**ID**: SCN-IDENT-001-C
- **GIVEN** the user has chosen a species under commodity code 01061900 (for example, a cat) and a species under another commodity
- **WHEN** they open the identification details page
- **THEN** the summary shows that species on its own row, with its label and its own number of animals

#### Scenario: Adding a commodity from a summary row's Change returns to identification details listing it
**ID**: SCN-IDENT-001-D
- **GIVEN** the user is on the identification details page
- **WHEN** they follow Change on a summary row
- **THEN** commodity selection shows the commodities already chosen
- **WHEN** they choose a further commodity and save and continue
- **THEN** identification details is shown, and its summary lists the added commodity

#### Scenario: Removing a commodity from a summary row's Change returns to identification details without it
**ID**: SCN-IDENT-001-E
- **GIVEN** the user is on the identification details page with more than one commodity chosen
- **WHEN** they follow Change on a summary row, untick that commodity and save and continue
- **THEN** identification details is shown, and its summary lists only the commodities left

### Requirement: The page asks for one animal's identifiers per species card, and the card's save button says what is left on the line
**ID**: REQ-IDENT-002
The system MUST ask the user for the identifiers of a single animal on a card scoped to one species within its commodity section, with the card's own save button the last thing the card asks for, and MUST label that button for what the line still owes — a save-and-add-another action while more than one animal is outstanding, a save-and-finish action on the last outstanding animal, and no card button at all on a line of one animal, whose record the page's own Save and continue captures.

#### Scenario: A line of several animals offers add-another, then finish on the last
**ID**: SCN-IDENT-002-A
- **GIVEN** the user has reached the identification details page for a commodity line declared as more than one animal
- **WHEN** the page loads, and again after each record is saved
- **THEN** it asks for that animal's identifiers, offering a save-and-add-another action while more than one animal is outstanding
- **AND** on the last outstanding animal the same button reads save-and-finish instead

#### Scenario: A line of one animal has no card button and saves on Save and continue
**ID**: SCN-IDENT-002-B
- **GIVEN** the user has reached the identification details page for a commodity line declared as one animal
- **WHEN** the page loads
- **THEN** it asks for that animal's identifiers, with no save-and-add-another or save-and-finish action on the card
- **AND** the page's own Save and continue is offered, and saves the record

#### Scenario: A card ends with the identifier fields and its save control, asking nothing else
**ID**: SCN-IDENT-002-C
- **GIVEN** the user has reached the identification details page for a cat, dog or ferret line
- **WHEN** the page loads
- **THEN** the card asks only for that commodity's identifier fields, ending with its save control

### Requirement: Each card offers a way to change that species' declared animal count, and a way to add a further commodity
**ID**: REQ-IDENT-003
The system MUST offer, on every species card, a Change number of animals link, naming that species to screen readers, that opens commodity details with that species' number-of-animals field ready to edit, and MUST offer an Add another commodity link — reachable while there are still commodities to identify, not only once none remain — that opens commodity selection, where saving returns the user to identification details.

#### Scenario: Change number of animals opens commodity details on that line
**ID**: SCN-IDENT-003-A
- **GIVEN** the user has more than one species to identify
- **WHEN** they follow Change number of animals on one species' card
- **THEN** the link's accessible name names that species
- **AND** commodity details opens, showing that species' currently declared count

#### Scenario: Add another commodity is offered while cards still need identifying
**ID**: SCN-IDENT-003-B
- **GIVEN** the user has a commodity still to identify
- **WHEN** they follow Add another commodity
- **THEN** commodity selection opens
- **AND** saving there returns to identification details

### Requirement: The identifier fields start empty for each new record, and a saved record's answers show again when the notification is reopened
**ID**: REQ-IDENT-004
The system MUST leave the identifier fields empty when the page is opened for a new record, so a previous animal's details are never carried into the next, and MUST show a saved record's answers again when the notification is reopened at the page.

#### Scenario: A new identifier record opens with empty fields
**ID**: SCN-IDENT-004-A
- **GIVEN** the user has reached the identification details page for a new record
- **WHEN** the page loads
- **THEN** the identifier fields are empty

#### Scenario: Reopening the notification shows a saved record's free-text answers again
**ID**: SCN-IDENT-004-B
- **GIVEN** a commodity line with no identifier of its own has a saved record holding both Identification details and Description
- **WHEN** the user reopens the notification at the identification details page
- **THEN** the saved-animals table shows both values for that record

### Requirement: A valid identifier is accepted
**ID**: REQ-IDENT-005
The system MUST accept an identifier record once a valid identifier has been entered, saving it without error.

#### Scenario: Entering a valid identifier and saving succeeds without error
**ID**: SCN-IDENT-005-A
- **GIVEN** the user is on the identification details page
- **WHEN** they enter a valid identifier and save, with Save and continue on a line of one animal or the card's save-and-finish on the last of several
- **THEN** the record is saved and no error summary is shown

### Requirement: The fields offered for an animal depend on its commodity and its species, and a commodity asked for additional details is offered a description and identification details alongside any identifiers of its own
**ID**: REQ-IDENT-006
The system MUST show only the fields that a given commodity and species are asked for, in the order that commodity asks for them: its identifiers first, then its classification, then "Description" and "Identification details", then its hatching date, each where the commodity is asked for it. A commodity with no identifier of its own is still asked for whichever of those remaining fields the mapping gives it — pigeons (01063910) are asked for a classification as well as the two free-text answers, snakes (01062000) for the free-text answers alone — and a commodity the mapping does not cover is asked for the two free-text answers, so that no identification card is ever left with no field on it.

#### Scenario: A commodity with typed identifiers shows only its own identifier fields
**ID**: SCN-IDENT-006-A
- **GIVEN** the user is entering identifier details for a commodity with its own typed identifiers (for example, cats)
- **WHEN** they view the entry form
- **THEN** only that commodity's identifier fields are shown
- **AND** identifier fields belonging to other commodities are not shown

#### Scenario: A commodity with no identifier of its own is asked for description then identification details
**ID**: SCN-IDENT-006-B
- **GIVEN** a commodity line whose commodity carries no identifier of its own (for example, snakes)
- **WHEN** the user views the identification details page
- **THEN** that line has an identification card asking for "Description" then "Identification details"

#### Scenario: A commodity asked for additional details is offered them after its own identifiers
**ID**: SCN-IDENT-006-E
- **GIVEN** a commodity line whose commodity carries identifiers of its own and is also asked for additional details (for example, ostriches)
- **WHEN** the user views the identification details page
- **THEN** that line has an identification card asking for "Microchip or transponder", "Leg ring or band", "Mark or clip", "Unique code", "Classification", "Description" then "Identification details"

#### Scenario: A commodity with no identifier of its own but a classification is asked for both
**ID**: SCN-IDENT-006-G
- **GIVEN** a commodity line whose commodity carries no identifier of its own but is given a classification (for example, pigeons)
- **WHEN** the user views the identification details page
- **THEN** that line has an identification card asking for "Classification", "Description" then "Identification details"

#### Scenario: Two species under one commodity code are offered different identifier fields
**ID**: SCN-IDENT-006-C
- **GIVEN** the user is entering identifier details for two species that share one commodity code, one of them the species the commodity's horse name is listed for
- **WHEN** they view each species' entry form
- **THEN** the listed species' form offers the horse name field as well as the fields the code lists for every species
- **AND** the other species' form offers only the fields the code lists for every species, with no horse name field

#### Scenario: A cattle card's identifier fields are shown in the order cattle asks for them
**ID**: SCN-IDENT-006-D
- **GIVEN** the user is entering identifier details for a cattle line
- **WHEN** they view the entry form
- **THEN** the fields are shown in the order Passport, Ear tag, then Identification number

#### Scenario: A day-old-chick card asks for every kind of field, in the mapping's order
**ID**: SCN-IDENT-006-F
- **GIVEN** the user is entering identifier details for a day-old-chick line
- **WHEN** they view the entry form
- **THEN** the fields are shown in the order Flock ID, Classification, Description, Identification details, Hatching date

### Requirement: A field is asked in the form its kind calls for, and a date must be a real calendar date
**ID**: REQ-IDENT-024
The system MUST ask a typed identifier as a text box, a classification as a dropdown of its commodity's own values led by a prompt to choose one, and a hatching date as a date field with an example hint. It MUST refuse a hatching date that is not a real calendar date, showing back what was typed, and MUST read a saved classification back by its label and a saved hatching date back as d/m/yyyy text — day and month as entered, unpadded, the same as every other date the journey reads back — on the entry card's saved-animals table. It MUST refuse a classification that is not on that commodity's own list.

#### Scenario: A hatching date that is not a real calendar date is refused
**ID**: SCN-IDENT-024-A
- **GIVEN** the user is entering identifier details for a day-old-chick line
- **WHEN** they enter a hatching date that is not a real calendar date and save
- **THEN** the save is refused with an error naming the hatching date, the typed value is shown back, and no record is saved

#### Scenario: A classification that is not on the commodity's own list is refused
**ID**: SCN-IDENT-024-C
- **GIVEN** the user is entering identifier details for a day-old-chick line
- **WHEN** a classification that is not on the poultry list is submitted and the record is saved
- **THEN** the save is refused with the error "Select a classification from the list" on the classification field, and no record is saved

#### Scenario: A saved classification and hatching date are read back as the user would say them
**ID**: SCN-IDENT-024-B
- **GIVEN** an animal on a day-old-chick line has been saved with a classification chosen and a real hatching date entered
- **WHEN** the user reopens the identification details page
- **THEN** the saved-animals table shows the classification by its label, not its stored code, and the hatching date as d/m/yyyy text

### Requirement: Identifier records for a species are capped at its declared animal count
**ID**: REQ-IDENT-007
The system MUST let the user add identifier records up to the declared number of animals for a species, except for a commodity identified once per species (see `live-animals/journey-obligations/commodity-selection`), whose card MUST accept one record however many animals it declares, MUST leave only the saved-animals table on its card once that cap is reached — no entry form, no card button and no completion message — keeping the saved records removable, MUST keep an over-count message on the card when its records exceed a lowered declared count, judged against the declared count and not the one-record cap, so a card of a commodity identified once per species holding several records for a larger declared count shows none, and MUST block lowering the declared count below the number of identifier records already entered.

#### Scenario: Reaching the declared count leaves only the saved-animals table
**ID**: SCN-IDENT-007-A
- **GIVEN** a species has a declared count of two animals and one identifier record has been added
- **WHEN** the user adds the second identifier record
- **THEN** that species' card shows only its saved-animals table with both records removable, and no entry form, "save and add another" option or completion message
- **WHEN** the user removes one of the saved records
- **THEN** the entry form reopens, ready for a replacement record

#### Scenario: Lowering the declared count below the number of identifier records is blocked
**ID**: SCN-IDENT-007-B
- **GIVEN** a species has two identifier records already entered
- **WHEN** the user lowers that species' declared animal count to one and tries to save
- **THEN** the save is blocked with an error naming the species by its label and explaining that identifier records must be removed, or the higher count kept
- **AND** following the error opens that species' card within its commodity section
- **WHEN** the user removes enough records to be at or under the new count
- **THEN** the lower count then saves successfully

#### Scenario: A chicken line declaring many animals asks for one set of fields
**ID**: SCN-IDENT-007-C
- **GIVEN** a chicken line declaring 500 animals with no record saved
- **WHEN** the user views its card
- **THEN** the card shows one set of the fields its commodity is asked for, with no "save and add another" or "save and finish" option on the card
- **WHEN** the user saves one record for it
- **THEN** the card shows only its saved-animals table, holding that one record

#### Scenario: A commodity identified once per species holding several records for a larger count shows no over-count message
**ID**: SCN-IDENT-007-D
- **GIVEN** a chicken line declaring 500 animals already holds 3 saved records
- **WHEN** the user views its card
- **THEN** the card shows its saved-animals table of 3 records, no entry form and no over-count message

### Requirement: Every animal record must carry at least one identifier
**ID**: REQ-IDENT-008
The system MUST require each animal record to carry at least one of the identifying answers open to it — a microchip, passport, tattoo, ear tag, identification number, flock ID, leg ring or band, mark or clip, unique code or horse name, where its commodity asks for one, and a description, identification details, an egg mark, an identification mark or a batch number, where its commodity asks for those — and MUST leave the Identification details task on Overview reading "To do" while any record carries none, or while any commodity line holds fewer records than the record-count rule in `live-animals/journey-obligations/commodity-selection` asks of it. The task reads "Complete" only once every line holds the records that rule asks for, each carrying an identifier. A classification, or any date the record is asked for — a hatching, collection or production date — on its own does not satisfy this floor.

#### Scenario: A record carrying no identifier leaves the Identification details task To do
**ID**: SCN-IDENT-008-A
- **GIVEN** a notification holds an animal record carrying none of the identifiers open to it
- **WHEN** the user opens Overview
- **THEN** the Identification details task reads "To do"

#### Scenario: A record on a commodity with no identifier of its own, carrying neither free-text answer, leaves the task To do
**ID**: SCN-IDENT-008-B
- **GIVEN** a notification holds an animal record on a commodity with no identifier of its own, carrying neither Identification details nor Description
- **WHEN** the user opens Overview
- **THEN** the Identification details task reads "To do"

#### Scenario: A classification or a hatching date on its own does not satisfy the floor
**ID**: SCN-IDENT-008-C
- **GIVEN** a notification holds an animal record carrying only a classification, or only a hatching date
- **WHEN** the user opens Overview
- **THEN** the Identification details task reads "To do"

#### Scenario: A line holding fewer identified records than the animals it declares leaves the task To do
**ID**: SCN-IDENT-008-D
- **GIVEN** a notification whose cattle line declares 3 animals and holds 1 record carrying an ear tag
- **WHEN** the user opens Overview
- **THEN** the Identification details task reads "To do"

#### Scenario: A line holding an identified record for every animal it declares completes the task
**ID**: SCN-IDENT-008-E
- **GIVEN** a notification whose cattle line declares 3 animals and holds 3 records, each carrying an ear tag
- **WHEN** the user opens Overview
- **THEN** the Identification details task reads "Complete"

#### Scenario: A commodity identified once per species completes the task with one identified record
**ID**: SCN-IDENT-008-F
- **GIVEN** a notification whose chicken line declares 500 animals and holds 1 record carrying a flock ID
- **WHEN** the user opens Overview
- **THEN** the Identification details task reads "Complete"

#### Scenario: A commodity identified once per species with no record leaves the task To do
**ID**: SCN-IDENT-008-G
- **GIVEN** a notification whose chicken line declares 500 animals and holds no record
- **WHEN** the user opens Overview
- **THEN** the Identification details task reads "To do"

### Requirement: Saving a record with no field filled in at all is refused, focusing the species' first field
**ID**: REQ-IDENT-009
The system MUST refuse a card's save button when every field on that card is left blank, and MUST focus the species' first field when the resulting error is followed. A record holding only a classification, or only a hatching date, is not blank, so it saves — and the Identification details task stays "To do", as REQ-IDENT-008 requires.

#### Scenario: An entirely blank record links to and focuses the first field
**ID**: SCN-IDENT-009-A
- **GIVEN** the user is entering identifier details for a species and fills in none of its fields
- **WHEN** they press that card's save button
- **THEN** the save is refused
- **WHEN** they follow the resulting error
- **THEN** that species' first field is focused, and remains empty

#### Scenario: A record holding only a classification saves, and the task stays To do
**ID**: SCN-IDENT-009-E
- **GIVEN** the user is entering identifier details for a day-old-chick line and chooses a classification, leaving every other field blank
- **WHEN** they press that card's save button
- **THEN** the record is saved with no error and appears in the saved-animals table
- **WHEN** the user opens Overview
- **THEN** the Identification details task reads "To do"

#### Scenario: A species' own refusal does not depend on another species' card holding a value
**ID**: SCN-IDENT-009-B
- **GIVEN** one species' card holds a filled field and another species' card holds none
- **WHEN** the blank card's own save button is pressed
- **THEN** that card's save is refused, with that species' first field focused when the resulting error is followed
- **AND** the filled card has no animal saved and its field keeps its value

#### Scenario: A page with every field blank passes Save and continue and Save and return to overview
**ID**: SCN-IDENT-009-C
- **GIVEN** every field on the page is blank
- **WHEN** the user presses Save and continue or Save and return to overview
- **THEN** no refusal is shown and the user is taken on
- **AND** no animal record is saved

#### Scenario: A blank save on a species' last animal still to enter is refused and that animal stays to enter
**ID**: SCN-IDENT-009-D
- **GIVEN** a species whose earlier animals are saved and whose card offers "Save and finish" for its last animal still to enter, with every field on that card blank
- **WHEN** the user presses "Save and finish"
- **THEN** the save is refused, the species' first field carries the error, and that animal is still to enter with its saved animals unchanged

### Requirement: A typed identifier value has a maximum length
**ID**: REQ-IDENT-010
The system MUST reject a typed identifier value of more than 58 characters in a form that a save submits, with the message "<identifier> must be 58 characters or less" naming the field by the label the page shows — "Microchip or transponder", "Passport", "Tattoo", "Ear tag", "Identification number", "Flock ID", "Leg ring or band", "Mark or clip", "Unique code", "Horse name", "Identification details" or "Description" — MUST link the resulting error to and focus the field, MUST preserve the over-length value, and MUST save a value of 58 characters typed with spaces around it without them.

#### Scenario: An over-length identifier value blocks the save with the value preserved
**ID**: SCN-IDENT-010-A
- **GIVEN** the user enters a typed identifier value of more than 58 characters in a form that the save they press submits
- **WHEN** they try to save
- **THEN** the save is blocked and the error summary and the field read "Microchip or transponder must be 58 characters or less" (or the same for any other typed identifier, named by its own label), linking to and focusing that field
- **AND** the over-length value is still shown

#### Scenario: A 58-character value typed with surrounding spaces saves without them
**ID**: SCN-IDENT-010-B
- **GIVEN** the user types an identifier of exactly 58 characters with spaces before and after it
- **WHEN** they press the card's save button
- **THEN** the record is saved with no error, and the saved identifier carries no surrounding spaces

#### Scenario: An over-length free-text fallback value blocks the save, and 58 characters saves
**ID**: SCN-IDENT-010-C
- **GIVEN** a commodity line with no identifier of its own
- **WHEN** the user types a value of more than 58 characters into Identification details or Description and tries to save
- **THEN** the save is blocked and the error summary and the field read "Identification details must be 58 characters or less" or "Description must be 58 characters or less", linking to and focusing that field
- **WHEN** they replace it with a value of 58 characters and save
- **THEN** the record is saved with no error

### Requirement: The saved-animals table is headed by every field asked of that species, whether or not a given record filled it in
**ID**: REQ-IDENT-014
The system MUST head the saved-animals table with a column for every field asked of that species, not only the ones a particular record happens to hold, naming each row by its species and its number among that species' records, MUST place it below the entry form and the card button while the species still has animals to enter, and MUST limit its columns to the animal column, one column per field the species is asked for, and the remove action.

#### Scenario: The table heads every field asked of that species
**ID**: SCN-IDENT-014-A
- **GIVEN** the user has saved one record for a species asked for more than one field
- **WHEN** they view the saved-animals table
- **THEN** it is headed with a column for every field asked of that species, not only the one the saved record used

#### Scenario: The saved-animals table sits below the entry form and the card button
**ID**: SCN-IDENT-014-B
- **GIVEN** a species has more animals to enter and one record saved
- **WHEN** the user views its card
- **THEN** the entry form and the card button come first and the saved-animals table follows below them

#### Scenario: A species asked for one field has a saved-animals table of that one column
**ID**: SCN-IDENT-014-C
- **GIVEN** a species is asked for one field only (for example, domestic rabbits, asked for a microchip or transponder alone)
- **WHEN** the user saves a record for it
- **THEN** its saved-animals table is headed with an Animal column, that one field's column and a Remove action, and no other column

#### Scenario: A species that needs a permanent address has a saved-animals table of its own identifiers alone
**ID**: SCN-IDENT-014-D
- **GIVEN** a species whose commodity and species pair needs a permanent address (for example, cats or ferrets)
- **WHEN** the user saves a record for it
- **THEN** its saved-animals table is headed by the animal column, each identifier the pair is asked for, and a Remove action

#### Scenario: A commodity asked for the free-text answers alone has a saved-animals table of those two
**ID**: SCN-IDENT-014-E
- **GIVEN** a commodity line asked for the two free-text answers and nothing else (for example, snakes)
- **WHEN** the user saves a record for it
- **THEN** its saved-animals table is headed by the animal column, Description, Identification details and a Remove action

### Requirement: A record can be removed from the saved-animals table
**ID**: REQ-IDENT-015
The system MUST let the user remove a saved animal record, taking it out of the table.

#### Scenario: Removing a saved record takes it out of the table
**ID**: SCN-IDENT-015-A
- **GIVEN** the user has a saved animal record
- **WHEN** they remove it
- **THEN** it no longer appears in the saved-animals table

### Requirement: An add submitted after the declared count is already reached is refused, naming the cap
**ID**: REQ-IDENT-016
The system MUST refuse an attempt to add a further record once a species' declared count has already been reached, MUST show an error naming that count, and MUST return the user to that species' card when the error is followed.

#### Scenario: An add beyond the reached cap is refused and returns to the card
**ID**: SCN-IDENT-016-A
- **GIVEN** a species' declared animal count has already been reached
- **WHEN** a further add is submitted for it regardless
- **THEN** it is refused, with an error naming the declared count
- **WHEN** the error is followed
- **THEN** that species' own card is shown

### Requirement: A heading reports progress toward the declared count for a species still being entered
**ID**: REQ-IDENT-017
The system MUST show a heading reporting how many of a species' declared animal count have been entered so far, for as long as its identification is incomplete, on a commodity identified per animal. A commodity identified once per species MUST show its fields with no progress heading.

#### Scenario: The heading reports progress and updates as records are added or removed
**ID**: SCN-IDENT-017-A
- **GIVEN** a species has a declared count of three and no records entered
- **WHEN** the user views its card
- **THEN** the heading reads "Enter details for Bos taurus (Domestic Cattle) 1 of 3" (for a cattle species)
- **AND** that count changes as records are added to or removed from the species

#### Scenario: A commodity identified once per species shows its fields with no progress heading
**ID**: SCN-IDENT-017-B
- **GIVEN** a chicken line declaring 500 animals with no record saved
- **WHEN** the user views its card
- **THEN** the card's only heading is the species' own, and its fields are shown below it

### Requirement: The back link returns to where the user came from
**ID**: REQ-IDENT-018
The system MUST return the user, when they follow the back link from the identification details page, to the page they saved and continued from, to Overview when they opened it from its Overview task, and to the review when they opened it from a Change link on the review, as `live-animals/journey-flow` describes. That page is Commodity details.

#### Scenario: After Save and continue, the back link opens the page before
**ID**: SCN-IDENT-018-A
- **GIVEN** the user reached the identification details page by saving and continuing from Commodity details
- **WHEN** they follow the back link
- **THEN** that page is shown

#### Scenario: The back link opens Overview when the page was opened from Overview
**ID**: SCN-IDENT-018-B
- **GIVEN** the user opened the identification details page from its task on Overview
- **WHEN** they follow the back link
- **THEN** Overview is shown

#### Scenario: The back link opens the review when the page was opened from a Change link
**ID**: SCN-IDENT-018-C
- **GIVEN** the review of a draft notification
- **WHEN** the user follows the Change link that opens the identification details page and then the back link
- **THEN** the review is shown

### Requirement: A notification with no commodity line never shows the page
**ID**: REQ-IDENT-019
The system MUST pass the user on, without showing the identification details page, when the notification holds no commodity line.

#### Scenario: A notification with no commodity line carries on past the page
**ID**: SCN-IDENT-019-A
- **GIVEN** the notification holds no commodity line
- **WHEN** the identification details page is requested directly
- **THEN** commodity selection is shown instead, and the page itself is never rendered

### Requirement: Identification is shown as one section per commodity holding one card per species
**ID**: REQ-IDENT-020
The system MUST show identification as one section per commodity code, headed with the code, holding one card per selected species that has a number of animals, in the order their species are listed for selection, each headed by the species label with a Change number of animals link, and MUST show no card for a species with no number of animals.

#### Scenario: A commodity with two species shows one section holding two cards
**ID**: SCN-IDENT-020-A
- **GIVEN** the user has chosen two cattle species, each with a number of animals, and a horse
- **WHEN** they open the identification details page
- **THEN** a section headed "0102" holds one card for each cattle species, each headed by its label
- **AND** a separate section holds the horse's card

#### Scenario: A species with no number of animals has no card
**ID**: SCN-IDENT-020-B
- **GIVEN** a species that has identifier fields but no number of animals
- **WHEN** the user opens the identification details page
- **THEN** the summary lists that species and no card or entry form is shown for it

### Requirement: A card's button and Enter save every species typed in, and the page's save buttons save only species of one animal
**ID**: REQ-IDENT-021
The system MUST, when a card's button is pressed, validate every species form and save each one holding a value, so that a value typed into another species' form is never dropped, and reload with the saved forms empty. The system MUST, when any form fails validation, save nothing and keep every typed value in its field. The system MUST, when Enter is pressed, validate and save every species form holding a value, and return the user to identification details when a species with more than one animal was saved. The system MUST, on Save and continue or Save and return to overview, validate and save only the forms of species with one animal.

#### Scenario: A card button saves every species typed in
**ID**: SCN-IDENT-021-A
- **GIVEN** a valid ear tag is typed into one species' form and a different valid ear tag into another species' form
- **WHEN** the user presses the first species' card button
- **THEN** both species' animals are saved and no error summary is shown
- **AND** both forms reload empty

#### Scenario: Save and continue saves a species of one animal and not a species of several
**ID**: SCN-IDENT-021-B
- **GIVEN** identifiers are typed into the form of a species with one animal and of a species with two animals
- **WHEN** the user presses Save and continue
- **THEN** the one-animal species' record is saved
- **AND** the two-animal species has no record saved, and its card still asks for its first animal

#### Scenario: Enter saves a species of several animals and stays on identification details
**ID**: SCN-IDENT-021-C
- **GIVEN** a valid identifier is typed into the form of a species with more than one animal
- **WHEN** the user presses Enter in that field
- **THEN** that animal is saved and identification details is shown again
- **AND** that species' saved-animals table lists the record, its form is empty, and its heading reports the next animal

#### Scenario: Enter with an over-length identifier in a species of several animals is blocked and keeps the value
**ID**: SCN-IDENT-021-D
- **GIVEN** an over-length ear tag is typed into the form of a species with more than one animal
- **WHEN** the user presses Enter in that field
- **THEN** nothing is saved and the field shows its error
- **AND** the over-length value stays in the field

#### Scenario: Enter in a species that already has a saved animal leaves every other species' saved animals listed
**ID**: SCN-IDENT-021-E
- **GIVEN** one species with more than one animal already has one animal saved, and a second such species also already has one animal saved
- **WHEN** a valid identifier is typed into the first species' form and Enter is pressed in that field
- **THEN** the first species' saved-animals table lists both its original animal and the new one
- **AND** the second species' saved-animals table still lists only its own original animal, unchanged

#### Scenario: A card button with an over-length identifier in another species' form is blocked and keeps both values
**ID**: SCN-IDENT-021-F
- **GIVEN** an over-length ear tag is typed into one species' form and a valid ear tag into another species' form
- **WHEN** the user presses the second species' card button
- **THEN** nothing is saved and the first species' field shows its error
- **AND** both typed values stay in their fields

### Requirement: Every field a commodity is asked for is labelled with the words its saved-animals column uses, and only the hatching date carries a hint
**ID**: REQ-IDENT-022
The system MUST label every field a commodity is asked for with the same words that head its saved-animals column, and MUST show no hint text under any of them except the hatching date, which carries the example date REQ-IDENT-024 requires.

#### Scenario: A cattle card's fields carry their names and no hint
**ID**: SCN-IDENT-022-A
- **GIVEN** the user is entering identifier details for a species whose commodity declares an identifier (for example, cattle)
- **WHEN** they view the entry form
- **THEN** the fields are labelled "Passport", "Ear tag" and "Identification number"
- **AND** none of them shows hint text

#### Scenario: A commodity with no identifier of its own carries its names and no hint
**ID**: SCN-IDENT-022-B
- **GIVEN** the user is entering identifier details for a commodity with no identifier of its own and no classification (for example, snakes)
- **WHEN** they view the entry form
- **THEN** the fields are labelled "Description" and "Identification details"
- **AND** neither shows hint text

#### Scenario: Only the hatching date carries a hint
**ID**: SCN-IDENT-022-C
- **GIVEN** the user is entering identifier details for a day-old-chick line
- **WHEN** they view the entry form
- **THEN** the hatching date field shows the example date as its hint
- **AND** no other field on that card shows hint text

### Requirement: Identification details and Description are each optional
**ID**: REQ-IDENT-023
The system MUST accept a record on a commodity with no identifier of its own whichever one of Identification details and Description the user fills in, saving the animal either way.

#### Scenario: Filling Identification details alone saves the animal
**ID**: SCN-IDENT-023-A
- **GIVEN** a commodity line with no identifier of its own
- **WHEN** the user fills in Identification details, leaves Description blank, and saves
- **THEN** the animal is saved

#### Scenario: Filling Description alone saves the animal
**ID**: SCN-IDENT-023-B
- **GIVEN** a commodity line with no identifier of its own
- **WHEN** the user fills in Description, leaves Identification details blank, and saves
- **THEN** the animal is saved
