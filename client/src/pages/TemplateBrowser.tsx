import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import type { Template } from '../types';

type TemplateMeta = Omit<Template, 'cells'>;

export default function TemplateBrowser() {
  const [templates, setTemplates] = useState<TemplateMeta[]>([]);
  const [search, setSearch] = useState('');
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    api.listTemplates().then(setTemplates).catch(console.error);
  }, []);

  const allTags = [...new Set(templates.flatMap(t => t.tags))].sort();

  const filtered = templates.filter(t => {
    const matchSearch = !search ||
      t.name.toLowerCase().includes(search.toLowerCase()) ||
      t.description.toLowerCase().includes(search.toLowerCase());
    const matchTag = !activeTag || t.tags.includes(activeTag);
    return matchSearch && matchTag;
  });

  return (
    <div className="browser">
      <div className="browser-header">
        <h1>DB Admin Notebooks</h1>
        <button onClick={() => navigate('/editor/new')}>+ New Template</button>
      </div>

      <input
        className="search"
        placeholder="Search templates…"
        value={search}
        onChange={e => setSearch(e.target.value)}
      />

      <div className="tags">
        <button
          className={activeTag === null ? 'tag active' : 'tag'}
          onClick={() => setActiveTag(null)}
        >All</button>
        {allTags.map(tag => (
          <button
            key={tag}
            className={activeTag === tag ? 'tag active' : 'tag'}
            onClick={() => setActiveTag(activeTag === tag ? null : tag)}
          >{tag}</button>
        ))}
      </div>

      <div className="template-list">
        {filtered.length === 0 && <p className="empty">No templates found.</p>}
        {filtered.map(t => (
          <div key={t.id} className="template-card" onClick={() => navigate(`/notebook/${t.id}`)}>
            <div className="card-title">{t.name}</div>
            <div className="card-desc">{t.description}</div>
            <div className="card-tags">
              {t.tags.map(tag => <span key={tag} className="tag">{tag}</span>)}
            </div>
            <button className="edit-btn" onClick={e => { e.stopPropagation(); navigate(`/editor/${t.id}`); }}>
              Edit
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
