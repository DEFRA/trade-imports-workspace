# Germinal Products Import Reason Obligations Specification

## Purpose

Which further questions the main import reason of a germinal products notification puts in play. The page that asks them is `germinal-products/journey-pages/import-reason`.

## Requirements

### Requirement: The reason decides which further questions apply
**ID**: REQ-GERMINAL-OB-IMPORT-REASON-001
The system MUST treat the main import reason as mandatory, MUST apply the purpose in the internal market when the reason is Internal market, MUST apply the port of exit and the destination country when the reason is Transit, and MUST apply no exit date question under any reason.

#### Scenario: Internal market applies the purpose alone
**ID**: SCN-GERMINAL-OB-IMPORT-REASON-001-A
- **GIVEN** a germinal products notification whose reason is Internal market
- **WHEN** its questions are evaluated
- **THEN** the purpose in the internal market is mandatory
- **AND** the port of exit and the destination country do not apply

#### Scenario: Transit applies the port of exit and the destination country
**ID**: SCN-GERMINAL-OB-IMPORT-REASON-001-B
- **GIVEN** a germinal products notification whose reason is Transit
- **WHEN** its questions are evaluated
- **THEN** the port of exit and the destination country are mandatory
- **AND** the purpose in the internal market does not apply

#### Scenario: Changing the reason drops the answers of the reason left behind
**ID**: SCN-GERMINAL-OB-IMPORT-REASON-001-C
- **GIVEN** a germinal products notification with Transit, a port of exit and a destination country saved
- **WHEN** the user saves Internal market with a purpose
- **THEN** the port of exit and the destination country are no longer held

#### Scenario: No exit date question applies under either reason
**ID**: SCN-GERMINAL-OB-IMPORT-REASON-001-D
- **GIVEN** a germinal products notification whose reason is Internal market, and another whose reason is Transit
- **WHEN** their questions are evaluated
- **THEN** no exit date question applies to either

#### Scenario: The main import reason is mandatory
**ID**: SCN-GERMINAL-OB-IMPORT-REASON-001-E
- **GIVEN** a germinal products notification with no reason saved
- **WHEN** its questions are evaluated
- **THEN** the main import reason is mandatory and unmet
- **AND** the overview shows the main import reason task To do
