# Development Guide

## Running the project
```bash
# From repo root
npm install
npm install --prefix client
npm install --prefix server

# Copy and fill in connections
cp .env.example server/.env

# Start both dev servers
npm run dev
# client → http://localhost:5173 (Vite, proxies /api to :3001)
# server → http://localhost:3001
```

## Running tests
```bash
npm test --prefix server   # 9 tests (templateService, connectionService)
npm test --prefix client   # 20 tests (QueryCellView, TemplateBrowser, TemplateEditor)
```

## Test setup notes (Windows-specific)
- Client tests use `pool: 'vmThreads'` in `vite.config.ts` — required on Windows to avoid worker timeout with the `forks` pool
- react-router-dom is pinned to v6.30.x — v7 ships mixed CJS/ESM that breaks vmThreads
- Server tests use Vitest 4.x directly

## Adding a new cell type
1. Add interface to `client/src/types.ts` and `server/src/types.ts`
2. Add a new `*CellView` component in `client/src/components/`
3. Add the cell type to the union in `TemplateEditor.tsx` (add/form cell buttons)
4. Render it in `NotebookPage.tsx` cells map
5. If it produces output, call `onResult` and store by `cell.stepId`

## Adding a new DB type
1. Add a runner in `server/src/<db>Runner.ts`
2. Add a branch in `server/src/routes.ts` POST /api/execute
3. Update `connectionService.ts` type detection (currently: `mongodb` prefix → mongodb, else mssql)
4. Add the dbType option to `QueryCell` in both `types.ts` files
5. Update `QueryCellView.tsx` to build the correct request body

## Template files
- Stored as `templates/<uuid>.json`
- Version-controllable — commit them to track workflow history
- The `templates/` directory is NOT gitignored

## Key design decisions
- **No database for the tool itself** — file system is the store
- **Credentials never leave the server** — `/api/connections` returns `{ name, type }` only
- **Dry-run is the default** for all mutating operations — explicit commit required
- **stepId not label** is used for `{{steps.*}}` references — labels can change freely
- **MSSQL `rows`** is `result.recordsets[0]` (flat array of row objects), not `result.recordsets` (array of arrays)
