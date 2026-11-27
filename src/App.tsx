import { useEffect, useState } from 'react';
import { Board } from './components/kanban/Board';
import { NotesWorkspace } from './components/notes/NotesWorkspace';
import { ToastProvider } from './components/ui/Toast';
import {
  WorkspaceHeader,
  type WorkspaceModule,
} from './components/ui/WorkspaceHeader';
import { KanbanProvider } from './context/KanbanContext';
import { NotesProvider } from './context/NotesContext';
import { mockApi } from './services/mockApi';

/**
 * Architectural Note (Provider Composition & Top-Level Module State):
 * `activeModule` ('project' | 'homework') is owned at the root shell alongside
 * initial workspace hydration from `mockApi.loadWorkspace()`. Both KanbanProvider
 * and NotesProvider remain mounted across module switches so in-flight optimistic
 * mutations, filters, and scroll/selection state stay intact when toggling views.
 */
export function App() {
  const [initialWorkspace] = useState(() => mockApi.loadWorkspace());
  const [activeModule, setActiveModule] = useState<WorkspaceModule>('project');

  useEffect(() => {
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable;

      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === '1') {
        setActiveModule('project');
      } else if (e.key === '2') {
        setActiveModule('homework');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <ToastProvider>
      <KanbanProvider initialData={initialWorkspace.kanban}>
        <NotesProvider initialData={initialWorkspace.notes}>
          <div className="flex min-h-screen flex-col bg-zinc-950 text-zinc-100">
            <WorkspaceHeader
              activeModule={activeModule}
              onSwitchModule={setActiveModule}
            />
            {activeModule === 'project' ? <Board /> : <NotesWorkspace />}
          </div>
        </NotesProvider>
      </KanbanProvider>
    </ToastProvider>
  );
}

export default App;
