# Germinal Products Transit Countries Page Specification

## Purpose

**Maturity**: detailing

**Page**: transit-countries

Asks which countries a germinal products consignment travels through when it arrives by Rail or Road. The page is titled "Which countries will the consignment travel through?", its browser title is "Transit countries - Import notification service - GOV.UK" and its section caption reads "Movement". It is a copy of `live-animals/journey-pages/transited-countries`.

## Requirements

### Requirement: The page asks for countries one at a time by search under the live animals wording
**ID**: REQ-GERMINAL-TRANSIT-001
The system MUST open the page on a country search labelled "Enter a country" with the hint "Enter each country that the consignment will travel through", and MUST offer the same countries and subdivisions as the live animals page, each subdivision labelled "<territory> (<parent>)", in alphabetical order by that label.

#### Scenario: The page words its heading, caption and search for germinal products
**ID**: SCN-GERMINAL-TRANSIT-001-A
- **GIVEN** the trader has reached the transit countries page of a germinal products notification arriving by Road
- **WHEN** the page loads
- **THEN** the heading reads "Which countries will the consignment travel through?", the caption reads "Movement" and the browser title reads "Transit countries - Import notification service - GOV.UK"
- **AND** the search is labelled "Enter a country" with the hint "Enter each country that the consignment will travel through"

#### Scenario: The search offers the countries and subdivisions in alphabetical order
**ID**: SCN-GERMINAL-TRANSIT-001-B
- **GIVEN** the transit countries page of a germinal products notification
- **WHEN** the trader opens the country search
- **THEN** it offers the same countries and subdivisions as the live animals page, each subdivision labelled "<territory> (<parent>)", in alphabetical order by that label

### Requirement: Added countries are listed in the order added with a Remove control each
**ID**: REQ-GERMINAL-TRANSIT-002
The system MUST list the countries added in a table headed "Country", one row per country in the order added, each with a Remove control whose accessible name is "Remove <country>", and MUST list them again in that order when the trader returns to the page.

#### Scenario: Added countries are listed in order and again on return
**ID**: SCN-GERMINAL-TRANSIT-002-A
- **GIVEN** the trader has added France and then Belgium on the transit countries page of a germinal products notification
- **WHEN** they save and continue and then return to the page
- **THEN** France and Belgium are listed under "Country" in that order
- **AND** each row has a Remove control whose accessible name is "Remove France" and "Remove Belgium" respectively

### Requirement: No more than twelve countries are added
**ID**: REQ-GERMINAL-TRANSIT-003
The system MUST show "Maximum of 12 countries reached. Remove a country to add another." in place of the search and the Add country button once twelve countries are added, and MUST refuse saving more than twelve with "Select up to 12 countries".

#### Scenario: Twelve countries replace the search with the limit message
**ID**: SCN-GERMINAL-TRANSIT-003-A
- **GIVEN** the trader has added twelve countries on the transit countries page of a germinal products notification
- **WHEN** the page is shown
- **THEN** it shows "Maximum of 12 countries reached. Remove a country to add another." in place of the search and the Add country button

#### Scenario: Saving more than twelve countries is refused
**ID**: SCN-GERMINAL-TRANSIT-003-B
- **GIVEN** the trader is on the transit countries page of a germinal products notification
- **WHEN** they save and continue with more than twelve countries
- **THEN** the page shows the error "Select up to 12 countries" and saves none of them

### Requirement: Saving with no country added is accepted
**ID**: REQ-GERMINAL-TRANSIT-004
The system MUST accept Save and continue with no country added and open the transporter list, as it does with countries added.

#### Scenario: Saving with none added opens the transporter list
**ID**: SCN-GERMINAL-TRANSIT-004-A
- **GIVEN** the trader is on the transit countries page of a germinal products notification with no country added
- **WHEN** they save and continue
- **THEN** the transporter list is shown

### Requirement: Every string the page shows is shown in Welsh
**ID**: REQ-GERMINAL-TRANSIT-005
The system MUST show every string the germinal products transit countries page shows in English also in Welsh, with no English string lacking its Welsh and no Welsh string without an English one.

#### Scenario: The Welsh copy matches the English copy string for string
**ID**: SCN-GERMINAL-TRANSIT-005-A
- **GIVEN** the germinal products transit countries page in English and in Welsh
- **WHEN** the strings of both are compared
- **THEN** every English string has a Welsh string and every Welsh string has an English string
