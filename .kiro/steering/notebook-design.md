# Notebook & Template Design

## Template structure (JSON on disk)
```typescript
{
  id: string           // UUID
  name: string
  description: string
  tags: string[]       // for filtering on home screen
  parameters: Parameter[]
  cells: Cell[]
  createdAt: string    // ISO
  updatedAt: string
}

Parameter = { name: string; type: 'string'|'number'|'boolean'|'date'; defaultValue?: string }

Cell = QueryCell | FormCell

QueryCell = {
  id: string; type: 'query'; label: string; stepId: string
  dbType: 'mssql' | 'mongodb'; connectionName: string
  // mssql
  sql?: string
  // mongodb
  collection?: string; dbName?: string
  operation?: 'find' | 'updateMany' | 'deleteMany'
  filter?: string    // JSON string, double quotes required
  update?: string    // JSON string
}

FormCell = {
  id: string; type: 'form'; label: string; stepId: string
  fields: { name: string; label: string; type: string }[]
}
```

## stepId
- Every cell has a `stepId` (e.g. `Step1`, `Step2`) — auto-assigned on creation, user-overridable
- stepId must be unique within a template (editor enforces this)
- stepId is used in `{{steps.*}}` references — NOT the cell label
- The editor shows `{{steps.StepID.…}}` hint below the stepId input

## Parameter interpolation syntax
Used in SQL, MongoDB filter/update fields:

| Syntax | Source |
|--------|--------|
| `{{paramName}}` | Top-level notebook parameter |
| `{{steps.StepID.field}}` | Result of a prior cell by stepId |
| `{{steps.StepID.rows.0.columnName}}` | First row of an MSSQL query result |
| `{{steps.StepID.fieldName}}` | Form cell submitted value |
| `{{steps.StepID.matchedDocs.0.field}}` | First matched doc from MongoDB dry-run |

- Interpolation is **case-sensitive** — `steps.` must be lowercase
- Unresolved tokens are left as-is (not blanked out)
- Self-references (`{{steps.Step1.*}}` inside Step1's own SQL) are detected and warned

## Cell execution flow (runtime)
1. User fills in top-level parameters
2. Cells run top-to-bottom
3. Each cell's result is stored in `cellResults` (keyed by `stepId`) in `NotebookPage` state
4. `priorResults(i)` passes only results from cells 0..i-1 to cell i
5. A cell's Run/Dry Run button is **disabled** if any `{{steps.X.*}}` reference in its SQL/filter refers to a stepId not yet in `priorResults`
6. After a dry-run on a mutating query, a "Commit" button appears — clicking it re-runs with `dryRun: false`
7. Form cells: Submit stores `{ fieldName: value }` as the cell's result

## Step reference chips
Each query cell shows chips for every `{{steps.*}}` token it uses:
- Blue chip = referenced step hasn't run yet
- Green chip = step has run, shows resolved value inline

## MongoDB filter format
Must be valid JSON (double quotes, not single quotes):
```json
{"data.dealID": "100324"}
```
NOT MongoDB shell syntax: `{'data.dealID': '100324'}` — this will fail JSON.parse on the server.
