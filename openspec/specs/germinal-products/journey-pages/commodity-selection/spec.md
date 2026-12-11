# Germinal Products Commodity Selection Page Specification

## Purpose

**Maturity**: detailing

**Page**: commodities

The germinal products journey's second page, asking what is being imported. The page is titled "What are you importing?" and sits under the section caption "About the consignment".

## Requirements

### Requirement: The page asks what is being imported, with a search box, an inset on health certificates, a search hint for germinal products and help with commodity codes
**ID**: REQ-GERMINAL-COMMODITY-SELECT-001
The system MUST show the page headed "What are you importing?" under the caption "About the consignment", with a search box labelled "Search for a commodity", a "Search" button, the three save controls "Save and continue", "Save and return to overview" and "Cancel and return to overview", and a Back link to the origin of the import page. It MUST offer "Help with commodity codes", which explains that a commodity code is an internationally recognised reference number describing a specific product, and links to the Trade Tariff tool in a new tab, the link reading "Trade Tariff tool" with "(opens in a new tab)" on its own line after it. It MUST show the inset "You must submit a separate notification for every single health certificate. You must also submit a notification for goods that do not need an health certificate." and the search hint "You can search for semen, ova or embryos, or by common name (for example, cattle), Latin name (Bos taurus) or commodity code (05119985).".

#### Scenario: The page shows its heading, caption, search box, buttons and Cancel link
**ID**: SCN-GERMINAL-COMMODITY-SELECT-001-A
- **GIVEN** the user has saved the origin of the import page of a germinal products notification
- **WHEN** the page loads
- **THEN** it is headed "What are you importing?" under the caption "About the consignment"
- **AND** it shows the search box labelled "Search for a commodity", the "Search" button and the three save controls

#### Scenario: Back opens the origin page
**ID**: SCN-GERMINAL-COMMODITY-SELECT-001-B
- **GIVEN** the user is on the germinal products "What are you importing?" page
- **WHEN** they follow the Back link
- **THEN** the origin of the import page is shown

#### Scenario: The inset speaks of health certificates
**ID**: SCN-GERMINAL-COMMODITY-SELECT-001-C
- **GIVEN** the user is on the germinal products "What are you importing?" page
- **WHEN** the page loads
- **THEN** the inset reads "You must submit a separate notification for every single health certificate. You must also submit a notification for goods that do not need an health certificate."

#### Scenario: The search hint names semen, ova and embryos
**ID**: SCN-GERMINAL-COMMODITY-SELECT-001-D
- **GIVEN** the user is on the germinal products "What are you importing?" page
- **WHEN** the page loads
- **THEN** the search hint reads "You can search for semen, ova or embryos, or by common name (for example, cattle), Latin name (Bos taurus) or commodity code (05119985)."

#### Scenario: Help with commodity codes explains the code and links to the Trade Tariff tool
**ID**: SCN-GERMINAL-COMMODITY-SELECT-001-E
- **GIVEN** the user is on the germinal products "What are you importing?" page
- **WHEN** they open "Help with commodity codes"
- **THEN** it reads "Commodity codes are internationally recognised reference numbers." and "A commodity code describes a specific product when importing or exporting goods."
- **AND** it offers a link that opens the Trade Tariff tool in a new tab, reading "Trade Tariff tool" with "(opens in a new tab)" on its own line after it

### Requirement: The page searches germinal commodities only, through its Search button
**ID**: REQ-GERMINAL-COMMODITY-SELECT-002
The system MUST list only germinal product commodities when the user searches, never a live animal commodity, MUST list the commodities the central reference data holds under each germinal code with the names and codes it carries, MUST head each group with its commodity code and show each species by its label, MUST list the matching commodities when the user presses the Search button, with JavaScript on or off, and MUST show "No results found" when a search matches no germinal commodity.

#### Scenario: Searching for cattle lists germinal commodities and no live animal commodity
**ID**: SCN-GERMINAL-COMMODITY-SELECT-002-A
- **GIVEN** the user is on the germinal products "What are you importing?" page
- **WHEN** they search for "cattle" and press "Search"
- **THEN** the results hold the germinal commodity groups with "Bos taurus (Domestic Cattle)" under each
- **AND** no live animal commodity group is listed

#### Scenario: Each group is headed by its commodity code and each species shows its label
**ID**: SCN-GERMINAL-COMMODITY-SELECT-002-B
- **GIVEN** the user has searched for "cattle" on the germinal products page
- **WHEN** the results are shown
- **THEN** each group is headed by its commodity code alone
- **AND** each species under it is labelled with its Latin name and common name

