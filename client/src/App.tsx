import { BrowserRouter, Routes, Route } from 'react-router-dom';
import TemplateBrowser from './pages/TemplateBrowser';
import NotebookPage from './pages/NotebookPage';
import TemplateEditor from './pages/TemplateEditor';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<TemplateBrowser />} />
        <Route path="/notebook/:id" element={<NotebookPage />} />
        <Route path="/editor/:id" element={<TemplateEditor />} />
      </Routes>
    </BrowserRouter>
  );
}
