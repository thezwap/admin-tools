import { MongoClient } from 'mongodb';

const clients = new Map<string, MongoClient>();

async function getClient(connStr: string): Promise<MongoClient> {
  if (!clients.has(connStr)) {
    const client = new MongoClient(connStr);
    await client.connect();
    clients.set(connStr, client);
  }
  return clients.get(connStr)!;
}

export type MongoOperation = 'find' | 'updateMany' | 'deleteMany';

export interface MongoResult {
  matchedDocs?: unknown[];
  modifiedCount?: number;
  deletedCount?: number;
  dryRun: boolean;
}

export async function runMongo(
  connStr: string,
  dbName: string,
  collection: string,
  operation: MongoOperation,
  filter: Record<string, unknown>,
  update: Record<string, unknown> | undefined,
  dryRun: boolean
): Promise<MongoResult> {
  const client = await getClient(connStr);
  const coll = client.db(dbName).collection(collection);

  if (operation === 'find' || dryRun) {
    const docs = await coll.find(filter).limit(100).toArray();
    return { matchedDocs: docs, dryRun: operation !== 'find' };
  }

  if (operation === 'updateMany') {
    if (!update) throw new Error('update is required for updateMany');
    const result = await coll.updateMany(filter, update);
    return { modifiedCount: result.modifiedCount, dryRun: false };
  }

  if (operation === 'deleteMany') {
    const result = await coll.deleteMany(filter);
    return { deletedCount: result.deletedCount, dryRun: false };
  }

  throw new Error(`Unknown operation: ${operation}`);
}