#### Scenario: Searching works with JavaScript off
**ID**: SCN-GERMINAL-COMMODITY-SELECT-002-C
- **GIVEN** the user is on the germinal products "What are you importing?" page with JavaScript off
- **WHEN** they search for "cattle" and press "Search"
- **THEN** the results hold the germinal commodity groups

#### Scenario: The germinal search lists only the commodities the reference data holds under germinal codes
**ID**: SCN-GERMINAL-COMMODITY-SELECT-002-D
- **GIVEN** the reference data holds species under a germinal code and under a live animal code for "cattle"
- **WHEN** the germinal search runs for "cattle"
- **THEN** only the species under the germinal code are listed

#### Scenario: With JavaScript on, typing lists the matching commodities without pressing Search
**ID**: SCN-GERMINAL-COMMODITY-SELECT-002-E
- **GIVEN** the user is on the germinal products "What are you importing?" page with JavaScript on
- **WHEN** they type "cattle" and do not press "Search"
- **THEN** the results hold the germinal commodity groups
- **AND** no live animal commodity group is listed

#### Scenario: Embryos and ova appear as one combined line
**ID**: SCN-GERMINAL-COMMODITY-SELECT-002-F
- **GIVEN** the commodity data holds embryos and ova together under one germinal code
- **WHEN** the user searches and the results are shown
- **THEN** embryos and ova appear as one combined line under that code
- **AND** not as separate lines for embryos and for ova

#### Scenario: A search matching no germinal commodity says No results found
**ID**: SCN-GERMINAL-COMMODITY-SELECT-002-G
- **GIVEN** the user is on the germinal products "What are you importing?" page
- **WHEN** they search for a word no germinal commodity matches and press "Search"
- **THEN** the results read "No results found"

### Requirement: Saving a chosen commodity goes on to the main import reason
**ID**: REQ-GERMINAL-COMMODITY-SELECT-003
The system MUST refuse Save and continue with no commodity chosen, showing "Select a commodity" in the error summary, and MUST save each chosen germinal commodity against the notification and open the main import reason page.

#### Scenario: Nothing chosen shows Select a commodity
**ID**: SCN-GERMINAL-COMMODITY-SELECT-003-A
- **GIVEN** the user is on the germinal products "What are you importing?" page with nothing chosen
- **WHEN** they save and continue
- **THEN** the error summary shows "Select a commodity"
- **AND** nothing is saved

#### Scenario: A chosen commodity is saved and the main import reason opens
**ID**: SCN-GERMINAL-COMMODITY-SELECT-003-B
- **GIVEN** the user has searched for "cattle" and chosen "Bos taurus (Domestic Cattle)" under its germinal code
- **WHEN** they save and continue
- **THEN** the commodity is saved against the notification
- **AND** the main import reason page is shown

### Requirement: Save and return to overview makes the same checks as Save and continue
**ID**: REQ-GERMINAL-COMMODITY-SELECT-004
The system MUST, when "Save and return to overview" is pressed with no commodity chosen, keep the trader on the page, show "Select a commodity" in the error summary and inline, keep what was entered and save nothing.

#### Scenario: Save and return to overview refuses no commodity chosen
**ID**: SCN-GERMINAL-COMMODITY-SELECT-004-A
- **GIVEN** a germinal products notification on the "What are you importing?" page
- **WHEN** the trader presses Save and return to overview with no commodity chosen
- **THEN** the page stays open and the error summary and the field show "Select a commodity"
- **AND** what was entered is kept and nothing is saved

### Requirement: The page lists what has been chosen and lets it be removed or cleared
**ID**: REQ-GERMINAL-COMMODITY-SELECT-005
The system MUST, once a commodity is chosen, report how many species are chosen as "<number> selected", list each chosen species under its commodity with a control named "Remove", the species, "from" and its commodity, and offer "Clear all" to empty the selection.

#### Scenario: The selection reports the choice and Clear all empties it
**ID**: SCN-GERMINAL-COMMODITY-SELECT-005-A
- **GIVEN** the user has searched for "cattle" and chosen "Bos taurus (Domestic Cattle)" under a germinal code
- **WHEN** the selection is shown
- **THEN** it reads "1 selected" and lists the chosen species under its commodity code with a control to remove it
- **AND** pressing "Clear all" leaves nothing chosen
