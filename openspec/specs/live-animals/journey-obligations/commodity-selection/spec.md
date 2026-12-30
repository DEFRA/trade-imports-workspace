# Commodity Obligations Specification

## Purpose

What the commodities on a notification bring into play — the largest set of obligations in the journey, reaching each animal's identifiers, a line's package count, the County Parish Holding number and unweaned animals.

## Requirements

### Requirement: A commodity that calls for a County Parish Holding number brings it into play for the whole notification
**ID**: REQ-OB-COMMODITY-001
The system MUST ask the notification for a County Parish Holding number, as a mandatory answer, when any one of its commodity lines carries a commodity that calls for one — cattle, pigs, sheep, goats or poultry, whether day-old chicks, adult birds or hatching eggs — judged across every line rather than only the most recently added, and MUST NOT ask for it when no line carries one of those commodities.

#### Scenario: Adding a commodity that calls for a CPH number brings it into play
**ID**: SCN-OB-COMMODITY-001-A
- **GIVEN** a notification whose commodity lines do not call for a County Parish Holding number
- **WHEN** the user adds a commodity line whose commodity does call for one
- **THEN** the County Parish Holding number is asked for, as a mandatory answer for the notification as a whole

#### Scenario: A notification with no such commodity is not asked for one
**ID**: SCN-OB-COMMODITY-001-B
- **GIVEN** a notification whose commodity lines carry no commodity calling for a County Parish Holding number
- **WHEN** the user works through the journey
- **THEN** the County Parish Holding number is not asked for

#### Scenario: A commodity not on the list is not asked for a CPH number
**ID**: SCN-OB-COMMODITY-001-D
- **GIVEN** a notification whose only commodity line carries a commodity the CPH list does not name, such as ostriches
- **WHEN** the user works through the journey
- **THEN** the County Parish Holding number is not asked for

#### Scenario: The commodities that call for a CPH number are cattle, pigs, sheep, goats and poultry
**ID**: SCN-OB-COMMODITY-001-E
- **GIVEN** a notification with one commodity line
- **WHEN** that line's commodity is cattle, pigs, sheep, goats, or poultry as day-old chicks, adult birds or hatching eggs
- **THEN** the County Parish Holding number is asked for, as a mandatory answer for the notification as a whole

### Requirement: A commodity that requires unweaned-animal tracking brings that question into play for the whole notification
**ID**: REQ-OB-COMMODITY-002
The system MUST ask whether the consignment contains unweaned animals, as a mandatory answer, when any one of its commodity lines carries equines (0101), cattle (0102), pigs (0103), sheep (010410) or goats (010420), and MUST NOT ask it for any other commodity.

#### Scenario: Adding a commodity requiring unweaned tracking brings the question into play
**ID**: SCN-OB-COMMODITY-002-A
- **GIVEN** a notification whose commodity lines carry no commodity requiring unweaned-animal tracking
- **WHEN** the user adds a line carrying a cattle commodity
- **THEN** the notification is asked whether it contains unweaned animals, as a mandatory answer

#### Scenario: A cats-dogs-and-ferrets-only consignment is not asked about unweaned animals
**ID**: SCN-OB-COMMODITY-002-B
- **GIVEN** a notification whose only commodity line carries the cats, dogs, ferrets and other live mammals commodity (01061900)
- **WHEN** the user works through the journey
- **THEN** the notification is not asked whether it contains unweaned animals

#### Scenario: Adding an equine, pig, sheep or goat commodity also brings the question into play
**ID**: SCN-OB-COMMODITY-002-D
- **GIVEN** a notification whose commodity lines carry no commodity requiring unweaned-animal tracking
- **WHEN** the user adds a line carrying an equine, a pig, a sheep or a goat commodity
- **THEN** the notification is asked whether it contains unweaned animals, as a mandatory answer

