# RoamList

A personal travel wishlist: save destinations, plan dates, keep notes, and check the weather. Built for the CSC 372 final project.

**Live app:** [roamlist.onrender.com](https://roamlist.onrender.com/)

**Repository:** https://github.com/ziyad-mou/Web372-FinalProject

![RoamList interface](docs/preview.jpg)

## Features

- Register, log in, and log out with private, per-user trip collections.
- Search cities using Open-Meteo's Geocoding API.
- Create, read, update, and delete trips stored in PostgreSQL.
- Track Wishlist, Planned, and Visited status; filter and search saved trips.
- View current weather and a seven-day forecast in Fahrenheit.
- Responsive layout, labeled forms, keyboard-accessible dialogs, focus indicators, status messages, and a skip link.

Forecasts describe the next seven days, **not** arbitrary future travel dates. Dates are optional; an end date requires a start date and cannot precede it.

## Stack and architecture

- Frontend: semantic HTML, CSS, vanilla JavaScript with `fetch`.
- Backend: Node.js 24 and Express 5.
- Database: PostgreSQL hosted on Neon.
- External APIs: [Open-Meteo Weather](https://open-meteo.com/en/docs) and [Geocoding](https://open-meteo.com/en/docs/geocoding-api), with GeoNames location data.
- Hosting: Render runs the Express backend and serves the frontend; Neon hosts PostgreSQL.

```text
public/                 Browser interface, styles, and client-side requests
src/routes/             URL and HTTP method definitions
src/controllers/        Authentication, trip validation flow, and API integration
src/models/             Parameterized SQL queries
src/middleware/         Session authentication
src/validation.js       Trip input validation
src/app.js              Express configuration and errors
src/server.js           Startup, schema setup, and graceful shutdown
sql/schema.sql          Tables, constraints, and indexes
tests/                  API integration tests and weather fallback tests
```

### Data model

`users` stores name, unique normalized email, and salted scrypt password hashes. `sessions` stores SHA-256 hashes of random session tokens, user references, and expiration times. `trips` stores owner, city, country, coordinates, optional dates, status, notes, and creation timestamp. Foreign keys and checks enforce ownership relationships and valid values.

Every trip query includes the authenticated user's ID. Changing an ID in a request does not grant access to another user's trip. Session cookies are HttpOnly and SameSite=Lax, and Secure in production. Logout revokes the database session. Mutating API requests require JSON and reject mismatched browser origins. User content is escaped before rendering. Upstream calls have timeouts and a small ten-minute cache.

## Run locally

Requirements: Node.js 24, npm, and a Neon PostgreSQL connection string. A local PostgreSQL installation is not required to run the app with Neon.

```sh
npm ci
cp .env.example .env
# Set DATABASE_URL in .env to your Neon PostgreSQL connection string.
npm start
```

Open http://localhost:3000 and create your own account. There are no seeded accounts or public default passwords. Startup automatically applies the idempotent schema. You can also run `npm run db:migrate` explicitly. Use `npm run dev` to restart automatically when server files change.

For an independent copy, create your own Neon database and use its connection string. Local PostgreSQL is also supported by setting `DATABASE_URL` to a local database URL. The app originally used local PostgreSQL during development; the deployed app now uses Neon.

### Environment variables

| Variable            | Purpose                                                                                     |
| ------------------- | ------------------------------------------------------------------------------------------- |
| `DATABASE_URL`      | Neon PostgreSQL connection string; required                                                      |
| `PORT`              | HTTP port; defaults to 3000; Render supplies its port                                       |
| `NODE_ENV`          | Set to `production` on Render for Secure cookies                                            |
| `APP_ORIGIN`        | Optional exact app origin; defaults to the request origin. If set on Render, use the live HTTPS URL |
| `TEST_DATABASE_URL` | Dedicated PostgreSQL database used only by integration tests                                |

Never commit `.env` or database credentials. For external database providers, use their supplied TLS-enabled connection string; do not disable certificate validation.

## API reference

All `/trips` and `/locations` endpoints require a valid session cookie. Mutations use `Content-Type: application/json`. Errors return `{ "error": "message" }` with an appropriate status code.

| Method | Route                    | Behavior                                  | Success |
| ------ | ------------------------ | ----------------------------------------- | ------- |
| POST   | `/api/auth/register`     | Create account with name, email, password | 201     |
| POST   | `/api/auth/login`        | Log in with email/password                | 200     |
| GET    | `/api/auth/me`           | Get the signed-in user                    | 200     |
| POST   | `/api/auth/logout`       | Revoke session                            | 204     |
| GET    | `/api/trips`             | Read the user's trips                     | 200     |
| POST   | `/api/trips`             | Create a trip                             | 201     |
| PUT    | `/api/trips/:id`         | Replace editable trip fields              | 200     |
| DELETE | `/api/trips/:id`         | Delete an owned trip                      | 204     |
| GET    | `/api/locations?q=Miami` | Search for destinations                   | 200     |
| GET    | `/api/trips/:id/weather` | Current weather and next 7 days           | 200     |
| GET    | `/health`                | Verify server and database readiness      | 200     |

Example POST/PUT body:

```json
{
  "city": "Miami",
  "country": "United States",
  "latitude": 25.77427,
  "longitude": -80.19366,
  "start_date": "2026-12-10",
  "end_date": "2026-12-12",
  "status": "planned",
  "notes": "Walk along the beach."
}
```

Error statuses include 400 (validation), 401 (login required), 403 (origin), 404 (missing/not-owned trip), 409 (duplicate email), 413 (body too large), 415 (content type), 429 (rate limit), 502 (external service outage), and 500 (unexpected failure).

## Testing

```sh
createdb roamlist_test
TEST_DATABASE_URL=postgresql://localhost:5432/roamlist_test npm test
```

Use a dedicated test database. Tests create uniquely named test users and remove only those users afterward. They verify registration, password hashing, login/logout, actual database persistence, all four CRUD methods, isolation between accounts, input validation, cross-origin rejection, external API success, and external API failure. External responses are controlled fixtures in the automated tests; real API access is checked separately during manual verification.

GitHub Actions runs the tests against PostgreSQL 17 on pushes and pull requests.

## Deployment

The live deployment uses Render for the Node/Express web service and Neon for PostgreSQL.

- Build command: `npm ci`
- Start command: `npm start`
- Environment: `NODE_ENV=production` and `DATABASE_URL` set privately to the Neon connection string.
- `APP_ORIGIN` can be omitted: the server derives it from the request host and trusted Render proxy protocol. If set, use the live HTTPS URL, not localhost.
- `/health` checks the server's database connection.

The existing service is managed through the Render Dashboard. `render.yaml` is an optional template for a **new** deployment; it prompts for a Neon connection string and does not create a Render database. No database password is stored in this repository. Database tables are initialized at server startup under a PostgreSQL transaction advisory lock.

Weather requests normally go through Express. If Open-Meteo rate-limits the hosting server, the browser requests the public forecast directly, without sending account credentials, and caches the result for ten minutes.

## Rubric checklist

| Requirement                                | Implementation                             |
| ------------------------------------------ | ------------------------------------------ |
| Express backend; routes/controllers/models | `src/` separation                          |
| GET, POST, PUT, DELETE                     | `/api/trips` routes                        |
| Responsive semantic frontend               | `public/`                                  |
| PostgreSQL with full CRUD                  | `users`, `sessions`, `trips`               |
| External API                               | Open-Meteo city search and weather         |
| Login/logout                               | Database-backed cookie sessions            |
| Live deployment                            | Render app + Neon database; live URL above       |
| Design and implementation review            | Design choices, challenges, and future work below |

## Design and implementation review

**Design choices.** RoamList focuses on one main resource, a trip, so every required CRUD operation fits a clear user flow. Vanilla JavaScript keeps the frontend small and makes the relationship between buttons and HTTP requests easy to explain. Express routes, controllers, and models separate request mapping, application behavior, and SQL. PostgreSQL relationships connect each trip and session to a user.

**Challenges and solutions.** Dates need to stay as calendar dates rather than shift across time zones, so PostgreSQL DATE values are returned as strings. Authentication needs more than hiding buttons, so every database query checks the authenticated owner. Weather services can fail or have limited prediction windows, so the app includes timeouts, failure messages, and explicit seven-day forecast labeling. The deployed weather endpoint encountered Open-Meteo rate limits on the hosting server. A browser fallback requests the public forecast without account credentials when that specific error occurs and caches successful responses for ten minutes.

**Request flow.** A trip form sends a `fetch` request to an Express route. The controller validates the input, the model executes a parameterized SQL query, and the frontend updates from the response. A session cookie identifies the signed-in user. Foreign keys link trips and sessions to user accounts. Server-side validation also checks requests made outside the browser interface.

**Future work.** Possible additions include password reset and verified email, trip sharing, photos, pagination, and a shared rate-limit store for multi-instance deployments. These features are outside this focused class-project version.
