# Database

```mermaid
erDiagram
  User ||--o{ Session : owns
  User ||--o| UserPreferences : configures
  User ||--o{ Trip : plans
  User ||--o{ FavoriteDestination : saves
  Destination ||--o{ FavoriteDestination : appears_in
  Trip ||--o{ ItineraryDay : contains
  ItineraryDay ||--o{ Activity : schedules
  Trip ||--o{ Expense : tracks
  Trip ||--o{ ChecklistItem : tracks
  Trip ||--o{ SavedPlace : includes
  Trip ||--o{ BudgetAllocation : allocates
  Trip ||--o| TripShare : publishes
  Trip ||--o| TripUndo : snapshots
  ApiCache {
    string key PK
    string value
    datetime expiresAt
  }
```

Trip dates use ISO calendar strings and activity times use local minutes after midnight. An IANA timezone is stored when known. Budget and expense values use integer minor units, with zero fractional digits for JPY. Expenses can record their original amount, currency, rate and reference date. Foreign keys cascade when an account, trip or itinerary day is deleted. Compound keys prevent duplicate favorites, dates and allocations. Indexes support owner and date filters, activity order, expense dates and expiry checks.

The initial migration creates the original tables. The upgrade extends them additively, backfills public IDs for existing sessions and retains old activities with manual provenance. Sharing stores a unique digest and expiry, while undo stores one revision and one snapshot per trip. `ApiCache` holds validated public-provider data independently of accounts and trips.

`npm.cmd run db:migrate` applies pending SQL migrations. Back up an existing database while its server is stopped. `npm.cmd run db:seed` upserts the curated catalog. `npm.cmd run db:demo` uses a separate database and adds an example account and trip. See the [demo setup](DEMO.md).