#### Scenario: Changing the commodities to cats or dogs only clears a saved unweaned answer
**ID**: SCN-OB-COMMODITY-002-C
- **GIVEN** a notification with a cattle line and a saved answer to whether it contains unweaned animals
- **WHEN** the user changes the commodity choice so that every species is under commodity code 01061900, such as Cat or Dog, and saves it
- **THEN** the saved answer is cleared and check answers no longer shows it
- **AND** choosing cattle again asks the question afresh

### Requirement: Only a commodity that is counted in packages is asked for a number of packages
**ID**: REQ-OB-COMMODITY-003
The system MUST optionally ask a line for a number of packages when its code is 0101 (equines), 0102 (cattle), 0103 (pigs), 010410 (sheep), 010420 (goats), 01051111/01051200/01051300/01051400/01051500/01059400/01059910/01059920/01059930/01059950 (poultry), 01061410 (domestic rabbits), 01061900 (other live mammals), 01062000 (reptiles), 01063100 (birds of prey), 01063200 (parrots), 01063980 (other birds), 01064100 (bees) or 01064900 (other insects), and MUST NOT ask any other served code.

#### Scenario: A line whose commodity is counted in packages is asked for a package count
**ID**: SCN-OB-COMMODITY-003-A
- **GIVEN** the user has added a commodity line
- **WHEN** its commodity is one counted in packages
- **THEN** that line is asked for a number of packages, as an optional answer

#### Scenario: A line whose commodity is not counted in packages is asked for a number of animals only
**ID**: SCN-OB-COMMODITY-003-B
- **GIVEN** the user has added a commodity line
- **WHEN** its commodity is one the reference data serves but is not counted in packages
- **THEN** that line is asked for a number of animals only, both on the commodity details page and on the review

### Requirement: A line's commodity and species decide which identifiers its animals are asked for, and a commodity can call for more than one
**ID**: REQ-OB-COMMODITY-004
The system MUST ask each animal on a commodity line only for the identifiers its commodity and species call for — a passport, a microchip or transponder, a horse name, an ear tag, an identification number, a flock ID, a tattoo, a leg ring or band, a mark or clip, or a unique code — each as an optional answer and at most 58 characters, MUST NOT ask for an identifier the commodity and species do not call for, and MUST ask for every identifier a commodity calls for where it calls for more than one.

#### Scenario: A commodity calling for particular identifiers asks only for those
**ID**: SCN-OB-COMMODITY-004-A
- **GIVEN** the user is entering identification details for an animal on a commodity line
- **WHEN** that line's commodity calls for a microchip, a passport and a tattoo, but not an ear tag
- **THEN** the microchip, passport and tattoo are all asked for
- **AND** the ear tag is not asked for

#### Scenario: A commodity calling for two identifiers asks for both together, for the species both are listed for
**ID**: SCN-OB-COMMODITY-004-B
- **GIVEN** the user is entering identification details for an animal on a commodity line
- **WHEN** that line's species is the one its commodity's horse name is listed for, and that commodity also calls for a microchip for every species it serves
- **THEN** both the microchip and the horse name are asked for together

#### Scenario: Two species under one commodity code are asked for different identifiers
**ID**: SCN-OB-COMMODITY-004-C
- **GIVEN** the user is entering identification details for animals on two lines sharing one commodity code, one of the species the commodity's horse name is listed for and one of a different species under that code
- **WHEN** identification details are entered for each animal
- **THEN** the animal of the listed species is asked for the horse name
- **AND** the animal of the other species is not asked for the horse name
- **AND** both animals are asked for every identifier their commodity code lists without naming a species

#### Scenario: A commodity that lists one identifier asks for that one alone
**ID**: SCN-OB-COMMODITY-004-D
- **GIVEN** the user is entering identification details for an animal on a commodity line
- **WHEN** that line's commodity calls for one identifier and no other (for example, day-old chicks, which call for a flock ID alone)
- **THEN** that identifier is asked for
- **AND** no other identifier is asked for

