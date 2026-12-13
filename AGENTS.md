You are a senior full-stack software engineer, UI/UX designer and software architect.

Build a complete, fully functional travel planning web application called **TripPilot — Smart Travel Planner**.

This project is both a university Web Development and User Experience coursework project and a real-world application that could potentially become a commercial SaaS product.

Do not just create a prototype or describe the implementation. Build the actual working application, create all necessary files, install dependencies, configure the database, run tests and resolve errors.

## 1. Technology stack

Use the following technologies:

- Next.js with App Router
- React
- TypeScript
- Tailwind CSS
- shadcn/ui
- Prisma ORM
- SQLite for local development
- Secure database-backed authentication and session management
- Recharts for analytics
- Leaflet for interactive maps
- Lucide icons

Use free and open-source technologies wherever possible. The application must be runnable locally without paid subscriptions. Verify compatibility between dependency versions before installing them.

## 2. Application concept

TripPilot helps users plan personalized trips based on their destination, budget, travel dates, interests and number of travelers.

Users should be able to discover destinations, create itineraries, explore attractions, check weather forecasts, manage travel expenses and save their trips.

The application should feel like a modern combination of Airbnb, Google Travel and Wanderlog.

## 3. Design and UI/UX

Create a premium, modern and professional interface.

Design requirements:

- Clean and spacious layout
- Beautiful destination photography
- Modern typography
- Light and dark modes
- Smooth but subtle animations
- Responsive navigation
- Interactive cards
- Professional dashboard
- Consistent icons
- Skeleton loading states
- Helpful error messages
- Empty states
- Toast notifications
- Fully responsive desktop, tablet and mobile layouts

Avoid generic AI-generated website designs, excessive gradients, unnecessary animations and oversized headings.

Make the application look like a real commercial travel planning platform.

## 4. Landing page

Create a public landing page containing:

- Navigation bar
- TripPilot branding
- Hero section with destination search
- Popular destinations
- Featured travel experiences
- Explanation of how TripPilot works
- Application features
- Frequently asked questions
- Registration and login buttons
- Professional footer

Make the landing page SEO-friendly and visually attractive.

## 5. Authentication

Implement fully working:

- User registration
- Login
- Logout
- Secure password hashing
- Persistent user sessions
- Protected dashboard routes
- User profile
- Profile editing
- Password changing
- Account deletion

Users must only be able to access and modify their own private trips and personal information.

Never store passwords in plain text.

## 6. User dashboard

Create a personalized dashboard with:

- Welcome message
- Upcoming trips
- Previous trips
- Saved destinations
- Total estimated travel expenses
- Countdown to the next trip
- Weather information for upcoming destinations
- Quick trip creation button
- Recent activity
- Interactive expense charts

All personal dashboard information must come from the database, not hardcoded values.

## 7. Trip creation wizard

Create a multi-step trip creation wizard.

Collect the following information:

- Destination
- Departure location
- Start date
- End date
- Number of travelers
- Total budget
- Preferred currency
- Travel style
- Accommodation preference
- Transportation preference
- Personal interests

Available travel styles should include:

- Budget
- Luxury
- Adventure
- Romantic
- Family
- Cultural
- Relaxation
- Business

Available interests should include:

- Museums
- Nature
- Shopping
- Food
- Nightlife
- Historical landmarks
- Beaches
- Hiking
- Photography
- Entertainment

Validate all inputs and save the completed trip to the database.

## 8. Smart itinerary generator

Implement a working itinerary generation system.

Generate personalized day-by-day travel plans based on:

- Destination
- Number of travel days
- User interests
- Available budget
- Travel style
- Available attraction information

Each day should contain:

- Morning activities
- Afternoon activities
- Evening activities
- Recommended attractions
- Estimated activity durations
- Estimated expenses where reliable information is available
- Transportation suggestions
- Personal notes

Users must be able to:

- Add activities
- Edit activities
- Delete activities
- Reorder activities
- Move activities between days
- Regenerate an itinerary
- Mark activities as completed

Save itinerary changes automatically.

Create a rule-based itinerary generator that works without an AI API key.

Optionally integrate Gemini for enhanced itinerary generation when a valid API key is configured. Validate AI output before saving it and provide a working fallback when the API fails.

