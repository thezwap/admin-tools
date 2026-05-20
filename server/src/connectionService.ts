import type { Connection } from './types.js';

export function getConnections(env: NodeJS.ProcessEnv = process.env): Connection[] {
  return Object.entries(env)
    .filter(([k]) => k.startsWith('CONN_'))
    .map(([k, v = '']) => {
      const name = k.slice(5); // strip CONN_
      const type = v.startsWith('mongodb') ? 'mongodb' : 'mssql';
      return { name, type };
    });
}

export function getConnectionString(name: string, env: NodeJS.ProcessEnv = process.env): string {
  const val = env[`CONN_${name}`];
  console.log(`Getting connection string for ${name}: ${val ? 'FOUND' : 'NOT FOUND'}`);
  if (!val) throw Object.assign(new Error(`Connection not found: ${name}`), { status: 404 });
  return val;
}
