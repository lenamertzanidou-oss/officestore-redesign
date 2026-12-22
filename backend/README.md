# OfficeStore API (development foundation)

Run these from the repository root in a second terminal, leaving the Vite terminal running:

```powershell
cd backend
npm.cmd ci
npm.cmd run dev
```

Open http://127.0.0.1:3001/api/v1/health. You should see `{"status":"ok","service":"officestore-api"}`. This checks that the API process is running; database, auth and all business functionality are not implemented yet. The storefront remains at http://127.0.0.1:5173 and is not connected to this API yet.

With Node.js 22 or newer, run `npm.cmd test` to compile and run tests; `npm.cmd run build` and `npm.cmd start` to run the compiled app. On macOS/Linux use `npm` in place of `npm.cmd`. `dev` builds once and starts the server; restart after code changes.

Optional process environment variables: `API_HOST` (default `127.0.0.1`), `API_PORT` (default `3001`), and `API_CORS_ORIGINS` (default `http://localhost:5173,http://127.0.0.1:5173`; comma-separated exact origins, no wildcard). No `.env` file is loaded automatically in this phase. Keep the API local until a production readiness review.

See [architecture and implementation sequence](../docs/BACKEND-ARCHITECTURE.md).
