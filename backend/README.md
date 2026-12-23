# OfficeStore API — development database

The storefront remains independent at http://127.0.0.1:5173. This API runs at port 3001. Node.js 22.12+ on the 22 line or 24+ is required in this phase. Customer authentication, profile, address and read-only catalog and order creation/history/cancellation APIs are available for local testing. Protected local administration is available for catalog writes, stock and order management (see [admin setup](../docs/ADMIN.md)); real payment processing is not implemented. See [orders](../docs/ORDERS.md).

## Recommended: one terminal for local development

Open the **inner repository folder** in VS Code (the folder containing both `package.json` and `backend/`). On the first switch to the unified launcher, stop any previously started standalone Frontend and Backend terminals with Ctrl+C. Then run from the repository root:

```powershell
npm.cmd run dev:all
```

It checks ports, starts local Docker Desktop when supported, starts the Compose PostgreSQL service, applies pending migrations, builds the API, and starts both web servers. It prints READY only after checking database readiness through the frontend proxy. It never deletes the Compose volume, replaces existing .env, or automatically reseeds existing products. To populate a fresh development catalog, optionally run `npm.cmd run dev:all -- --seed`.

The same command cannot start another managed session. A loopback-only control listener (port 3011) coordinates the launcher; a local ignored session token authorizes stopping only that session. Existing standalone or unknown listeners are reported, never killed automatically. No automatic port shifting is allowed.

From the repository root, `npm.cmd run dev:stop` stops the managed Frontend and Backend without stopping PostgreSQL; `npm.cmd run dev:restart` stops the managed session and starts the updated code again. Ctrl+C in the launcher terminal also stops both web servers. For macOS/Linux use npm instead of npm.cmd. Docker Desktop must already be installed; if it cannot start automatically, open it manually. The launcher intentionally supports only the local Compose dev database on port 5433, not production or alternative database setups.

## Windows: manual development (alternative)

From the repository root, open a new PowerShell terminal. Leave the Vite terminal running. Stop a previous API with Ctrl+C before starting the new version on port 3001.

```powershell
cd backend
npm.cmd ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
docker compose up -d --wait
npm.cmd run db:migrate
npm.cmd run db:status
npm.cmd run db:seed:catalog
npm.cmd run dev
```

The sample `.env` and Compose service create a **local development** PostgreSQL 17 database `officestore_dev` on 127.0.0.1:5433 with a named volume. The catalog seed adds 20 prototype products and 33 categories/subcategories, with unverified demo prices and stock, no user or order data. It can run repeatedly without overwriting existing products. The separate db:seed command is an optional inactive fixture. `docker compose stop` stops the database while preserving the volume. Do not use `docker compose down -v` unless you explicitly want to delete the local database volume. Never use example passwords or this configuration for production.

If Docker is not available, install PostgreSQL 17 locally using the official PostgreSQL installer, create a local user and database `officestore_dev` owned by that user, and set `DATABASE_URL` in `backend/.env` to the actual local connection string (often port 5432 rather than 5433). Then run the same npm commands without the Docker command. Do not change configuration on an existing production database.

## Verify the API

- http://127.0.0.1:3001/api/v1/health — HTTP 200 `{"status":"ok","service":"officestore-api"}` checks process liveness only.
- http://127.0.0.1:3001/api/v1/ready — HTTP 200 `{"status":"ready","database":"ok"}` once the API connects and all four schema migrations are applied. Otherwise HTTP 503 with `not_configured`, `migration_required` or `unavailable`.

The API reads `.env` from the backend working directory; environment variables supplied by the shell take precedence. Defaults: `API_HOST=127.0.0.1`, `API_PORT=3001`, `API_CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173`. The database is optional for health and required for readiness. Keep services local. Never commit `.env`, actual customer data, or merchant credentials.

## Checks

`npm.cmd run db:validate` validates the Prisma model. `npm.cmd test` builds and runs liveness/configuration tests, intentionally without DB connectivity. `npm.cmd run test:db` runs real-PostgreSQL integration tests only against a separate local `officestore_test` database after migrations; it will reject the development or nonlocal database. GitHub Actions starts an isolated PostgreSQL service and runs both test groups. For macOS/Linux use `npm` instead of `npm.cmd`.

Prisma is pinned to stable 7.10.1; npm overrides patch its Effect and mysql2 transitive dependencies in the lockfile. Re-evaluate overrides when upgrading Prisma. Account authentication and profile/address integration are implemented for local testing. Email verification, password recovery, verified inventory, catalog editing, order processing, payments and scheduling remain later work. Restart the root Vite dev server after updating; see [customer auth setup](../docs/CUSTOMER-AUTH.md).

See [catalog development](../docs/CATALOG.md), [architecture](../docs/BACKEND-ARCHITECTURE.md) and [database design](../docs/DATABASE.md).