### Requirement: The commodities asked for a description and identification details are the ones the mapping asks them of, and every commodity the mapping does not cover
**ID**: REQ-OB-COMMODITY-005
The system MUST ask for "Description" and for "Identification details", each an optional free-text answer of at most 58 characters, for an animal whose commodity the mapping asks that answer of — whether or not that commodity also calls for identifiers of its own — and for both on an animal whose commodity the mapping does not cover, so that no animal is left with nothing to identify it by. Each follows its own list rather than the two moving together: the hatching-egg codes are asked for a description and an identification mark, and no identification details, and the Psittaciformes code 01063200 is asked for a description alongside its own identifiers, and no identification details. The system MUST NOT ask for an answer of an animal whose commodity the mapping does not ask it of.

#### Scenario: A commodity with no identifier of its own is asked for the two free-text answers
**ID**: SCN-OB-COMMODITY-005-A
- **GIVEN** the user is entering identification details for an animal on a commodity line
- **WHEN** that line's commodity calls for no identifier of its own (for example, snakes)
- **THEN** "Description" and "Identification details" are asked for that animal, each optional and at most 58 characters
- **AND** no typed identifier is asked for that animal

#### Scenario: A commodity with identifiers of its own is still asked for the two free-text answers when the mapping asks them of it
**ID**: SCN-OB-COMMODITY-005-C
- **GIVEN** the user is entering identification details for an animal on a commodity line
- **WHEN** that line's commodity calls for an identifier of its own and the mapping also asks it for additional details (for example, ostriches)
- **THEN** that identifier, "Description" and "Identification details" are all asked for that animal

#### Scenario: A commodity the mapping asks neither answer of is not asked for them
**ID**: SCN-OB-COMMODITY-005-B
- **GIVEN** the user is entering identification details for an animal on a commodity line
- **WHEN** the mapping asks that line's commodity for neither free-text answer (for example, cattle)
- **THEN** neither "Description" nor "Identification details" is asked for that animal

#### Scenario: A commodity the mapping does not cover is asked for the two free-text answers
**ID**: SCN-OB-COMMODITY-005-D
- **GIVEN** the user is entering identification details for an animal on a commodity line
- **WHEN** the mapping does not cover that line's commodity code at all
- **THEN** "Description" and "Identification details" are asked for that animal

#### Scenario: A commodity the mapping asks for a description and not identification details is asked for the description alone of the two
**ID**: SCN-OB-COMMODITY-005-E
- **GIVEN** the user is entering identification details for an animal on a commodity line
- **WHEN** the mapping asks that line's commodity for a description and not for identification details (for example, Psittaciformes, 01063200)
- **THEN** "Description" is asked for that animal, as an optional answer of at most 58 characters
- **AND** "Identification details" is not asked for that animal

### Requirement: A commodity that requires a permanent address asks for one per animal
**ID**: REQ-OB-COMMODITY-006
The system MUST ask for a permanent address for each animal on a line whose commodity and species pair is listed as needing one, as a mandatory answer, and MUST NOT ask for it otherwise. The answer MUST also record where the animal lives, leaving scope together with the permanent address itself.

#### Scenario: A commodity requiring a permanent address asks for one for each animal
**ID**: SCN-OB-COMMODITY-006-A
- **GIVEN** the user is on the permanent address page for an animal on a commodity line of commodity code 01061900 and species the domestic cat (Felis catus), the domestic dog (Canis familiaris) or the ferret (Mustela putorius furo)
- **WHEN** the permanent address page is shown
- **THEN** a permanent address is asked for, as a mandatory answer for that animal

#### Scenario: Another species under the same code is not asked for one
**ID**: SCN-OB-COMMODITY-006-B
- **GIVEN** an animal on a line of the genus Felis
- **WHEN** the permanent address page is shown
- **THEN** no permanent address is asked for, and no card is shown for that animal

#### Scenario: A listed species under another code is not asked for one
**ID**: SCN-OB-COMMODITY-006-C
- **GIVEN** an animal on a line of Felis catus under a code other than 01061900
- **WHEN** the permanent address page is shown
- **THEN** no permanent address is asked for, and no card is shown for that animal

