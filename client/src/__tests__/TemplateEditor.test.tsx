import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import TemplateEditor from '../pages/TemplateEditor';
import * as apiModule from '../api';

beforeEach(() => {
  vi.spyOn(apiModule.api, 'getConnections').mockResolvedValue([{ name: 'PROD_SQL', type: 'mssql' }]);
  vi.spyOn(apiModule.api, 'createTemplate').mockResolvedValue({
    id: 'new-id', name: 'Test', description: '', tags: [], parameters: [], cells: [],
    createdAt: '', updatedAt: '',
  });
});

function renderEditor(id = 'new') {
  return render(
    <MemoryRouter initialEntries={[`/editor/${id}`]}>
      <Routes>
        <Route path="/editor/:id" element={<TemplateEditor />} />
        <Route path="/notebook/:id" element={<div>Notebook</div>} />
        <Route path="/" element={<div>Home</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('TemplateEditor', () => {
  it('renders new template form', async () => {
    renderEditor();
    expect(await screen.findByText('New Template')).toBeInTheDocument();
  });

  it('adds a parameter', async () => {
    renderEditor();
    await screen.findByText('New Template');
    fireEvent.click(screen.getByRole('button', { name: '+ Add' }));
    expect(screen.getAllByPlaceholderText('name')).toHaveLength(1);
  });

  it('adds a query cell', async () => {
    renderEditor();
    await screen.findByText('New Template');
    fireEvent.click(screen.getByRole('button', { name: '+ Query Cell' }));
    expect(screen.getByText('query')).toBeInTheDocument();
  });

  it('adds a form cell', async () => {
    renderEditor();
    await screen.findByText('New Template');
    fireEvent.click(screen.getByRole('button', { name: '+ Form Cell' }));
    expect(screen.getByText('form')).toBeInTheDocument();
  });

  it('calls createTemplate on save for new template', async () => {
    renderEditor();
    await screen.findByText('New Template');
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: 'My Template' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(apiModule.api.createTemplate).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'My Template' })
    ));
  });
});
