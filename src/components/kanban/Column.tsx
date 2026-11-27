import { useState, type DragEvent, type FormEvent, type KeyboardEvent } from 'react';
import { Plus, X } from 'lucide-react';
import { useKanbanActions } from '../../context/KanbanContext';
import type { ColumnId, Task, TaskPriority } from '../../types/kanban';
import { TaskCard } from './TaskCard';

interface ColumnProps {
  columnId: ColumnId;
  title: string;
  tasks: Task[];
  totalCount: number;
  selectedTaskId: string | null;
  pendingTaskIds: Record<string, boolean>;
}

const COLUMN_ACCENT: Record<ColumnId, string> = {
  todo: 'bg-zinc-400',
  'in-progress': 'bg-indigo-400',
  review: 'bg-amber-400',
  done: 'bg-emerald-400',
};

interface DragPayload {
  taskId: string;
  sourceColumnId: ColumnId;
}

function parseDragPayload(e: DragEvent<HTMLElement>): DragPayload | null {
  try {
    const raw = e.dataTransfer.getData('application/json');
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DragPayload>;
    if (
      typeof parsed.taskId === 'string' &&
      typeof parsed.sourceColumnId === 'string'
    ) {
      return {
        taskId: parsed.taskId,
        sourceColumnId: parsed.sourceColumnId as ColumnId,
      };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Architectural Note (State Colocation):
 * Quick-add form state (`isAdding`, `quickTitle`, `quickPriority`) and drag-over
 * highlight state (`isDragOver`) are colocated inside Column so typing in one
 * column's Quick Add input never re-renders the board or sibling columns.
 */
export function Column({
  columnId,
  title,
  tasks,
  totalCount,
  selectedTaskId,
  pendingTaskIds,
}: ColumnProps) {
  const { createTask, moveTask } = useKanbanActions();

  const [isAdding, setIsAdding] = useState(false);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickPriority, setQuickPriority] = useState<TaskPriority>('medium');
  const [isDragOver, setIsDragOver] = useState(false);

  const handleQuickAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed) return;
    void createTask({
      title: trimmed,
      columnId,
      priority: quickPriority,
    });
    setQuickTitle('');
    setIsAdding(false);
  };

  const handleQuickAddKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      setQuickTitle('');
      setIsAdding(false);
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (!isDragOver) {
      setIsDragOver(true);
    }
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setIsDragOver(false);
    }
  };

  const handleDropOnColumn = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const payload = parseDragPayload(e);
    if (!payload) return;

    // Determine drop index relative to visible cards for intuitive reordering
    const cardElements = Array.from(
      e.currentTarget.querySelectorAll<HTMLElement>('[data-task-id]'),
    );
    let destinationIndex = tasks.length;
    for (let i = 0; i < cardElements.length; i += 1) {
      const el = cardElements[i];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (e.clientY < rect.top + rect.height / 2) {
        destinationIndex = i;
        break;
      }
    }

    void moveTask({
      taskId: payload.taskId,
      sourceColumnId: payload.sourceColumnId,
      destinationColumnId: columnId,
      destinationIndex,
    });
  };

  return (
    <section
      aria-label={`${title} column`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDropOnColumn}
      className={`flex max-h-[calc(100vh-11.5rem)] min-h-[380px] flex-col rounded-2xl border transition-colors ${
        isDragOver
          ? 'border-indigo-500/60 bg-indigo-950/15 ring-1 ring-indigo-500/30'
          : 'border-zinc-800/80 bg-zinc-900/35'
      }`}
    >
      {/* Column Header */}
      <div className="flex items-center justify-between border-b border-zinc-800/70 px-3.5 py-3">
        <div className="flex items-center gap-2">
          <span className={`h-2 w-2 rounded-full ${COLUMN_ACCENT[columnId]}`} />
          <h2 className="text-xs font-semibold tracking-tight text-zinc-200">
            {title}
          </h2>
          <span className="rounded-full border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-zinc-400 tabular-nums">
            {tasks.length === totalCount
              ? totalCount
              : `${tasks.length}/${totalCount}`}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setIsAdding(true)}
          aria-label={`Add task to ${title}`}
          title={`Quick add to ${title}`}
          className="rounded-md p-1 text-zinc-500 transition-colors hover:bg-zinc-800 hover:text-zinc-200"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Cards Container */}
      <div className="flex-1 space-y-2.5 overflow-y-auto p-2.5">
        {tasks.length === 0 ? (
          <div className="flex h-24 items-center justify-center rounded-xl border border-dashed border-zinc-800/80 text-xs text-zinc-600">
            {totalCount === 0 ? 'Drop tasks here' : 'No matching tasks'}
          </div>
        ) : (
          tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              isSelected={selectedTaskId === task.id}
              isPending={Boolean(pendingTaskIds[task.id])}
            />
          ))
        )}
      </div>

      {/* Inline Quick-Add Footer */}
      <div className="border-t border-zinc-800/60 p-2.5">
        {isAdding ? (
          <form onSubmit={handleQuickAddSubmit} className="space-y-2">
            <input
              autoFocus
              type="text"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              onKeyDown={handleQuickAddKeyDown}
              placeholder={`New ${title.toLowerCase()} task...`}
              aria-label={`New task title for ${title}`}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 placeholder-zinc-500 focus:border-indigo-500/70 focus:outline-none"
            />
            <div className="flex items-center justify-between gap-2">
              <select
                value={quickPriority}
                onChange={(e) =>
                  setQuickPriority(e.target.value as TaskPriority)
                }
                aria-label="New task priority"
                className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-300 focus:outline-none"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setQuickTitle('');
                    setIsAdding(false);
                  }}
                  aria-label="Cancel quick add"
                  className="rounded-md p-1 text-zinc-500 transition-colors hover:bg-zinc-800 hover:text-zinc-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
                <button
                  type="submit"
                  disabled={!quickTitle.trim()}
                  className="rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-medium text-white transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Add
                </button>
              </div>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setIsAdding(true)}
            className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-zinc-400 transition-colors hover:bg-zinc-800/70 hover:text-zinc-200"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Quick Add</span>
          </button>
        )}
      </div>
    </section>
  );
}
