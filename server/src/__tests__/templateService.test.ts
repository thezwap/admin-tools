import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TemplateService } from '../templateService.js';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';

let dir: string;
let svc: TemplateService;

beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'templates-'));
  svc = new TemplateService(dir);
});

afterEach(async () => {
  await fs.rm(dir, { recursive: true, force: true });
});

const base = { name: 'Test', description: 'desc', tags: ['a'], parameters: [], cells: [] };

describe('TemplateService', () => {
  it('creates and retrieves a template', async () => {
    const t = await svc.create(base);
    expect(t.id).toBeTruthy();
    const got = await svc.get(t.id);
    expect(got.name).toBe('Test');
  });

  it('lists templates without cells', async () => {
    await svc.create(base);
    const list = await svc.list();
    expect(list).toHaveLength(1);
    expect((list[0] as { cells?: unknown }).cells).toBeUndefined();
  });

  it('updates a template', async () => {
    const t = await svc.create(base);
    const updated = await svc.update(t.id, { name: 'Updated' });
    expect(updated.name).toBe('Updated');
  });

  it('removes a template', async () => {
    const t = await svc.create(base);
    await svc.remove(t.id);
    await expect(svc.get(t.id)).rejects.toMatchObject({ status: 404 });
  });

  it('throws 404 for missing template', async () => {
    await expect(svc.get('nonexistent')).rejects.toMatchObject({ status: 404 });
  });
});