#### Scenario: The choice of where the animal lives leaves scope together with the permanent address
**ID**: SCN-OB-COMMODITY-006-D
- **GIVEN** an animal on a line whose commodity requires a permanent address
- **WHEN** the line's commodity or species changes to one that does not
- **THEN** the permanent address and the choice of where the animal lives both leave scope

### Requirement: The commodities asked for an ear tag and an identification number are cattle, pigs, sheep and goats, and no other served code
**ID**: REQ-OB-COMMODITY-007
The system MUST ask each animal on a commodity line for an ear tag and an identification number when that line's commodity code is 0102 (cattle), 0103 (pigs), 010410 (sheep) or 010420 (goats), each as an optional answer, and MUST NOT ask for either on any other served code.

#### Scenario: A pig, sheep or goat line is asked for an ear tag and an identification number
**ID**: SCN-OB-COMMODITY-007-A
- **GIVEN** the user is entering identification details for an animal on a commodity line
- **WHEN** that line's commodity is pigs (0103), sheep (010410) or goats (010420)
- **THEN** the ear tag and the identification number are both asked for, each as an optional answer

#### Scenario: A line of a code not on the ear-tag list is asked for neither
**ID**: SCN-OB-COMMODITY-007-B
- **GIVEN** the user is entering identification details for an animal on a commodity line
- **WHEN** that line's commodity code is not 0102, 0103, 010410 or 010420
- **THEN** neither the ear tag nor the identification number is asked for

### Requirement: The only commodity asked for a tattoo is cats, dogs, ferrets and other live mammals
**ID**: REQ-OB-COMMODITY-008
The system MUST ask each animal on a commodity line for a tattoo when that line's commodity code is 01061900 (cats, dogs, ferrets and other live mammals), as an optional answer, and MUST NOT ask for a tattoo on any other served code.

#### Scenario: A cats, dogs and ferrets line is asked for a tattoo
**ID**: SCN-OB-COMMODITY-008-A
- **GIVEN** the user is entering identification details for an animal on a commodity line
- **WHEN** that line's commodity code is 01061900
- **THEN** the tattoo is asked for, as an optional answer

#### Scenario: A line of a code not on the tattoo list is not asked for a tattoo
**ID**: SCN-OB-COMMODITY-008-B
- **GIVEN** the user is entering identification details for an animal on a commodity line
- **WHEN** that line's commodity code is not 01061900 — cattle (0102) and pigs (0103) among them
- **THEN** the tattoo is not asked for


### Requirement: The commodities asked for a microchip or transponder are equines, goats, rabbits, other live mammals, birds of prey, parrots and ratites, and no other served code
**ID**: REQ-OB-COMMODITY-014
The system MUST ask each animal on a commodity line for a microchip or transponder when that line's commodity code is 0101 (equines), 010420 (goats), 01061410 (domestic rabbits), 01061490 (other rabbits and hares), 01061900 (other live mammals), 01063100 (birds of prey), 01063200 (parrots) or 01063300 (ostriches and emus), as an optional answer, and MUST NOT ask for one on any other served code.

#### Scenario: A line of a code on the microchip list is asked for a microchip or transponder
**ID**: SCN-OB-COMMODITY-014-A
- **GIVEN** the user is entering identification details for an animal on a commodity line
- **WHEN** that line's commodity code is 0101, 010420, 01061410, 01061490, 01061900, 01063100, 01063200 or 01063300
- **THEN** the microchip or transponder is asked for, as an optional answer

#### Scenario: A line of a code not on the microchip list is not asked for one
**ID**: SCN-OB-COMMODITY-014-B
- **GIVEN** the user is entering identification details for an animal on a commodity line
- **WHEN** that line's commodity code is on none of those codes — cattle (0102) and pigs (0103) among them
- **THEN** the microchip or transponder is not asked for

### Requirement: The commodities asked for a passport are equines, cattle and other live mammals, and no other served code
**ID**: REQ-OB-COMMODITY-015
The system MUST ask each animal on a commodity line for a passport when that line's commodity code is 0101 (equines), 0102 (cattle) or 01061900 (other live mammals), as an optional answer, and MUST NOT ask for one on any other served code. Where a commodity calls for a passport it is the first identifier asked for.

