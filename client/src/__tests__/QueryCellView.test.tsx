import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import QueryCellView from '../components/QueryCellView';
import * as apiModule from '../api';
import type { QueryCell, Connection } from '../types';

const selectCell: QueryCell = {
  id: '1', type: 'query', label: 'Get Users', stepId: 'Step1', dbType: 'mssql',
  connectionName: 'LOCAL_SQL', sql: 'SELECT * FROM users WHERE id = {{userId}}',
};
const updateCell: QueryCell = {
  id: '2', type: 'query', label: 'Fix Email', stepId: 'Step2', dbType: 'mssql',
  connectionName: 'LOCAL_SQL', sql: 'UPDATE users SET email = {{email}} WHERE id = {{userId}}',
};
const stepsCell: QueryCell = {
  id: '3', type: 'query', label: 'Update From Step', stepId: 'Step3', dbType: 'mssql',
  connectionName: 'LOCAL_SQL', sql: "UPDATE users SET flag=1 WHERE id = {{steps.Step1.rows.0.id}}",
};
const connections: Connection[] = [{ name: 'LOCAL_SQL', type: 'mssql' }];
const noop = () => {};

beforeEach(() => {
  vi.spyOn(apiModule.api, 'execute').mockResolvedValue({ rows: [{ id: 1 }], rowsAffected: [0], dryRun: false });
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
    expect(screen.getByText(/connection "LOCAL_SQL" not configured/)).toBeInTheDocument();
  });

  it('interpolates steps.* references into SQL display', () => {
    const priorResults = { 'Step1': { rows: [{ id: 99 }] } };
    render(<QueryCellView cell={stepsCell} paramValues={{}} priorResults={priorResults} connections={connections} onResult={noop} />);
    expect(screen.getByText(/WHERE id = 99/)).toBeInTheDocument();
  });

  it('leaves {{steps.*}} token intact when path does not resolve', () => {
    const missingPathCell: QueryCell = {
      id: '4', type: 'query', label: 'Test', stepId: 'Step4', dbType: 'mssql',
      connectionName: 'LOCAL_SQL', sql: "SELECT {{steps.Step1.rows.0.missing}}",
    };
    const priorResults = { 'Step1': { rows: [{ id: 99 }] } };
    render(<QueryCellView cell={missingPathCell} paramValues={{}} priorResults={priorResults} connections={connections} onResult={noop} />);
    // Token appears in both the chip and the SQL preview — both should show the unresolved token
    expect(screen.getAllByText(/\{\{steps\.Step1\.rows\.0\.missing\}\}/).length).toBeGreaterThan(0);
  });

  it('shows step chips when priorResults are available', () => {
    const cellWithRef: QueryCell = {
      ...updateCell,
      sql: 'UPDATE users SET x=1 WHERE id = {{steps.Step1.rows.0.id}}',
    };
    const priorResults = { 'Step1': { rows: [] } };
    render(<QueryCellView cell={cellWithRef} paramValues={{}} priorResults={priorResults} connections={connections} onResult={noop} />);
    expect(screen.getAllByText(/steps\.Step1\.rows\.0\.id/).length).toBeGreaterThan(0);
  });

  it('calls onResult after a committed run', async () => {
    const onResult = vi.fn();
    render(<QueryCellView cell={selectCell} paramValues={{}} priorResults={{}} connections={connections} onResult={onResult} />);
    fireEvent.click(screen.getByRole('button', { name: 'Run' }));
    await waitFor(() => expect(onResult).toHaveBeenCalledWith(expect.objectContaining({ rows: expect.anything() })));
  });
});
