import { useState } from 'react';
import { api } from '../api';
import type { QueryCell as QueryCellType, Connection } from '../types';

type Status = 'idle' | 'running' | 'dry-run-result' | 'committed' | 'error';

interface Props {
  cell: QueryCellType;
  paramValues: Record<string, string>;
  connections: Connection[];
}

function interpolate(template: string, params: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, k) => params[k] ?? `{{${k}}}`);
}

export default function QueryCellView({ cell, paramValues, connections }: Props) {
  const [status, setStatus] = useState<Status>('idle');
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isMutating = cell.dbType === 'mssql'
    ? /^\s*(insert|update|delete|merge|truncate)\b/i.test(cell.sql ?? '')
    : cell.operation !== 'find';

  async function run(dryRun: boolean) {
    setStatus('running');
    setError(null);
    try {
      const base = { connectionName: cell.connectionName, dbType: cell.dbType, dryRun };
      let body: Record<string, unknown>;
      if (cell.dbType === 'mssql') {
        body = { ...base, sql: interpolate(cell.sql ?? '', paramValues) };
      } else {
        const [dbName, ...rest] = (cell.connectionName ?? '').split('/');
        body = {
          ...base,
          dbName: rest.length ? rest.join('/') : dbName,
          collection: cell.collection,
          operation: cell.operation,
          filter: cell.filter ? interpolate(cell.filter, paramValues) : '{}',
          update: cell.update ? interpolate(cell.update, paramValues) : undefined,
        };
      }
      const res = await api.execute(body);
      setResult(res);
      setStatus(dryRun && isMutating ? 'dry-run-result' : 'committed');
    } catch (e) {
      setError((e as Error).message);
      setStatus('error');
    }
  }

  const connExists = connections.some(c => c.name === cell.connectionName);

  return (
    <div className={`cell cell-query status-${status}`}>
      <div className="cell-header">
        <span className="cell-label">{cell.label}</span>
        <span className="cell-type">query · {cell.dbType}</span>
        {!connExists && <span className="warn">⚠ connection "{cell.connectionName}" not configured</span>}
      </div>

      {cell.dbType === 'mssql' && (
        <pre className="code">{interpolate(cell.sql ?? '', paramValues)}</pre>
      )}
      {cell.dbType === 'mongodb' && (
        <pre className="code">
          {cell.collection}.{cell.operation}({interpolate(cell.filter ?? '{}', paramValues)})
        </pre>
      )}

      <div className="cell-actions">
        {status !== 'running' && status !== 'committed' && (
          <button onClick={() => run(isMutating)} disabled={!connExists}>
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
