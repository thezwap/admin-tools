import { describe, it, expect } from 'vitest';
import { getConnections, getConnectionString } from '../connectionService.js';

describe('getConnections', () => {
  it('parses CONN_ entries and detects type', () => {
    const env = {
      CONN_PROD_SQL: 'mssql://server/db',
      CONN_LOCAL_MONGO: 'mongodb://localhost/mydb',
      OTHER: 'ignored',
    };
    const conns = getConnections(env);
    expect(conns).toHaveLength(2);
    expect(conns).toContainEqual({ name: 'PROD_SQL', type: 'mssql' });
    expect(conns).toContainEqual({ name: 'LOCAL_MONGO', type: 'mongodb' });
  });

  it('returns empty array when no CONN_ entries', () => {
    expect(getConnections({})).toEqual([]);
  });
});

describe('getConnectionString', () => {
  it('returns the connection string', () => {
    const env = { CONN_MY_DB: 'mssql://host/db' };
    expect(getConnectionString('MY_DB', env)).toBe('mssql://host/db');
  });

  it('throws 404 for unknown connection', () => {
    expect(() => getConnectionString('MISSING', {})).toThrow();
  });
});
