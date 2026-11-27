import {
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
} from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Calendar,
  Check,
  CheckSquare,
  Loader2,
  Pencil,
  Trash2,
} from 'lucide-react';
import { ASSIGNEE_BY_ID } from '../../data/initialSeedData';
import { useKanbanActions } from '../../context/KanbanContext';
import type { ColumnId, Task, TaskPriority } from '../../types/kanban';

interface TaskCardProps {
  task: Task;
  isSelected: boolean;
  isPending: boolean;
}

const PRIORITY_BADGE: Record<
  TaskPriority,
  { label: string; classes: string; dot: string }
> = {
  urgent: {
    label: 'Urgent',
    classes: 'border-rose-500/35 bg-rose-500/12 text-rose-300',
    dot: 'bg-rose-400',
  },
  high: {
    label: 'High',
    classes: 'border-amber-500/35 bg-amber-500/12 text-amber-300',
    dot: 'bg-amber-400',
  },
  medium: {
    label: 'Medium',
    classes: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
    dot: 'bg-sky-400',
  },
  low: {
    label: 'Low',
    classes: 'border-zinc-700/80 bg-zinc-800/80 text-zinc-400',
    dot: 'bg-zinc-400',
  },
};

const COLUMN_MOVE_TARGETS: ReadonlyArray<{ id: ColumnId; label: string }> = [
  { id: 'todo', label: 'Todo' },
  { id: 'in-progress', label: 'In Progress' },
  { id: 'review', label: 'Review' },
  { id: 'done', label: 'Done' },
];

export function isTaskOverdue(task: Task): boolean {
  if (!task.dueDate || task.status === 'done') return false;
  const now = new Date();
  const todayLocalISO = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return task.dueDate < todayLocalISO;
}

function formatDueDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  const year = parts[0] ?? 2026;
  const month = (parts[1] ?? 1) - 1;
  const day = parts[2] ?? 1;
  return new Date(year, month, day).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Architectural Note (State Colocation):
 * Inline title edit state (`isEditingTitle`, `draftTitle`) and dropdown toggle
 * (`isMoveMenuOpen`) live strictly inside this leaf component. Keystrokes during
 * inline editing never bubble up or re-render the Kanban board or sibling cards.
 */
