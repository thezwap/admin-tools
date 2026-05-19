# Known Issues & Decisions

## Resolved bugs (for context)
These were fixed during development — document them so the same mistakes aren't repeated.

### `rows` shape from MSSQL
`mssql`'s `result.recordsets` is an array of recordsets (one per SQL statement). We return `result.recordsets[0]` as `rows` so that `{{steps.Step1.rows.0.columnName}}` works naturally. Do NOT change this back to `result.recordsets`.

### Cell results keyed by stepId, not cell.id
`cellResults` in `NotebookPage` is keyed by `cell.stepId` (e.g. `"Step1"`), not `cell.id` (UUID). Both `onResult` and `onSubmit` callbacks store by `stepId`. `priorResults()` also reads by `stepId`. These must stay consistent.

### FormCellView must receive priorResults
`FormCellView` must be passed `priorResults={priorResults(i)}` in `NotebookPage` — otherwise the "waiting for" dependency check on downstream query cells never clears after form submission.

### steps.* interpolation is case-sensitive
`{{steps.Step1.rows.0.id}}` works. `{{Steps.Step1.rows.0.id}}` does NOT — the `steps.` prefix must be lowercase. This is intentional and documented in the UI.

### Self-references
A cell referencing its own stepId (e.g. Step1's SQL contains `{{steps.Step1.*}}`) will never resolve — the cell hasn't run yet when it runs. The UI shows a warning for this. The fix is to use a top-level parameter instead.

### MongoDB connection string with special characters
If the MongoDB password contains `$`, `#`, or other special chars, wrap the entire value in double quotes in `server/.env`:
```
CONN_LOCAL_MONGO="mongodb://user:p@$$word@host:27017/db"
```
Without quotes, `dotenv` may misparse the value, causing the driver to receive a truncated/invalid connection string.

### MongoDB filter must be valid JSON
The filter field is parsed with `JSON.parse()` on the server. Must use double quotes:
- ✅ `{"field": "value"}`
- ❌ `{'field': 'value'}` — single quotes are not valid JSON

### react-router-dom version
Pinned to v6.30.x. Do NOT upgrade to v7 — it ships mixed CJS/ESM that breaks Vitest's `vmThreads` pool on Windows. The `vmThreads` pool is required because the `forks` pool has a worker startup timeout issue on Windows.

## Open / future work
- No authentication — this is a local-only tool, not intended for network exposure
- Connection pool management is naive (one pool per connection string, never closed) — fine for a local tool
- MongoDB `dbName` is a separate field on the cell — it is NOT extracted from the connection string
- No support for multiple SQL statements in one cell (only `recordsets[0]` is returned)
- Templates have no versioning beyond git history
- No import/export of templates beyond copying JSON files
