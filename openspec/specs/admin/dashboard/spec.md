# Admin Dashboard Specification

## Purpose

The admin interface's landing page, and the route from it into the areas an operator works in.

## Requirements

### Requirement: The admin dashboard is where a signed-in operator lands
**ID**: REQ-ADMIN-DASH-001
The system MUST show the admin dashboard as the landing page for a signed-in operator.

#### Scenario: A signed-in operator lands on the admin dashboard
**ID**: SCN-ADMIN-DASH-001-A
- **GIVEN** the operator is signed into the admin interface
- **WHEN** they open the admin service
- **THEN** the admin dashboard is shown

### Requirement: The dashboard leads to the notifications area
**ID**: REQ-ADMIN-DASH-002
The system MUST offer the operator a route from the admin dashboard into the notifications area.

#### Scenario: The operator opens the notifications area from the dashboard
**ID**: SCN-ADMIN-DASH-002-A
- **GIVEN** the operator is on the admin dashboard
- **WHEN** they choose to open the notifications area
- **THEN** the notifications page is shown

### Requirement: The dashboard offers each journey its own areas
**ID**: REQ-ADMIN-DASH-003
The system MUST group the dashboard's areas by the journey they act on, and MUST name each area by that journey, so an operator chooses the journey before the area.

#### Scenario: The operator opens the plant notifications area from the dashboard
**ID**: SCN-ADMIN-DASH-003-A
- **GIVEN** the operator is on the admin dashboard
- **WHEN** they choose to open the plant notifications area
- **THEN** the plant notifications page is shown
