import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import QueryCellView from '../components/QueryCellView';
import * as apiModule from '../api';
import type { QueryCell, Connection } from '../types';

const selectCell: QueryCell = {
  id: '1', type: 'query', label: 'Get Users', dbType: 'mssql',
  connectionName: 'PROD_SQL', sql: 'SELECT * FROM users WHERE id = {{userId}}',
};
const updateCell: QueryCell = {
  id: '2', type: 'query', label: 'Fix Email', dbType: 'mssql',
  connectionName: 'PROD_SQL', sql: 'UPDATE users SET email = {{email}} WHERE id = {{userId}}',
};
const stepsCell: QueryCell = {
  id: '3', type: 'query', label: 'Update From Step', dbType: 'mssql',
  connectionName: 'PROD_SQL', sql: "UPDATE users SET flag=1 WHERE id = {{steps.Get Users.rows.0.id}}",
};
const connections: Connection[] = [{ name: 'PROD_SQL', type: 'mssql' }];
const noop = () => {};

beforeEach(() => {
  vi.spyOn(apiModule.api, 'execute').mockResolvedValue({ rows: [[{ id: 1 }]], rowsAffected: [0], dryRun: false });
});

describe('QueryCellView', () => {
  it('shows Run button for SELECT', () => {
    render(<QueryCellView cell={selectCell} paramValues={{}} priorResults={{}} connections={connections} onResult={noop} />);
    expect(screen.getByRole('button', { name: 'Run' })).toBeInTheDocument();
  });

  it('shows Dry Run button for UPDATE', () => {
    render(<QueryCellView cell={updateCell} paramValues={{}} priorResults={{}} connections={connections} onResult={noop} />);
    expect(screen.getByRole('button', { name: 'Dry Run' })).toBeInTheDocument();
  });

  it('shows Commit button after dry-run result for mutating query', async () => {
    vi.spyOn(apiModule.api, 'execute').mockResolvedValue({ rows: [], rowsAffected: [3], dryRun: true });
    render(<QueryCellView cell={updateCell} paramValues={{}} priorResults={{}} connections={connections} onResult={noop} />);
    fireEvent.click(screen.getByRole('button', { name: 'Dry Run' }));
    await waitFor(() => expect(screen.getByRole('button', { name: '✓ Commit Changes' })).toBeInTheDocument());
  });

  it('does NOT show Commit button for SELECT', async () => {
    render(<QueryCellView cell={selectCell} paramValues={{}} priorResults={{}} connections={connections} onResult={noop} />);
    fireEvent.click(screen.getByRole('button', { name: 'Run' }));
    await waitFor(() => expect(screen.getByText('✓ Done')).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: '✓ Commit Changes' })).not.toBeInTheDocument();
  });

  it('interpolates parameters into SQL display', () => {
    render(<QueryCellView cell={selectCell} paramValues={{ userId: '42' }} priorResults={{}} connections={connections} onResult={noop} />);
    expect(screen.getByText(/WHERE id = 42/)).toBeInTheDocument();
  });

  it('warns when connection is not configured', () => {
    render(<QueryCellView cell={selectCell} paramValues={{}} priorResults={{}} connections={[]} onResult={noop} />);
    expect(screen.getByText(/connection "PROD_SQL" not configured/)).toBeInTheDocument();
  });

  it('interpolates steps.* references into SQL display', () => {
    const priorResults = { 'Get Users': { rows: [{ id: 99 }] } };
    render(<QueryCellView cell={stepsCell} paramValues={{}} priorResults={priorResults} connections={connections} onResult={noop} />);
    expect(screen.getByText(/WHERE id = 99/)).toBeInTheDocument();
  });

  it('leaves {{steps.*}} token intact when path does not resolve', () => {
    // rows.0.id exists but rows.0.missing does not — should keep original token
    const missingPathCell: QueryCell = {
      id: '4', type: 'query', label: 'Test', dbType: 'mssql',
      connectionName: 'PROD_SQL', sql: "SELECT {{steps.Get Users.rows.0.missing}}",
    };
    const priorResults = { 'Get Users': { rows: [{ id: 99 }] } };
    render(<QueryCellView cell={missingPathCell} paramValues={{}} priorResults={priorResults} connections={connections} onResult={noop} />);
    expect(screen.getByText(/\{\{steps\.Get Users\.rows\.0\.missing\}\}/)).toBeInTheDocument();
  });

  it('shows prior step hints when priorResults are available', () => {
    const priorResults = { 'Get Users': { rows: [] } };
    render(<QueryCellView cell={updateCell} paramValues={{}} priorResults={priorResults} connections={connections} onResult={noop} />);
    expect(screen.getByText(/Prior steps:/)).toBeInTheDocument();
    expect(screen.getByText(/steps\.Get Users/)).toBeInTheDocument();
  });

  it('calls onResult after a committed run', async () => {
    const onResult = vi.fn();
    render(<QueryCellView cell={selectCell} paramValues={{}} priorResults={{}} connections={connections} onResult={onResult} />);
    fireEvent.click(screen.getByRole('button', { name: 'Run' }));
    await waitFor(() => expect(onResult).toHaveBeenCalledWith(expect.objectContaining({ rows: expect.anything() })));
  });
});
