# Germinal Products Overview Page Specification

## Purpose

**Maturity**: detailing

**Page**: hub

The germinal products notification's overview, listing the tasks the notification has so far. The page is titled "Overview".

## Requirements

### Requirement: The overview lists the origin task and links to it
**ID**: REQ-GERMINAL-OVERVIEW-001
The system MUST list one task, "Where is this consignment coming from?", under the numbered section "1. About the consignment", tagged "To do" until the origin answers are given and "Complete" after, linking to the origin of the import page, and MUST offer a button that returns to the dashboard.

#### Scenario: The overview offers the origin task and returns to the dashboard
**ID**: SCN-GERMINAL-OVERVIEW-001-A
- **GIVEN** the user has saved the origin answers of a germinal products notification
- **WHEN** they open the overview
- **THEN** the task list is headed "Notification task list" and shows the section "1. About the consignment" with the origin task tagged "Complete"
- **AND** a button returns to the dashboard

#### Scenario: The origin task opens the origin page with Back to the overview
**ID**: SCN-GERMINAL-OVERVIEW-001-B
- **GIVEN** the user is on the overview
- **WHEN** they open the origin task and follow the Back link
- **THEN** the overview is shown
