# Employee Management App (3-Tier Node.js + MySQL)

Simple 3-tier Employee Management web application built with Node.js, Express 5, MySQL (`mysql2`), and vanilla HTML/CSS/JS to practice build tools, CI/CD, Docker, and Kubernetes.

## Architecture

- **Presentation tier**: `public/` (HTML, CSS, JS)
- **Application / API tier**: `src/server.js`, `src/app.js`, `src/employeeService.js`, `src/config.js`
- **Data tier**: `src/db.js`, `src/employeeRepo.js`, `db/schema.sql`, `db/seed.sql`
- **DevOps**: `.github/workflows/`, `Dockerfile`, `.dockerignore`, `docker-compose.yml`, `k8s/`

See `nodejs_project_architecture.txt` for the full summary.

## Local Setup

Requires Node.js >= 20.12 (uses built-in `node:test` and `process.loadEnvFile`) and a running MySQL/MariaDB server.

```bash
cp .env.example .env      # Edit DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME
npm install
npm run db:seed           # Creates database (if allowed) + table and inserts 4 sample rows
```

## Build, Run & Test

```bash
npm test                  # Unit tests (no DB required)
npm run build             # Checks JS syntax and creates deployable dist/ artifact
npm run start:dist        # Runs the built app from dist/ on http://localhost:3000
npm run test:e2e          # Live API + MySQL CRUD tests (set E2E_BASE_URL if needed)
```

For development from source, run `npm start`. To apply schema only (no sample rows), run `npm run db:init`.

## Docker

```bash
docker compose up --build
```

MySQL initializes from `db/schema.sql` and `db/seed.sql` automatically; the app container waits for DB healthcheck before starting and exposes `/api/readyz` for container health. `.dockerignore` keeps `node_modules`, `.env`, `dist`, and `k8s` out of the image context.

## Kubernetes (kind / minikube)

```bash
docker build -t employee-management-app:1.0.0 .
# Load local image into your cluster:
# kind load docker-image employee-management-app:1.0.0
# or: minikube image load employee-management-app:1.0.0

cp k8s/secret.example.yaml k8s/secret.yaml   # Replace CHANGE_ME_* values (gitignored)
kubectl apply -k k8s/
kubectl -n employee-app wait --for=condition=complete job/db-init --timeout=120s
kubectl -n employee-app rollout status deploy/employee-app
kubectl -n employee-app port-forward svc/employee-app 3000:80
```

## CI/CD (GitHub Actions)

- **CI** (`.github/workflows/ci.yml`): runs unit tests, builds `dist/`, runs live E2E tests against `mysql:8.4` using a least-privilege DB user, validates `docker compose config`, builds the Docker image, and renders `k8s/` with `kubectl kustomize`.
- **CD** (`.github/workflows/cd.yml`): on `v*` git tags or manual dispatch, builds and pushes the container image to GitHub Container Registry (`ghcr.io/<owner>/<repo>`).

## API Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/healthz` | Liveness probe (always `200` when event loop is alive) |
| `GET` | `/api/readyz` | Readiness probe with MySQL ping (`200` / `503`) |
| `GET` | `/api/health` | Alias of `/api/readyz` |
| `GET` | `/api/employees?q=&status=` | List employees with optional search & status filter |
| `GET` | `/api/employees/:id` | Get one employee |
| `POST` | `/api/employees` | Create an employee |
| `PUT` | `/api/employees/:id` | Update an employee |
| `DELETE` | `/api/employees/:id` | Delete an employee |
