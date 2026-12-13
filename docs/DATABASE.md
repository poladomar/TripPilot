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
  ApiCache {
    string key PK
    string value
    datetime expiresAt
  }
```

Trip dates use ISO calendar strings to avoid shifting a trip day across time zones. Trip budgets, estimates and expenses use integer minor units with currency-specific scaling. Foreign keys cascade when an account, trip or itinerary day is deleted. Compound keys prevent duplicate favorites and duplicate itinerary dates. Indexes support access by owner, trip, itinerary day and expiry.

The checked-in initial SQL migration initializes the schema with Prisma Migrate. The idempotent seed upserts six demonstration destinations. Personal records are created through the application.