Do not present generated opening hours, prices, distances or availability as verified facts.

## 9. External API integrations

Implement external API requests through the backend, not directly from the browser where secrets could be exposed.

Use suitable free APIs, including:

### Open-Meteo

Retrieve:

- Current weather
- Temperature
- Weather conditions
- Available daily forecasts
- Precipitation probability
- Wind speed

Only display forecasts for dates supported by the API.

### Destination geocoding

Use Open-Meteo Geocoding or another suitable geocoding service to retrieve:

- City names
- Countries
- Coordinates
- Destination search suggestions

### Maps

Use Leaflet with an appropriate OpenStreetMap-compatible tile provider.

Display:

- Destination locations
- Attraction markers
- Accommodation locations entered by users
- Saved places
- Daily itinerary locations

Include required map attribution and follow provider usage policies.

### Attractions

Integrate a suitable public attraction data source, such as OpenStreetMap/Overpass or an optional Geoapify integration, subject to provider access and usage limits.

### Currency conversion

Integrate a suitable free exchange-rate API, such as Frankfurter, for supported currencies.

Implement caching, error handling, request limits and timeouts for external services.

Verify current API documentation and usage restrictions before implementation.

The core application must work without paid API keys. Clearly distinguish real external data, user-entered estimates and demonstration data.

## 10. Destination explorer

Create a destination discovery page where users can:

- Search cities and countries
- Browse popular destinations
- Filter destinations by region and travel style
- View destination details
- View current weather
- Explore attractions
- Save favorite destinations
- Start planning a trip

Create individual public destination pages with SEO-friendly URLs.

Do not invent destination ratings, live prices or popularity statistics.

## 11. Interactive maps

Create an interactive trip map.

Users should be able to:

- Zoom and navigate
- Select attractions
- View attraction information
- Display saved places
- Filter locations by category
- Display activities for a selected itinerary day

If actual routing data is unavailable, clearly label straight-line connections rather than presenting them as driving or walking routes.

## 12. Travel budget manager

Create a fully functional expense management system.

Expense categories:

- Flights
- Accommodation
- Food
- Transportation
- Attractions
- Shopping
- Entertainment
- Other

Features:

- Set a total trip budget
- Add planned expenses
- Add actual expenses
- Edit and delete expenses
- Calculate remaining budget
- Calculate spending per traveler
- Compare estimated and actual expenses
- Convert supported currencies
- Display expense distribution charts
- Display budget warnings

Store all expenses in the database.

## 13. Travel checklist

Create an interactive travel preparation checklist.

Automatically suggest items based on trip duration and travel style.

Categories:

- Documents
- Clothing
- Electronics
- Toiletries
- Medication
- Travel essentials
- Personal items

Allow users to add, edit, delete and complete checklist items.

Display completion progress.

Do not give definitive visa or entry requirements without verified official sources.

## 14. Database

Design a properly structured relational database using Prisma.

Include suitable models for:

- User
- Session
- UserPreferences
- Destination
- Trip
- ItineraryDay
- Activity
- Expense
- ChecklistItem
- FavoriteDestination
- SavedPlace
- ApiCache

Implement appropriate:

- Primary keys
- Foreign keys
- Relationships
- Unique constraints
- Database indexes
- Creation and update timestamps
- Cascade deletion where appropriate

Create database migrations and a demonstration seed script using clearly identified sample data.

## 15. SEO and rendering

The university coursework requires SEO optimization and rendering techniques.

Implement:

- Server-side rendering
- Static generation where appropriate
- Dynamic page metadata
- Unique page titles
- Meta descriptions
- Canonical URLs
- Open Graph metadata
- Sitemap.xml
- Robots.txt
- Semantic HTML
- Image optimization
- Structured data where appropriate
- SEO-friendly URLs

Public pages should be indexable, while private dashboards and personal trips should not be indexed.

Document the reasons for selecting each rendering approach.

## 16. Security

Follow recognized web security best practices.

Implement:

- Secure password hashing
- Secure session cookies
- Server-side authorization
- Input validation
- Protection against SQL injection
- Protection against XSS
- CSRF protection for state-changing requests
- Rate limiting
- Safe error handling
- Environment variable management
- Protection against unauthorized access to other users' trips
- External API request validation

