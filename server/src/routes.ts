import { Router } from 'express';
import { TemplateService } from './templateService.js';
import { getConnections, getConnectionString } from './connectionService.js';
import { runMssql } from './mssqlRunner.js';
import { runMongo } from './mongoRunner.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATES_DIR = path.resolve(__dirname, '../../templates');

const svc = new TemplateService(TEMPLATES_DIR);
export const router = Router();

// Health
router.get('/health', (_req, res) => res.json({ ok: true }));

// Connections
router.get('/connections', (_req, res) => res.json(getConnections()));

// Templates
router.get('/templates', async (_req, res, next) => {
  try { res.json(await svc.list()); } catch (e) { next(e); }
});

router.get('/templates/:id', async (req, res, next) => {
  try { res.json(await svc.get(req.params.id)); } catch (e) { next(e); }
});

router.post('/templates', async (req, res, next) => {
  try { res.status(201).json(await svc.create(req.body)); } catch (e) { next(e); }
});

router.put('/templates/:id', async (req, res, next) => {
  try { res.json(await svc.update(req.params.id, req.body)); } catch (e) { next(e); }
});

router.delete('/templates/:id', async (req, res, next) => {
  try { await svc.remove(req.params.id); res.status(204).end(); } catch (e) { next(e); }
});

// Execute
router.post('/execute', async (req, res, next) => {
  try {
    const { connectionName, dbType, dryRun = true } = req.body;
    const connStr = getConnectionString(connectionName);

    if (dbType === 'mssql') {
      const { sql, params = {} } = req.body;
      const result = await runMssql(connStr, sql, params, dryRun);
      return res.json(result);
    }

    if (dbType === 'mongodb') {
      const { dbName, collection, operation, filter, update } = req.body;
      const result = await runMongo(
        connStr, dbName, collection, operation,
        JSON.parse(filter || '{}'),
        update ? JSON.parse(update) : undefined,
        dryRun
      );
      return res.json(result);
    }

    res.status(400).json({ error: 'dbType must be mssql or mongodb' });
  } catch (e) {
    next(e);
  }
});
