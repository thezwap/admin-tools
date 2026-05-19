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
const connections: Connection[] = [{ name: 'PROD_SQL', type: 'mssql' }];

beforeEach(() => {
  vi.spyOn(apiModule.api, 'execute').mockResolvedValue({ rows: [[{ id: 1 }]], rowsAffected: [0], dryRun: false });
});

describe('QueryCellView', () => {
  it('shows Run button for SELECT', () => {
    render(<QueryCellView cell={selectCell} paramValues={{}} connections={connections} />);
    expect(screen.getByRole('button', { name: 'Run' })).toBeInTheDocument();
  });

  it('shows Dry Run button for UPDATE', () => {
    render(<QueryCellView cell={updateCell} paramValues={{}} connections={connections} />);
    expect(screen.getByRole('button', { name: 'Dry Run' })).toBeInTheDocument();
  });

  it('shows Commit button after dry-run result for mutating query', async () => {
    vi.spyOn(apiModule.api, 'execute').mockResolvedValue({ rows: [], rowsAffected: [3], dryRun: true });
    render(<QueryCellView cell={updateCell} paramValues={{}} connections={connections} />);
    fireEvent.click(screen.getByRole('button', { name: 'Dry Run' }));
    await waitFor(() => expect(screen.getByRole('button', { name: '✓ Commit Changes' })).toBeInTheDocument());
  });

  it('does NOT show Commit button for SELECT', async () => {
    render(<QueryCellView cell={selectCell} paramValues={{}} connections={connections} />);
    fireEvent.click(screen.getByRole('button', { name: 'Run' }));
    await waitFor(() => expect(screen.getByText('✓ Done')).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: '✓ Commit Changes' })).not.toBeInTheDocument();
  });

  it('interpolates parameters into SQL display', () => {
    render(<QueryCellView cell={selectCell} paramValues={{ userId: '42' }} connections={connections} />);
    expect(screen.getByText(/WHERE id = 42/)).toBeInTheDocument();
  });

  it('warns when connection is not configured', () => {
    render(<QueryCellView cell={selectCell} paramValues={{}} connections={[]} />);
    expect(screen.getByText(/connection "PROD_SQL" not configured/)).toBeInTheDocument();
  });
});