#### Scenario: An equine, cattle or other-live-mammal line is asked for a passport first
**ID**: SCN-OB-COMMODITY-015-A
- **GIVEN** the user is entering identification details for an animal on a commodity line
- **WHEN** that line's commodity code is 0101, 0102 or 01061900
- **THEN** the passport is asked for, as an optional answer, before any other identifier that commodity calls for

#### Scenario: A line of a code not on the passport list is not asked for one
**ID**: SCN-OB-COMMODITY-015-B
- **GIVEN** the user is entering identification details for an animal on a commodity line
- **WHEN** that line's commodity code is not 0101, 0102 or 01061900
- **THEN** the passport is not asked for

### Requirement: The commodities asked for a flock ID are poultry and game birds, and no other served code
**ID**: REQ-OB-COMMODITY-009
The system MUST ask each animal on a commodity line for a flock ID when that line's commodity code is one of the poultry codes — day-old chicks (01051111, 01051200, 01051300, 01051400, 01051500) or adult birds (01059400, 01059910, 01059920, 01059930, 01059950) — or the game-bird code 01063980, as an optional answer, and MUST NOT ask for a flock ID on any other served code.

#### Scenario: A poultry line and a game-bird line are each asked for a flock ID
**ID**: SCN-OB-COMMODITY-009-A
- **GIVEN** the user is entering identification details for an animal on a commodity line
- **WHEN** that line's commodity is poultry or a game bird
- **THEN** the flock ID is asked for, as an optional answer

#### Scenario: A line of a code not on the flock-ID list is not asked for one
**ID**: SCN-OB-COMMODITY-009-B
- **GIVEN** the user is entering identification details for an animal on a commodity line
- **WHEN** that line's commodity is on no poultry or game-bird code
- **THEN** the flock ID is not asked for

### Requirement: The commodities asked for a leg ring or band are birds of prey, psittaciformes and ratites, and no other served code
**ID**: REQ-OB-COMMODITY-010
The system MUST ask each animal on a commodity line for a leg ring or band when that line's commodity code is 01063100 (birds of prey), 01063200 (psittaciformes) or 01063300 (ostriches and emus), as an optional answer, and MUST NOT ask for one on any other served code.

#### Scenario: A bird-of-prey, psittaciformes or ratite line is asked for a leg ring or band
**ID**: SCN-OB-COMMODITY-010-A
- **GIVEN** the user is entering identification details for an animal on a commodity line
- **WHEN** that line's commodity code is 01063100, 01063200 or 01063300
- **THEN** the leg ring or band is asked for, as an optional answer

#### Scenario: A line of a code not on the leg-ring list is not asked for one
**ID**: SCN-OB-COMMODITY-010-B
- **GIVEN** the user is entering identification details for an animal on a commodity line
- **WHEN** that line's commodity code is not 01063100, 01063200 or 01063300
- **THEN** the leg ring or band is not asked for

### Requirement: The only commodity asked for a mark or clip and a unique code is ostriches and emus
**ID**: REQ-OB-COMMODITY-011
The system MUST ask each animal on a commodity line for a mark or clip and a unique code when that line's commodity code is 01063300 (ostriches and emus), each as an optional answer, and MUST NOT ask for either on any other served code.

#### Scenario: A ratite line is asked for a mark or clip and a unique code
**ID**: SCN-OB-COMMODITY-011-A
- **GIVEN** the user is entering identification details for an animal on a commodity line
- **WHEN** that line's commodity code is 01063300
- **THEN** the mark or clip and the unique code are both asked for, each as an optional answer

#### Scenario: A line of any other code is asked for neither
**ID**: SCN-OB-COMMODITY-011-B
- **GIVEN** the user is entering identification details for an animal on a commodity line
- **WHEN** that line's commodity code is not 01063300
- **THEN** neither the mark or clip nor the unique code is asked for