Never expose API keys or secrets in frontend code.

Create an .env.example file without real credentials.

Ensure sensitive files are excluded from Git.

## 17. Accessibility

Follow WCAG accessibility principles.

Implement:

- Keyboard navigation
- Visible focus indicators
- Accessible forms
- Proper labels
- Alternative text for images
- Appropriate color contrast
- Semantic HTML elements
- Accessible modal dialogs
- Reduced-motion support

Make the application usable on different screen sizes and with assistive technologies.

## 18. Testing

Create meaningful automated tests for:

- User registration
- Login and logout
- Protected routes
- Trip creation
- Trip editing and deletion
- Itinerary generation
- Budget calculations
- Expense management
- Database operations
- External API error handling
- Unauthorized access attempts

Include functional and end-to-end testing using appropriate tools such as Vitest and Playwright.

Test responsive layouts and accessibility.

Do not claim that tests passed unless they were actually executed successfully.

## 19. Project architecture

Use a clean, modular and maintainable architecture.

Separate:

- Frontend components
- Backend business logic
- API routes
- Database access
- Authentication
- External API clients
- Validation schemas
- Utility functions
- Types
- Tests

Avoid unnecessary dependencies and overengineering.

Use reusable components and meaningful naming.

Add concise comments explaining complex logic.

## 20. University coursework requirements

The project must demonstrate all of the following:

1. Fully functional frontend and backend.
2. User session management.
3. External API integration through the backend.
4. Responsive design.
5. SEO optimization.
6. Database integration.
7. Good UI/UX practices.
8. Web security.
9. Accessibility and usability testing.
10. Appropriate rendering techniques.

The project should be suitable for demonstrating to university teaching staff, and the code should be understandable enough for a second-year Computer Science student to explain during the project defense.

## 21. Documentation

Create a professional README.md containing:

- Project overview
- Features
- Technology stack
- System architecture
- Database structure
- Installation instructions
- Environment variable configuration
- External API documentation
- Testing instructions
- Security considerations
- Known limitations

Additionally, create a docs folder containing:

- REQUIREMENTS.md
- ARCHITECTURE.md
- DATABASE.md
- API.md
- SECURITY.md
- TESTING.md
- COURSEWORK.md

Include Mermaid diagrams for system architecture and database relationships.

COURSEWORK.md should provide material for a university report of no more than 2,750 words, including:

- Introduction
- Domain analysis
- Functional requirements
- Non-functional requirements
- System architecture
- Technology selection and justification
- Session management
- External API integration
- Database implementation
- Responsive design
- UI/UX and accessibility
- SEO and rendering
- Security
- Testing
- Conclusion

Document actual implementation decisions and results. Do not fabricate test results, references or completed features.

## 22. Development workflow

First inspect the current project directory.

Then:

1. Create an implementation plan.
2. Initialize the project.
3. Install compatible dependencies.
4. Configure the database.
5. Implement authentication.
6. Build the landing page and application layout.
7. Implement trip management.
8. Integrate external APIs.
9. Implement itinerary generation.
10. Implement expense management and checklists.
11. Improve the UI/UX.
12. Implement SEO and security.
13. Run automated tests.
14. Run linting and TypeScript checks.
15. Build the production version.
16. Fix discovered errors.
17. Create documentation.

Prioritize a fully working core application before implementing optional enhancements.

Do not stop after creating the landing page. Do not leave essential features as placeholders or non-functional buttons.

Do not overwrite unrelated files or expose credentials.

Do not submit anything to the university.

## 23. Final acceptance criteria

The project is considered complete when:

- The application starts successfully.
- Users can register and log in.
- Users can create, edit and delete trips.
- External API requests return real information.
- Users can generate and customize itineraries.
- Users can manage expenses.
- Maps work.
- Travel checklists work.
- Data persists after restarting the application.
- Private user data is protected.
- The website works on mobile and desktop.
- SEO metadata is implemented.
- Core tests pass.
- The production build completes successfully.
- Documentation is complete.

At the end, provide the exact commands required to run the application, the local website address, a summary of implemented features, actual test results and any remaining limitations.

Start implementing the application now.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
