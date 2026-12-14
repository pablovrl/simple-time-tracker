# Simple Time Tracker

A time-tracking application with an Angular frontend and a NestJS API, managed with npm workspaces.

## Requirements

- A Node.js version compatible with both applications.
- npm `12.2.2`.
- Docker with Docker Compose for the local database.

## Project structure

```text
apps/
  api/   # NestJS API
  web/   # Angular frontend
```

See the [API README](apps/api/README.md) and [web README](apps/web/README.md) for application-specific details.

## Installation

Run from the repository root:

```bash
npm ci
```

## Development

Start each application in a separate terminal, from the repository root:

```bash
npm run dev:api
```

```bash
npm run dev:web
```

## Build

Build both applications:

```bash
npm run build
```

## Tests

Run API integration tests from the repository root with `npm run test:api`.
They require Bash and a running Docker Engine with Docker Compose. The command
builds the API, starts a disposable PostgreSQL container, applies the Drizzle
migrations, runs the tests, and removes the container and its data afterward.
It does not use an `.env` file or a development database.

Run frontend tests with `npm run test:web`.

## Database

The API uses PostgreSQL with Drizzle ORM. The schema is defined in
[`apps/api/src/database/schema.ts`](apps/api/src/database/schema.ts).
See the [data model diagram](docs/data-model.md) for entity relationships.

Start the local PostgreSQL 18 database from the repository root:

```bash
docker compose up -d --wait
```

The database is available at `localhost:5432`. Its credentials match
`apps/api/.env.example` and are intended for local development only.

Prepare the local environment file if it does not already exist:

```bash
cp apps/api/.env.example apps/api/.env
```

If you use a different PostgreSQL instance, update `DATABASE_URL` in
`apps/api/.env` with its connection details.

Generate SQL migrations from the schema (no database connection required):

```bash
npm run db:generate -w api
```

Apply migrations to a running PostgreSQL instance:

```bash
npm run db:migrate -w api
```

Applying migrations and starting the API require a valid `DATABASE_URL`.
The API loads `apps/api/.env` when run through the workspace scripts.

`GET /health` checks PostgreSQL with `SELECT 1` using two-second connection and
query timeouts. It returns HTTP 200 with
`{"status":"ok","database":{"status":"up"}}`, or HTTP 503 with
`{"status":"error","database":{"status":"down"}}` if the check fails.

Stop the database without deleting its data:

```bash
docker compose down
```

Data is stored in a persistent Docker volume and survives container recreation.
Do not use `docker compose down -v` unless you intend to delete the local database.

## Managing dependencies

Install a dependency for a specific workspace from the repository root:

```bash
npm install <package> -w api
npm install <package> -w web
```

Add `-D` for development dependencies.

Keep a single `package-lock.json` at the repository root. npm may create
`node_modules` directories inside individual workspaces when dependencies cannot
be shared, such as when applications require different versions. This is expected.