### Requirement: A commodity the mapping gives a classification is asked to choose one from its own list
**ID**: REQ-OB-COMMODITY-012
The system MUST ask each animal on a commodity line to choose one classification from the list its commodity is given, as an optional answer, MUST offer the poultry list of six values to the poultry, ratite and pigeon codes and the game-bird list of nineteen to the game-bird code and the three hatching-egg codes, MUST refuse a value that is not on that commodity's own list, and MUST NOT ask for a classification on a commodity the mapping gives none.

#### Scenario: A poultry line is offered the poultry list and one value can be chosen
**ID**: SCN-OB-COMMODITY-012-A
- **GIVEN** the user is entering identification details for an animal on a poultry line
- **WHEN** they view the entry form
- **THEN** a classification is asked for, offering the six poultry values, and one of them can be chosen

#### Scenario: A game-bird line is offered its own longer list
**ID**: SCN-OB-COMMODITY-012-B
- **GIVEN** the user is entering identification details for an animal on a game-bird line
- **WHEN** they view the entry form
- **THEN** the classification offers the nineteen game-bird values, not the six poultry ones

#### Scenario: A commodity the mapping gives no classification is not asked for one
**ID**: SCN-OB-COMMODITY-012-C
- **GIVEN** the user is entering identification details for an animal on a commodity line
- **WHEN** the mapping gives that commodity no classification
- **THEN** no classification is asked for that animal

#### Scenario: A classification outside the commodity's own list is refused
**ID**: SCN-OB-COMMODITY-012-D
- **GIVEN** the user is entering identification details for an animal on a poultry line
- **WHEN** a classification not on the poultry list is submitted for it
- **THEN** the save is refused and the field carries the refusal

### Requirement: Only the day-old-chick and game-bird commodities are asked for a hatching date
**ID**: REQ-OB-COMMODITY-013
The system MUST ask each animal on a commodity line for a hatching date when that line's commodity code is one of the day-old-chick codes (01051111, 01051200, 01051300, 01051400, 01051500), the game-bird code 01063980 or one of the hatching-egg codes (04071100, 04071911, 04071919), as an optional answer, and MUST NOT ask for a hatching date on any other served code, the adult-poultry codes included.

#### Scenario: A day-old-chick line and a game-bird line are each asked for a hatching date
**ID**: SCN-OB-COMMODITY-013-A
- **GIVEN** the user is entering identification details for an animal on a commodity line
- **WHEN** that line's commodity is day-old chicks or game birds
- **THEN** the hatching date is asked for, as an optional answer

#### Scenario: An adult-poultry line is asked for no hatching date
**ID**: SCN-OB-COMMODITY-013-B
- **GIVEN** the user is entering identification details for an animal on a commodity line
- **WHEN** that line's commodity is adult poultry
- **THEN** no hatching date is asked for that animal

#### Scenario: A line of any code off the hatching-date list is asked for none
**ID**: SCN-OB-COMMODITY-013-C
- **GIVEN** the user is entering identification details for an animal on a commodity line
- **WHEN** that line's commodity is on no day-old-chick, game-bird or hatching-egg code
- **THEN** no hatching date is asked for that animal

### Requirement: The hatching-egg codes are asked for an egg mark, an identification mark, a batch number, a collection date and a production date, and no other served code is
**ID**: REQ-OB-COMMODITY-016
The system MUST ask each animal on a commodity line for an egg mark, an identification mark and a batch number, each an optional free-text answer of at most 58 characters, and for a collection date and a production date, each an optional date, when that line's commodity code is one of the hatching-egg codes 04071100, 04071911 or 04071919, and MUST NOT ask for any of the five on any other served code. The hatching-egg codes carry no identifier of their own, so the egg mark, the identification mark, the batch number and the description are the answers that identify the consignment.

