# Implementation checklist

- [x] Read AGENTS.md completely and inspect the starter workspace
- [x] Initialize Next.js and install dependencies with a lockfile
- [x] Apply the initial SQLite migration and seed the curated destination catalog
- [x] Implement database sessions, profile management and trip-level ownership
- [x] Implement the landing page, explorer, destination pages and travel providers
- [x] Implement the wizard, dashboard, itinerary, map, expenses and checklist
- [x] Verify automated tests, responsive workflows, accessibility and provider availability
- [x] Verify the production build and complete documentation

Verification results and commands are in [docs/TESTING.md](docs/TESTING.md).

## City search and trip planning follow-up

- [x] Reproduce the date-range glitch and confirm city search behavior
- [x] Add keyboard-friendly city prefix suggestions to the landing page, explorer, and wizard
- [x] Fix date bounds in the create and edit wizard and generate activities for newly added days
- [x] Add a live itinerary and budget preview before creating a trip
- [x] Verify desktop and mobile flows and rebuild production
