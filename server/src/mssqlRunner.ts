import sql from 'mssql';

const pools = new Map<string, sql.ConnectionPool>();

async function getPool(connStr: string): Promise<sql.ConnectionPool> {
  if (!pools.has(connStr)) {
    const pool = new sql.ConnectionPool(connStr);
    await pool.connect();
    pools.set(connStr, pool);
  }
  return pools.get(connStr)!;
}

const MUTATING = /^\s*(insert|update|delete|merge|truncate)\b/i;

export interface MssqlResult {
  rows: sql.IRecordSet<unknown>;
  rowsAffected: number[];
  dryRun: boolean;
}

export async function runMssql(
  connStr: string,
  query: string,
  params: Record<string, unknown> = {},
  dryRun: boolean
): Promise<MssqlResult> {
  const pool = await getPool(connStr);
  const isMutating = MUTATING.test(query);

  if (dryRun && isMutating) {
    const tx = pool.transaction();
    await tx.begin();
    try {
      const req = tx.request();
      for (const [k, v] of Object.entries(params)) req.input(k, v);
      const result = await req.query(query);
      await tx.rollback();
      return { rows: result.recordsets[0] ?? [], rowsAffected: result.rowsAffected, dryRun: true };
    } catch (e) {
      await tx.rollback().catch(() => {});
      throw e;
    }
  }

  const req = pool.request();
  for (const [k, v] of Object.entries(params)) req.input(k, v);
  const result = await req.query(query);
  return { rows: result.recordsets[0] ?? [], rowsAffected: result.rowsAffected, dryRun: false };
}
