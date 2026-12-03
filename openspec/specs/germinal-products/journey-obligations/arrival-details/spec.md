# Germinal Products Arrival Obligations Specification

## Purpose

What the means of transport brings into play for a germinal products notification. Only an overland arrival calls for the countries the consignment travels through, as `live-animals/journey-obligations/arrival-details` states for live animals.

## Requirements

### Requirement: Only an overland means of transport calls for the transited countries, and a change of means clears them
**ID**: REQ-GERMINAL-OB-ARRIVAL-001
The system MUST ask which countries the consignment travels through when the means of transport is Rail or Road, as an optional answer the trader may leave empty, MUST NOT ask for them under any other means, and MUST clear the countries saved when arrival details are saved with the means Air or Sea.

#### Scenario: Saving arrival by Air clears the transit countries
**ID**: SCN-GERMINAL-OB-ARRIVAL-001-A
- **GIVEN** a germinal products notification with transit countries saved for Road
- **WHEN** the trader saves its arrival details with the means Air and later chooses Road again
- **THEN** the transit countries page shows an empty list

#### Scenario: An overland means asks for the countries as an optional answer
**ID**: SCN-GERMINAL-OB-ARRIVAL-001-B
- **GIVEN** a germinal products notification
- **WHEN** the trader saves its arrival details with the means Rail or Road
- **THEN** the transit countries page is offered and may be left with no country added