#### Scenario: A hatching-egg line is asked for all five, and for no identifier
**ID**: SCN-OB-COMMODITY-016-A
- **GIVEN** the user is entering identification details for an animal on a hatching-egg line
- **WHEN** they view the entry form
- **THEN** an egg mark, an identification mark, a batch number, a collection date and a production date are all asked for, each as an optional answer
- **AND** no typed identifier is asked for that animal

#### Scenario: A line of any other code is asked for none of the five
**ID**: SCN-OB-COMMODITY-016-B
- **GIVEN** the user is entering identification details for an animal on a commodity line
- **WHEN** that line's commodity code is not 04071100, 04071911 or 04071919
- **THEN** no egg mark, identification mark, batch number, collection date or production date is asked for

### Requirement: Every commodity line is asked for identifier records, one per declared animal unless its commodity is identified once per species
**ID**: REQ-OB-COMMODITY-017
The system MUST ask every commodity line for at least one identifier record, each carrying an identifier as `live-animals/journey-pages/identification-details` defines it, where a classification or a date on its own does not count. The system MUST ask a line for at least one record per animal it declares, unless its commodity is identified once per species, in which case one record for that species line is enough. The commodities identified once per species are day-old chicks (01051111, 01051200, 01051300, 01051400, 01051500), adult poultry (01059400, 01059910, 01059920, 01059930, 01059950), game birds (01063980), bees (01064100), other insects (01064900) and hatching eggs (04071100, 04071911, 04071919); every other code, including any code the mapping does not cover, is identified per animal. A line holding more records than the animals it declares still meets the rule.

#### Scenario: A line identified per animal holding fewer records than it declares still owes records
**ID**: SCN-OB-COMMODITY-017-A
- **GIVEN** a cattle line declaring 3 animals
- **WHEN** it holds 1 record carrying an ear tag
- **THEN** the line still owes identifier records, and the Identification details task is not complete

#### Scenario: A line identified per animal holding a record for every animal meets the rule
**ID**: SCN-OB-COMMODITY-017-B
- **GIVEN** a cattle line declaring 3 animals
- **WHEN** it holds 3 records, each carrying an ear tag
- **THEN** the line owes no further identifier record

#### Scenario: A commodity identified once per species meets the rule with one record
**ID**: SCN-OB-COMMODITY-017-C
- **GIVEN** a chicken line declaring 500 animals
- **WHEN** it holds 1 record carrying a flock ID
- **THEN** the line owes no further identifier record

#### Scenario: A commodity identified once per species with no record still owes one
**ID**: SCN-OB-COMMODITY-017-D
- **GIVEN** a chicken line declaring 500 animals, or one of two game-bird species lines
- **WHEN** it holds no record
- **THEN** the line still owes an identifier record, and the Identification details task is not complete

#### Scenario: A line holding more records than it declares meets the rule
**ID**: SCN-OB-COMMODITY-017-E
- **GIVEN** a cattle line declaring 2 animals
- **WHEN** it holds 3 records, each carrying an ear tag
- **THEN** the line owes no further identifier record

#### Scenario: A commodity with no typed identifier of its own is identified per animal
**ID**: SCN-OB-COMMODITY-017-F
- **GIVEN** a snake line declaring 2 animals
- **WHEN** it holds 1 record carrying a description
- **THEN** the line still owes an identifier record
- **WHEN** it holds 2 records, each carrying a description
- **THEN** the line owes no further identifier record

#### Scenario: A single line of one animal with no record still owes one
**ID**: SCN-OB-COMMODITY-017-G
- **GIVEN** a notification whose only commodity line is cattle, declaring 1 animal
- **WHEN** it holds no record
- **THEN** the line still owes an identifier record, and the Identification details task is not complete

#### Scenario: The commodities identified once per species are exactly the listed sixteen
**ID**: SCN-OB-COMMODITY-017-H
- **GIVEN** the commodity codes the service serves
- **WHEN** the codes identified once per species are listed
- **THEN** they are exactly 01051111, 01051200, 01051300, 01051400, 01051500, 01059400, 01059910, 01059920, 01059930, 01059950, 01063980, 01064100, 01064900, 04071100, 04071911 and 04071919