export function TaskCard({ task, isSelected, isPending }: TaskCardProps) {
  const { selectTask, updateTask, moveTask, deleteTask } = useKanbanActions();

  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(task.title);
  const [isMoveMenuOpen, setIsMoveMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isMoveMenuOpen) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setIsMoveMenuOpen(false);
      }
    };

    const handleKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMoveMenuOpen(false);
      }
    };

    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKey);
    };
  }, [isMoveMenuOpen]);

  // Derived values computed purely during render
  const priorityStyle = PRIORITY_BADGE[task.priority];
  const assignee = task.assigneeId ? ASSIGNEE_BY_ID[task.assigneeId] : undefined;
  const overdue = isTaskOverdue(task);
  const completedSubtasks = task.subtasks.filter((s) => s.completed).length;

  const beginInlineEdit = () => {
    setDraftTitle(task.title);
    setIsEditingTitle(true);
    setIsMoveMenuOpen(false);
  };

  const commitInlineEdit = async () => {
    const trimmed = draftTitle.trim();
    setIsEditingTitle(false);
    if (!trimmed || trimmed === task.title) {
      setDraftTitle(task.title);
      return;
    }
    await updateTask(task.id, { title: trimmed });
  };

  const handleEditKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void commitInlineEdit();
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      setDraftTitle(task.title);
      setIsEditingTitle(false);
    }
  };

  const handleDragStart = (e: DragEvent<HTMLElement>) => {
    if (isEditingTitle) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData(
      'application/json',
      JSON.stringify({ taskId: task.id, sourceColumnId: task.status }),
    );
    e.dataTransfer.setData('text/plain', task.id);
  };

  return (
    <article
      draggable={!isEditingTitle}
      onDragStart={handleDragStart}
      data-task-id={task.id}
      className={`group relative rounded-xl border p-3 transition-all duration-150 ${
        isSelected
          ? 'border-indigo-500/70 bg-zinc-900 shadow-md shadow-indigo-950/30 ring-1 ring-indigo-500/30'
          : 'border-zinc-800/90 bg-zinc-900/75 hover:border-zinc-700 hover:bg-zinc-900'
      } ${!isEditingTitle ? 'cursor-grab active:cursor-grabbing' : ''}`}
    >
      {/* Top Meta Row: Key, Sync State, Quick Actions */}
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] font-medium text-zinc-500">
            {task.key}
          </span>
          {isPending && (
            <span
              title="Syncing changes..."
              className="inline-flex items-center gap-1 text-[10px] text-indigo-400"
            >
              <Loader2 className="h-3 w-3 animate-spin" />
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              beginInlineEdit();
            }}
            aria-label={`Inline edit ${task.key} title`}
            title="Rename inline"
            className="rounded p-1 text-zinc-500 opacity-0 transition-all group-hover:opacity-100 focus:opacity-100 hover:bg-zinc-800 hover:text-zinc-200"
          >
            <Pencil className="h-3 w-3" />
          </button>

          <div ref={menuContainerRef} className="relative">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsMoveMenuOpen((open) => !open);
              }}
              aria-expanded={isMoveMenuOpen}
              aria-label={`Move ${task.key} to another column`}
              title="Move status / actions"
              className={`rounded p-1 transition-all hover:bg-zinc-800 hover:text-zinc-200 ${
                isMoveMenuOpen
                  ? 'bg-zinc-800 text-zinc-100 opacity-100'
                  : 'text-zinc-500 opacity-0 group-hover:opacity-100 focus:opacity-100'
              }`}
            >
              <ArrowRightLeft className="h-3 w-3" />
            </button>

            {isMoveMenuOpen && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 z-20 mt-1 w-40 rounded-lg border border-zinc-700/90 bg-zinc-900 p-1 shadow-xl"
              >
                <p className="px-2 py-1 text-[10px] font-semibold tracking-wider text-zinc-500 uppercase">
                  Move to
                </p>
                {COLUMN_MOVE_TARGETS.map((col) => {
                  const isCurrent = col.id === task.status;
                  return (
                    <button
                      key={col.id}
                      type="button"
                      disabled={isCurrent}
                      onClick={() => {
                        setIsMoveMenuOpen(false);
                        if (!isCurrent) {
                          void moveTask({
                            taskId: task.id,
                            sourceColumnId: task.status,
                            destinationColumnId: col.id,
                          });
                        }
                      }}
                      className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs transition-colors ${
                        isCurrent
                          ? 'bg-zinc-800/70 font-medium text-indigo-300'
                          : 'text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100'
                      }`}
                    >
                      <span>{col.label}</span>
                      {isCurrent && <Check className="h-3 w-3" />}
                    </button>
                  );
                })}
                <div className="my-1 border-t border-zinc-800" />
                <button
                  type="button"
                  onClick={() => {
                    setIsMoveMenuOpen(false);
                    void deleteTask(task.id);
                  }}
                  className="flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-xs text-rose-400 transition-colors hover:bg-rose-500/15"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Delete task</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Title (Inline Edit vs Click-to-Open Drawer) */}
      {isEditingTitle ? (
        <input
          autoFocus
          type="text"
          value={draftTitle}
          onChange={(e) => setDraftTitle(e.target.value)}
          onBlur={() => void commitInlineEdit()}
          onKeyDown={handleEditKeyDown}
          onClick={(e) => e.stopPropagation()}
          aria-label="Edit task title"
          className="mb-2.5 w-full rounded-md border border-indigo-500/60 bg-zinc-950 px-2 py-1 text-xs font-medium text-zinc-100 focus:outline-none"
        />
      ) : (
        <button
          type="button"
          onClick={() => {
            setIsMoveMenuOpen(false);
            selectTask(task.id);
          }}
          onDoubleClick={(e) => {
            e.stopPropagation();
            beginInlineEdit();
          }}
          className="mb-2.5 block w-full text-left text-[13px] leading-snug font-medium text-zinc-100 transition-colors hover:text-indigo-300 focus:outline-none"
        >
          {task.title}
        </button>
      )}

      {/* Tags */}
      {task.tags.length > 0 && (
        <div className="mb-2.5 flex flex-wrap gap-1">
          {task.tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="rounded-md border border-zinc-800 bg-zinc-950/80 px-1.5 py-0.5 text-[10px] font-medium text-zinc-400"
            >
              {tag}
            </span>
          ))}
        </div>
      )}

      {/* Bottom Metadata Row */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${priorityStyle.classes}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${priorityStyle.dot}`} />
            {priorityStyle.label}
          </span>

          {task.dueDate && (
            <span
              className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium tabular-nums ${
                overdue
                  ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                  : 'border-zinc-800 bg-zinc-950/60 text-zinc-400'
              }`}
              title={overdue ? 'Task is overdue' : `Due ${task.dueDate}`}
            >
              {overdue ? (
                <AlertTriangle className="h-2.5 w-2.5 text-rose-400" />
              ) : (
                <Calendar className="h-2.5 w-2.5 text-zinc-500" />
              )}
              <span>{overdue ? `Overdue · ${formatDueDate(task.dueDate)}` : formatDueDate(task.dueDate)}</span>
            </span>
          )}

          {task.subtasks.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950/60 px-1.5 py-0.5 text-[10px] text-zinc-400 tabular-nums">
              <CheckSquare className="h-2.5 w-2.5 text-zinc-500" />
              {completedSubtasks}/{task.subtasks.length}
            </span>
          )}
        </div>

        {assignee && (
          <span
            title={`${assignee.name} (${assignee.role})`}
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold ${assignee.avatarColor}`}
          >
            {assignee.initials}
          </span>
        )}
      </div>
    </article>
  );
}
