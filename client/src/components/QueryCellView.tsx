import { useState } from 'react';
import { api } from '../api';
import type { QueryCell as QueryCellType, Connection } from '../types';

type Status = 'idle' | 'running' | 'dry-run-result' | 'committed' | 'error';

interface Props {
  cell: QueryCellType;
  paramValues: Record<string, string>;
  priorResults: Record<string, unknown>;
  connections: Connection[];
  onResult: (result: unknown) => void;
}

/** Resolve a dot-path like "rows.0.id" against an object */
function getPath(obj: unknown, path: string, fallback: string): string {
  const val = path.split('.').reduce<unknown>((cur, key) => {
    if (cur == null) return undefined;
    return (cur as Record<string, unknown>)[key];
  }, obj);
  return val == null ? fallback : String(val);
}

/**
 * Interpolates {{param}} from paramValues and {{steps.CellLabel.path}} from priorResults.
 * e.g. {{steps.Get User.rows.0.id}}
 */
function interpolate(
  template: string,
  params: Record<string, string>,
  steps: Record<string, unknown>
): string {
  return template.replace(/\{\{([\w\s.]+)\}\}/g, (match, key: string) => {
    const trimmed = key.trim();
    if (trimmed.startsWith('steps.')) {
      // steps.<CellLabel>.<dotpath>  — label may contain spaces
      const rest = trimmed.slice(6); // strip "steps."
      // Find which label matches (labels can contain spaces, so match greedily against known labels)
      const label = Object.keys(steps).find(l => rest === l || rest.startsWith(l + '.'));
      if (!label) return match;
      const subPath = rest.slice(label.length).replace(/^\./, '');
      return subPath ? getPath(steps[label], subPath, match) : JSON.stringify(steps[label]);
    }
    return params[trimmed] ?? match;
  });
}

export default function QueryCellView({ cell, paramValues, priorResults, connections, onResult }: Props) {
  const [status, setStatus] = useState<Status>('idle');
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isMutating = cell.dbType === 'mssql'
    ? /^\s*(insert|update|delete|merge|truncate)\b/i.test(cell.sql ?? '')
    : cell.operation !== 'find';

  function interp(s: string) {
    return interpolate(s, paramValues, priorResults);
  }

  async function run(dryRun: boolean) {
    setStatus('running');
    setError(null);
    try {
      const base = { connectionName: cell.connectionName, dbType: cell.dbType, dryRun };
      let body: Record<string, unknown>;
      if (cell.dbType === 'mssql') {
        body = { ...base, sql: interp(cell.sql ?? '') };
      } else {
        const [dbName, ...rest] = (cell.connectionName ?? '').split('/');
        body = {
          ...base,
          dbName: rest.length ? rest.join('/') : dbName,
          collection: cell.collection,
          operation: cell.operation,
          filter: interp(cell.filter ?? '{}'),
          update: cell.update ? interp(cell.update) : undefined,
        };
      }
      const res = await api.execute(body);
      setResult(res);
      const isDryRunPreview = dryRun && isMutating;
      setStatus(isDryRunPreview ? 'dry-run-result' : 'committed');
      if (!isDryRunPreview) onResult(res);
    } catch (e) {
      setError((e as Error).message);
      setStatus('error');
    }
  }

  const connExists = connections.some(c => c.name === cell.connectionName);
  const availableSteps = Object.keys(priorResults);
  const selfRef = (cell.sql ?? cell.filter ?? '').includes(`{{steps.${cell.stepId}.`);

  // Find any {{steps.X.*}} references in the SQL/filter that haven't run yet
  const content = cell.sql ?? cell.filter ?? '';
  const referencedSteps = [...content.matchAll(/\{\{steps\.(\w+)\./g)].map(m => m[1]);
  const missingSteps = [...new Set(referencedSteps)].filter(s => s !== cell.stepId && !availableSteps.includes(s));
  const missingDeps = missingSteps.length > 0;

  return (
    <div className={`cell cell-query status-${status}`}>
      <div className="cell-header">
        <span className="cell-label">{cell.label}</span>
        <span className="cell-stepid-badge">{cell.stepId}</span>
        <span className="cell-type">query · {cell.dbType}</span>
        {!connExists && <span className="warn">⚠ connection "{cell.connectionName}" not configured</span>}
        {selfRef && <span className="warn">⚠ references own step ID "{cell.stepId}" — use a prior step's ID instead</span>}
        {missingDeps && <span className="warn">⚠ waiting for: {missingSteps.join(', ')}</span>}
      </div>

      {availableSteps.length > 0 && (() => {
        // Extract all {{steps.X.path}} tokens used in this cell
        const used = [...content.matchAll(/\{\{(steps\.[\w.]+)\}\}/g)].map(m => m[1]);
        const unique = [...new Set(used)];
        if (unique.length === 0) return null;
        return (
          <div className="steps-hint">
            {unique.map(ref => {
              const resolved = interp(`{{${ref}}}`);
              const hasValue = resolved !== `{{${ref}}}`;
              return (
                <span key={ref} className={`step-chip${hasValue ? ' step-chip-resolved' : ''}`}>
                  <code>{`{{${ref}}}`}</code>
                  {hasValue && <span className="step-chip-value">{resolved}</span>}
                </span>
              );
            })}
          </div>
        );
      })()}

      {cell.dbType === 'mssql' && (
        <pre className="code">{interp(cell.sql ?? '')}</pre>
      )}
      {cell.dbType === 'mongodb' && (
        <pre className="code">
          {cell.collection}.{cell.operation}({interp(cell.filter ?? '{}')})
        </pre>
      )}

      <div className="cell-actions">
        {status !== 'running' && status !== 'committed' && (
          <button onClick={() => run(isMutating)} disabled={!connExists || missingDeps}>
            {isMutating ? 'Dry Run' : 'Run'}
          </button>
        )}
        {status === 'dry-run-result' && (
          <button className="commit-btn" onClick={() => run(false)}>
            ✓ Commit Changes
          </button>
        )}
        {status === 'committed' && <span className="success">✓ Done</span>}
        {status === 'running' && <span className="running">Running…</span>}
      </div>

      {status === 'dry-run-result' && result && (
        <div className="result dry-run">
          <strong>Dry run preview</strong>
          <pre>{JSON.stringify(result, null, 2)}</pre>
        </div>
      )}
      {status === 'committed' && result && (
        <div className="result committed">
          <pre>{JSON.stringify(result, null, 2)}</pre>
        </div>
      )}
      {status === 'error' && <div className="result error">{error}</div>}
    </div>
  );
}
