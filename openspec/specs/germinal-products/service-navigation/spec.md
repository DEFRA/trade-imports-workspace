# Germinal Products Service Navigation Specification

## Purpose

The chrome every germinal products page shows: the service navigation and which item is current, the phase banner, the footer and the page not found page.

## Requirements

### Requirement: Every germinal products page shows the service navigation, the phase banner and the footer
**ID**: REQ-GERMINAL-NAV-001
The system MUST show a signed-in trader, on every germinal products page, the "Import notification service" navigation with the items "Dashboard", "Address book", "Manage account" and "Log out", in that order, MUST mark the dashboard item current on the list and on every page of a notification, and MUST show the Alpha phase banner with its feedback link and the footer.

#### Scenario: The navigation shows its four items in order with the dashboard current
**ID**: SCN-GERMINAL-NAV-001-A
- **GIVEN** a signed-in trader on a germinal products page
- **WHEN** they read the navigation
- **THEN** its items are "Dashboard", "Address book", "Manage account" and "Log out", in that order
- **AND** the dashboard item is marked current, on the list and inside a notification

#### Scenario: The phase banner and footer show
**ID**: SCN-GERMINAL-NAV-001-B
- **GIVEN** a signed-in trader on a germinal products page
- **WHEN** the page loads
- **THEN** the Alpha phase banner with its feedback link and the footer are shown

### Requirement: The service name and the dashboard item open the germinal products list
**ID**: REQ-GERMINAL-NAV-002
The system MUST link the service name and the dashboard item on every germinal products page to the germinal products set's own root, and MUST show the germinal products list when either is followed.

#### Scenario: Following the service name or Dashboard shows the germinal products list
**ID**: SCN-GERMINAL-NAV-002-A
- **GIVEN** a trader on a germinal products notification page
- **WHEN** they follow the service name or the dashboard item
- **THEN** the germinal products list is shown with its heading and introduction

### Requirement: An address that does not exist shows Page not found in the chrome of where it falls
**ID**: REQ-GERMINAL-NAV-003
The system MUST show "Page not found" for an address under the germinal products set that does not exist, with the service name linking to the germinal products set's root, and MUST show "Page not found" for an address that falls under no set, with the service name linking to the service root.

#### Scenario: A missing address under the set shows Page not found linking to the set
**ID**: SCN-GERMINAL-NAV-003-A
- **GIVEN** a signed-in trader
- **WHEN** they open an address under the germinal products set that does not exist
- **THEN** "Page not found" is shown
- **AND** the service name links to the germinal products set's root

#### Scenario: An address under no set shows Page not found linking to the service root
**ID**: SCN-GERMINAL-NAV-003-B
- **GIVEN** a signed-in trader
- **WHEN** they open an address that falls under no set
- **THEN** "Page not found" is shown
- **AND** the service name links to the service root
