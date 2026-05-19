# Architecture

## Overview
Local web-based DB admin notebook tool. Lets users create, save, and reuse notebook-style workflows for diagnosing and fixing data issues in SQL Server (Azure SQL + local MSSQL) and MongoDB databases.

## Stack
- **Monorepo** at `D:\src\admin-tools`
- **Client**: `client/` — Vite + React 19 + TypeScript, react-router-dom v6, no state management library
- **Server**: `server/` — Express 4.22 + TypeScript, ESM (`"type": "module"`), tsx for dev
- **Test runner**: Vitest 4.x in both packages
- **Dev**: `npm run dev` from root starts both via `concurrently`

## Key directories
```
client/src/
  api.ts              — fetch wrapper for all /api/* calls
  types.ts            — shared TypeScript interfaces (Cell, Template, Connection, etc.)
  utils.ts            — crypto.randomUUID() wrapper
  pages/
    TemplateBrowser   — home screen, search + tag filter
    NotebookPage      — runtime view: param bar + ordered cells
    TemplateEditor    — create/edit templates
  components/
    QueryCellView     — query cell with dry-run → commit flow + steps interpolation
    FormCellView      — form cell for mid-workflow input collection

server/src/
  index.ts            — Express app entry, dotenv, CORS
  routes.ts           — all /api/* routes
  types.ts            — shared TypeScript interfaces (mirrors client/src/types.ts)
  templateService.ts  — CRUD for templates/*.json files
  connectionService.ts — parses CONN_* env vars, never exposes credentials
  mssqlRunner.ts      — mssql package, dry-run via transaction rollback
  mongoRunner.ts      — mongodb package, dry-run via find preview

templates/            — saved notebook templates as JSON files (version-controllable)
server/.env           — DB connection strings (gitignored)
```

## API surface
| Method | Path | Description |
|--------|------|-------------|
| GET | /api/health | `{ ok: true }` |
| GET | /api/connections | List `{ name, type }` — no credentials |
| GET | /api/templates | List all templates (no `cells` field) |
| GET | /api/templates/:id | Full template with cells |
| POST | /api/templates | Create template |
| PUT | /api/templates/:id | Update template |
| DELETE | /api/templates/:id | Delete template |
| POST | /api/execute | Run a query cell (MSSQL or MongoDB) |

## Execute payload shapes
**MSSQL:**
```json
{ "connectionName": "LOCAL_SQL", "dbType": "mssql", "dryRun": true, "sql": "UPDATE ..." }
```
**MongoDB:**
```json
{ "connectionName": "LOCAL_MONGO", "dbType": "mongodb", "dryRun": true,
  "dbName": "mydb", "collection": "orders", "operation": "updateMany",
  "filter": "{\"status\": \"broken\"}", "update": "{\"$set\": {\"status\": \"fixed\"}}" }
```

## Connection config (`server/.env`)
```
CONN_LOCAL_SQL=Server=localhost;Database=mydb;User Id=sa;Password=...;TrustServerCertificate=true
CONN_AZURE_SQL=Server=myserver.database.windows.net;Database=mydb;Authentication=Active Directory Default;
CONN_LOCAL_MONGO="mongodb://user:pass@host:27017/dbname"
```
- Prefix must be `CONN_` (uppercase)
- MongoDB strings must start with `mongodb://` or `mongodb+srv://`
- Wrap values containing `$` or special chars in double quotes

## Dry-run behaviour
- **MSSQL**: mutating queries (`INSERT/UPDATE/DELETE/MERGE/TRUNCATE`) are wrapped in a transaction that is always rolled back. Returns `{ rows, rowsAffected, dryRun: true }`.
- **MongoDB**: writes (`updateMany`, `deleteMany`) run a `find` with the same filter instead. Returns `{ matchedDocs, dryRun: true }`.
- SELECTs and MongoDB `find` are never dry-run.
