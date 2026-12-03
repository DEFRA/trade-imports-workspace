# Germinal Products Transporter Details Page Specification

## Purpose

**Maturity**: detailing

**Page**: transporters

Lists the transporters a germinal products consignment may travel with, letting the trader choose one or add a new one. The page is titled "Transporter details" and sits under the section caption "Transport and arrival". It is a copy of `live-animals/journey-pages/transporter`.

## Requirements

### Requirement: The page lists the transporters and offers a new one to add
**ID**: REQ-GERMINAL-TRANSPORTER-001
The system MUST list the same transporters, with the same headed columns, search and status tags, as the live animals transporter list, MUST offer a button to add a new transporter, and MUST show the section caption "Transport and arrival".

#### Scenario: The page is headed and offers Add a new transporter
**ID**: SCN-GERMINAL-TRANSPORTER-001-A
- **GIVEN** the trader has reached the transporter list of a germinal products notification
- **WHEN** the page loads
- **THEN** it is headed "Transporter details" under the caption "Transport and arrival" and offers the button to add a new transporter

### Requirement: A chosen transporter is saved and the Upload documents page follows
**ID**: REQ-GERMINAL-TRANSPORTER-002
The system MUST save the transporter the trader chooses against the notification and open the Upload documents page on Save and continue, and MUST list a transporter just added as the chosen row with a one-time success banner.

#### Scenario: Choosing a listed transporter opens Upload documents
**ID**: SCN-GERMINAL-TRANSPORTER-002-A
- **GIVEN** the trader has chosen a listed transporter on a germinal products notification
- **WHEN** they save and continue
- **THEN** the Upload documents page is shown

#### Scenario: An added transporter is listed with the success banner
**ID**: SCN-GERMINAL-TRANSPORTER-002-B
- **GIVEN** the trader has added a commercial or a private transporter to a germinal products notification
- **WHEN** the transporter list is shown
- **THEN** the added transporter is listed and a success banner says it was added
