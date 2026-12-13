# Service Navigation Specification

## Purpose

The persistent navigation offered on every page of the service, and which section it marks as current. Signing out and showing no signed-in identity are governed by `live-animals/authentication`; this specifies only that the navigation offers the route to it.

## Requirements

### Requirement: The navigation offers the same four items throughout the service
**ID**: REQ-NAV-001
The system MUST offer four items in the service navigation on every page: a link to the dashboard, a link to the address book, an option to manage the account, and a way to sign out.

#### Scenario: The navigation lists its four items on the dashboard
**ID**: SCN-NAV-001-A
- **GIVEN** the user is signed in
- **WHEN** they view the dashboard
- **THEN** the navigation offers a link to the dashboard, a link to the address book, an option to manage the account, and a way to sign out

### Requirement: The navigation marks the dashboard as the current section throughout, including inside a notification
**ID**: REQ-NAV-002
The system MUST mark the dashboard item as the current section whenever the user is on the dashboard or anywhere inside a notification journey.

#### Scenario: The dashboard is marked current from the dashboard itself
**ID**: SCN-NAV-002-A
- **GIVEN** the user is on the dashboard
- **WHEN** they view the navigation
- **THEN** the dashboard item is marked as the current section

#### Scenario: The dashboard stays marked current from inside a notification
**ID**: SCN-NAV-002-B
- **GIVEN** the user is working on a notification
- **WHEN** they view the navigation
- **THEN** the dashboard item is still marked as the current section

### Requirement: The navigation offers a route back to the dashboard from inside a notification
**ID**: REQ-NAV-003
The system MUST return the user to the dashboard when they follow the dashboard item from inside a notification.

#### Scenario: Following the dashboard item from inside a notification opens the dashboard
**ID**: SCN-NAV-003-A
- **GIVEN** the user is working on a notification
- **WHEN** they follow the dashboard item in the navigation
- **THEN** the dashboard is shown

### Requirement: The Address book item opens the Import Notification Service address book
**ID**: REQ-NAV-006
The system MUST open the Import Notification Service's address book when the user follows the Address book item.

#### Scenario: Following Address book opens the INS address book
**ID**: SCN-NAV-006-A
- **GIVEN** the user is signed in and on the live animals dashboard
- **WHEN** they follow Address book in the navigation
- **AND** they complete sign-in to the Import Notification Service if it asks
- **THEN** the Import Notification Service address book is shown

### Requirement: An address under no set shows Page not found with the service name linking to the service root
**ID**: REQ-NAV-007
The system MUST show "Page not found" for an address that falls under no set, with the service name linking to the service root.

#### Scenario: A missing address under no set shows Page not found linking to the service root
**ID**: SCN-NAV-007-A
- **GIVEN** a signed-in user
- **WHEN** they open an address that falls under no set
- **THEN** "Page not found" is shown
- **AND** the service name links to the service root
