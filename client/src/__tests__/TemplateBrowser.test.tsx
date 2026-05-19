import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import TemplateBrowser from '../pages/TemplateBrowser';
import * as apiModule from '../api';

const TEMPLATES = [
  { id: '1', name: 'Fix User Email', description: 'Corrects email', tags: ['users'], parameters: [], createdAt: '', updatedAt: '' },
  { id: '2', name: 'Refund Order', description: 'Processes refund', tags: ['billing'], parameters: [], createdAt: '', updatedAt: '' },
  { id: '3', name: 'Reset Password', description: 'Resets user password', tags: ['users'], parameters: [], createdAt: '', updatedAt: '' },
];

beforeEach(() => {
  vi.spyOn(apiModule.api, 'listTemplates').mockResolvedValue(TEMPLATES);
});

function renderBrowser() {
  return render(<MemoryRouter><TemplateBrowser /></MemoryRouter>);
}

describe('TemplateBrowser', () => {
  it('renders all templates', async () => {
    renderBrowser();
    expect(await screen.findByText('Fix User Email')).toBeInTheDocument();
    expect(screen.getByText('Refund Order')).toBeInTheDocument();
    expect(screen.getByText('Reset Password')).toBeInTheDocument();
  });

  it('filters by search text', async () => {
    renderBrowser();
    await screen.findByText('Fix User Email');
    fireEvent.change(screen.getByPlaceholderText('Search templates…'), { target: { value: 'refund' } });
    expect(screen.queryByText('Fix User Email')).not.toBeInTheDocument();
    expect(screen.getByText('Refund Order')).toBeInTheDocument();
  });

  it('filters by tag', async () => {
    renderBrowser();
    await screen.findByText('Fix User Email');
    fireEvent.click(screen.getByRole('button', { name: 'billing' }));
    expect(screen.queryByText('Fix User Email')).not.toBeInTheDocument();
    expect(screen.getByText('Refund Order')).toBeInTheDocument();
  });

  it('shows all when active tag is deselected', async () => {
    renderBrowser();
    await screen.findByText('Fix User Email');
    fireEvent.click(screen.getByRole('button', { name: 'billing' }));
    fireEvent.click(screen.getByRole('button', { name: 'billing' }));
    expect(screen.getByText('Fix User Email')).toBeInTheDocument();
  });
});
