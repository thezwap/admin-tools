import fs from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';
import type { Template } from './types.js';

export class TemplateService {
  constructor(private dir: string) {}

  private file(id: string) {
    return path.join(this.dir, `${id}.json`);
  }

  async ensureDir() {
    await fs.mkdir(this.dir, { recursive: true });
  }

  async list(): Promise<Omit<Template, 'cells'>[]> {
    await this.ensureDir();
    const files = (await fs.readdir(this.dir)).filter(f => f.endsWith('.json'));
    const templates = await Promise.all(
      files.map(async f => {
        const t: Template = JSON.parse(await fs.readFile(path.join(this.dir, f), 'utf8'));
        const { cells: _cells, ...meta } = t;
        return meta;
      })
    );
    return templates.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async get(id: string): Promise<Template> {
    const raw = await fs.readFile(this.file(id), 'utf8').catch(() => null);
    if (!raw) throw Object.assign(new Error('Not found'), { status: 404 });
    return JSON.parse(raw);
  }

  async create(data: Omit<Template, 'id' | 'createdAt' | 'updatedAt'>): Promise<Template> {
    await this.ensureDir();
    const now = new Date().toISOString();
    const template: Template = { id: randomUUID(), createdAt: now, updatedAt: now, ...data };
    await fs.writeFile(this.file(template.id), JSON.stringify(template, null, 2));
    return template;
  }

  async update(id: string, data: Partial<Omit<Template, 'id' | 'createdAt'>>): Promise<Template> {
    const existing = await this.get(id);
    const updated: Template = { ...existing, ...data, id, updatedAt: new Date().toISOString() };
    await fs.writeFile(this.file(id), JSON.stringify(updated, null, 2));
    return updated;
  }

  async remove(id: string): Promise<void> {
    await fs.unlink(this.file(id)).catch(() => {
      throw Object.assign(new Error('Not found'), { status: 404 });
    });
  }
}
