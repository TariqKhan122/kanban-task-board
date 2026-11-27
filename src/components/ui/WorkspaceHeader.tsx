import { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  KanbanSquare,
  RotateCcw,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useKanbanActions } from '../../context/KanbanContext';
import { useNotesActions } from '../../context/NotesContext';
import { mockApi } from '../../services/mockApi';
import { useToastActions } from './Toast';

export type WorkspaceModule = 'project' | 'homework';

interface WorkspaceHeaderProps {
  activeModule: WorkspaceModule;
  onSwitchModule: (module: WorkspaceModule) => void;
}

/**
 * Architectural Note (Split Context Consumption):
 * WorkspaceHeader consumes ONLY `Actions` contexts (`useKanbanActions`, `useNotesActions`,
 * `useToastActions`) and never subscribes to `KanbanState` or `NotesState`.
 * Typing in the note editor or dragging Kanban cards never re-renders this header.
 */
export function WorkspaceHeader({
  activeModule,
  onSwitchModule,
}: WorkspaceHeaderProps) {
  // Colocated UI state for network failure simulator & reset busy indicator
  const [simulateFailure, setSimulateFailure] = useState<boolean>(
    () => mockApi.getConfig().simulateFailure,
  );
  const [isResetting, setIsResetting] = useState(false);

  const kanbanActions = useKanbanActions();
  const notesActions = useNotesActions();
  const { pushToast } = useToastActions();

  const handleToggleFailure = () => {
    const next = !simulateFailure;
    mockApi.setSimulateFailure(next);
    setSimulateFailure(next);

    pushToast({
      variant: next ? 'info' : 'success',
      title: next ? 'Network Failure Simulator ON' : 'Network Failure Simulator OFF',
      description: next
        ? 'Mutations will update optimistically, then fail & roll back after simulated latency.'
        : 'Mutations will persist normally to localStorage.',
    });
  };

  const handleResetDemoData = async () => {
    if (isResetting) return;
    setIsResetting(true);
    try {
      const { kanban, notes } = await mockApi.resetDemoData();
      kanbanActions.replacePersistedData(kanban);
      notesActions.replacePersistedData(notes);
      pushToast({
        variant: 'success',
        title: 'Demo workspace restored',
        description: 'All tasks, folders, and notes were reset to initial seed data.',
      });
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6">
        {/* Left: Brand Identity */}
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-indigo-500/30 bg-indigo-500/15 text-indigo-400 shadow-inner">
            <span className="text-xs font-bold tracking-tight">LF</span>
          </div>
          <div className="hidden sm:block">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold tracking-tight text-zinc-100">
                LinearFlow
              </span>
              <span className="rounded-full border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 text-[10px] font-medium text-zinc-400">
                v1.0
              </span>
            </div>
            <p className="text-[11px] text-zinc-500">
              Project &amp; Homework Workspace
            </p>
          </div>
        </div>

        {/* Center: Top Workspace Switcher */}
        <nav
          aria-label="Workspace modules"
          className="flex items-center rounded-xl border border-zinc-800/90 bg-zinc-900/90 p-1 shadow-sm"
        >
          <button
            type="button"
            onClick={() => onSwitchModule('project')}
            aria-pressed={activeModule === 'project'}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
              activeModule === 'project'
                ? 'bg-zinc-800 text-zinc-100 shadow-sm ring-1 ring-zinc-700/80'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <KanbanSquare className="h-3.5 w-3.5 text-indigo-400" />
            <span>Project</span>
            <kbd className="hidden rounded border border-zinc-700/80 bg-zinc-950/70 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500 md:inline-block">
              1
            </kbd>
          </button>

          <button
            type="button"
            onClick={() => onSwitchModule('homework')}
            aria-pressed={activeModule === 'homework'}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
              activeModule === 'homework'
                ? 'bg-zinc-800 text-zinc-100 shadow-sm ring-1 ring-zinc-700/80'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 text-emerald-400" />
            <span>Homework</span>
            <kbd className="hidden rounded border border-zinc-700/80 bg-zinc-950/70 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500 md:inline-block">
              2
            </kbd>
          </button>
        </nav>

        {/* Right: Resilience & Persistence Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleFailure}
            aria-pressed={simulateFailure}
            title="Toggle simulated API failures to test optimistic rollback"
            className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-all ${
              simulateFailure
                ? 'border-rose-500/40 bg-rose-500/15 text-rose-300 shadow-sm shadow-rose-950/30 hover:bg-rose-500/20'
                : 'border-zinc-800 bg-zinc-900/70 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
            }`}
          >
            {simulateFailure ? (
              <>
                <WifiOff className="h-3.5 w-3.5 text-rose-400" />
                <span className="hidden md:inline">Simulate Network Failure</span>
                <span className="inline md:hidden">Fail Mode</span>
                <AlertTriangle className="h-3 w-3 text-rose-400" />
              </>
            ) : (
              <>
                <Wifi className="h-3.5 w-3.5 text-emerald-400" />
                <span className="hidden md:inline">Simulate Network Failure</span>
                <span className="inline md:hidden">Online</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleResetDemoData}
            disabled={isResetting}
            title="Restore initial tasks, folders, and notes"
            className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/70 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-50"
          >
            <RotateCcw
              className={`h-3.5 w-3.5 text-zinc-400 ${isResetting ? 'animate-spin' : ''}`}
            />
            <span className="hidden sm:inline">Reset Demo Data</span>
          </button>
        </div>
      </div>
    </header>
  );
}
