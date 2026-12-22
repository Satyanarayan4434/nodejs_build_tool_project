# Employee Management App (3-Tier Node.js + MySQL)

Simple 3-tier Employee Management web application built with Node.js, Express 5, MySQL (`mysql2`), and vanilla HTML/CSS/JS to practice build tools and deployment.

## Architecture

- **Presentation tier**: `public/` (HTML, CSS, JS)
- **Application / API tier**: `src/server.js`, `src/app.js`, `src/employeeService.js`, `src/config.js`
- **Data tier**: `src/db.js`, `src/employeeRepo.js`, `db/schema.sql`, `db/seed.sql`

See `nodejs_project_architecture.txt` for the full summary.

## Local Setup

Requires Node.js >= 20.12 (uses built-in `node:test` and `process.loadEnvFile`) and a running MySQL/MariaDB server.

```bash
cp .env.example .env      # Edit DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME
npm install
npm run db:seed           # Creates database + table and inserts 4 sample rows
```

## Build, Run & Test

```bash
npm test                  # Unit tests (no DB required)
npm run build             # Checks JS syntax and creates deployable dist/ artifact
npm run start:dist        # Runs the built app from dist/ on http://localhost:3000
npm run test:e2e          # Live API + MySQL CRUD tests (set E2E_BASE_URL if needed)
```

For development from source, run `npm start`. To apply schema only (no sample rows), run `npm run db:init`.

## Deployment with Docker

```bash
docker compose up --build
```

MySQL initializes from `db/schema.sql` and `db/seed.sql` automatically; the app container waits for the DB healthcheck before starting. The `Dockerfile` runs a multi-stage build producing a non-root production image from `dist/`.

## API Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service and MySQL connectivity check (`200` / `503`) |
| `GET` | `/api/employees?q=&status=` | List employees with optional search & status filter |
| `GET` | `/api/employees/:id` | Get one employee |
| `POST` | `/api/employees` | Create an employee |
| `PUT` | `/api/employees/:id` | Update an employee |
| `DELETE` | `/api/employees/:id` | Delete an employee |
