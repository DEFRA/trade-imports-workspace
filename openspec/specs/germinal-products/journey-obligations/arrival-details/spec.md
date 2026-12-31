# Germinal Products Arrival Obligations Specification

## Purpose

What the means of transport brings into play for a germinal products notification. Only an overland arrival, by Rail or Road, calls for the countries the consignment travels through. Air and Sea do not, and saving either clears any countries already given.

## Requirements

### Requirement: Only an overland means of transport calls for the transited countries, and a change of means clears them
**ID**: REQ-GERMINAL-OB-ARRIVAL-001
The system MUST ask which countries the consignment travels through when the means of transport is Rail or Road, as an optional answer the trader may leave empty, and MUST then list a "Transit countries" task on the overview between "Arrival details" and "Transport details", reading "To do" with no country added and "Complete" once one is. It MUST NOT ask for them under any other means: Save and continue on arrival details opens the transporter list, the overview lists no "Transit countries" task, and opening the transit countries page returns the trader to the overview. It MUST clear the countries saved when arrival details are saved with the means Air or Sea.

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

#### Scenario: A means of transport that is not overland does not ask for the countries
**ID**: SCN-GERMINAL-OB-ARRIVAL-001-C
- **GIVEN** a germinal products notification
- **WHEN** the trader saves its arrival details with the means Air or Sea
- **THEN** Save and continue opens the transporter list, the overview lists no "Transit countries" task, and opening the transit countries page returns the trader to the overview

#### Scenario: An overland means lists the Transit countries task on the overview
**ID**: SCN-GERMINAL-OB-ARRIVAL-001-D
- **GIVEN** a germinal products notification whose means of transport is Rail or Road
- **WHEN** the trader opens the overview
- **THEN** a "Transit countries" task sits between "Arrival details" and "Transport details", reading "To do" with no country added and "Complete" once one is
