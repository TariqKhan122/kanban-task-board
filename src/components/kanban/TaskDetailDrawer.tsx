import { useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  Plus,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { TEAM_ASSIGNEES } from '../../data/initialSeedData';
import { useKanbanActions } from '../../context/KanbanContext';
import type { ColumnId, Subtask, Task, TaskPriority } from '../../types/kanban';
import { isTaskOverdue } from './TaskCard';

interface TaskDetailDrawerProps {
  task: Task;
  onClose: () => void;
}

/**
 * Architectural Note (Resetting State with `key`):
 * Board.tsx mounts `<TaskDetailDrawer key={selectedTask.id} task={selectedTask} />`.
 * Because React remounts this component whenever `task.id` changes, every draft
 * field, validation error, and unsaved subtask edit initializes cleanly from
 * props with zero `useEffect` synchronization boilerplate.
 */
export function TaskDetailDrawer({ task, onClose }: TaskDetailDrawerProps) {
  const { updateTask, deleteTask } = useKanbanActions();

  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description);
  const [status, setStatus] = useState<ColumnId>(task.status);
  const [priority, setPriority] = useState<TaskPriority>(task.priority);
  const [assigneeId, setAssigneeId] = useState<string>(task.assigneeId ?? '');
  const [dueDate, setDueDate] = useState<string>(task.dueDate ?? '');
  const [tags, setTags] = useState<string[]>(task.tags);
  const [tagInput, setTagInput] = useState('');
  const [subtasks, setSubtasks] = useState<Subtask[]>(task.subtasks);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const isDirty =
    title !== task.title ||
    description !== task.description ||
    status !== task.status ||
    priority !== task.priority ||
    (assigneeId || null) !== task.assigneeId ||
    (dueDate || null) !== task.dueDate ||
    JSON.stringify(tags) !== JSON.stringify(task.tags) ||
    JSON.stringify(subtasks) !== JSON.stringify(task.subtasks);

  const overdue = isTaskOverdue({
    ...task,
    status,
    dueDate: dueDate || null,
  });

  const handleAddTag = () => {
    const normalized = tagInput.trim().toLowerCase().replace(/\s+/g, '-');
    if (!normalized) return;
    if (!tags.includes(normalized)) {
      setTags((prev) => [...prev, normalized]);
    }
    setTagInput('');
  };

  const handleTagKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddTag();
    }
  };

  const handleAddSubtask = () => {
    const trimmed = newSubtaskTitle.trim();
    if (!trimmed) return;
    setSubtasks((prev) => [
      ...prev,
      {
        id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: trimmed,
        completed: false,
      },
    ]);
    setNewSubtaskTitle('');
  };

  const handleToggleSubtask = (subtaskId: string) => {
    setSubtasks((prev) =>
      prev.map((item) =>
        item.id === subtaskId ? { ...item, completed: !item.completed } : item,
      ),
    );
  };

  const handleDeleteSubtask = (subtaskId: string) => {
    setSubtasks((prev) => prev.filter((item) => item.id !== subtaskId));
  };

  const handleSave = (e?: FormEvent) => {
    if (e) e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setValidationError('Task title cannot be empty.');
      return;
    }

    setValidationError(null);
    void updateTask(task.id, {
      title: trimmedTitle,
      description: description.trim(),
      status,
      priority,
      assigneeId: assigneeId || null,
      dueDate: dueDate || null,
      tags,
      subtasks,
    });
    onClose();
  };

  const handleDiscard = () => {
    setTitle(task.title);
    setDescription(task.description);
    setStatus(task.status);
    setPriority(task.priority);
    setAssigneeId(task.assigneeId ?? '');
    setDueDate(task.dueDate ?? '');
    setTags(task.tags);
    setSubtasks(task.subtasks);
    setValidationError(null);
  };

  const handleDelete = () => {
    void deleteTask(task.id);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-black/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <aside
        aria-label={`Details for ${task.key}`}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            e.preventDefault();
            handleSave();
          }
        }}
        className="animate-drawer-in flex h-full w-full max-w-lg flex-col border-l border-zinc-800 bg-zinc-950 shadow-2xl"
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-zinc-800/80 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-0.5 font-mono text-xs font-medium text-zinc-300">
              {task.key}
            </span>
            {isDirty && (
              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                Unsaved draft
              </span>
            )}
            {overdue && (
              <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[11px] font-medium text-rose-300">
                Overdue
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleDelete}
              title="Delete task"
              aria-label="Delete task"
              className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-rose-500/15 hover:text-rose-400"
            >
              <Trash2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close task details"
              className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Drawer Form Body */}
        <form
          id="task-detail-form"
          onSubmit={handleSave}
          className="flex-1 space-y-5 overflow-y-auto px-5 py-5"
        >
          {/* Validation Banner */}
          {validationError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
              <span>{validationError}</span>
            </div>
          )}

          {/* Title */}
          <div>
            <label
              htmlFor="task-title-input"
              className="mb-1.5 block text-[11px] font-semibold tracking-wider text-zinc-500 uppercase"
            >
              Title
            </label>
            <input
              id="task-title-input"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (validationError && e.target.value.trim()) {
                  setValidationError(null);
                }
              }}
              placeholder="Task title..."
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900/80 px-3 py-2 text-sm font-medium text-zinc-100 placeholder-zinc-500 focus:border-indigo-500/70 focus:outline-none"
            />
          </div>

          {/* 2x2 Properties Grid */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="task-status-select"
                className="mb-1.5 block text-[11px] font-semibold tracking-wider text-zinc-500 uppercase"
              >
                Status
              </label>
              <select
                id="task-status-select"
                value={status}
                onChange={(e) => setStatus(e.target.value as ColumnId)}
                className="h-9 w-full rounded-lg border border-zinc-800 bg-zinc-900/80 px-2.5 text-xs text-zinc-200 focus:border-indigo-500/70 focus:outline-none"
              >
                <option value="todo">Todo</option>
                <option value="in-progress">In Progress</option>
                <option value="review">Review</option>
                <option value="done">Done</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="task-priority-select"
                className="mb-1.5 block text-[11px] font-semibold tracking-wider text-zinc-500 uppercase"
              >
                Priority
              </label>
              <select
                id="task-priority-select"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="h-9 w-full rounded-lg border border-zinc-800 bg-zinc-900/80 px-2.5 text-xs text-zinc-200 focus:border-indigo-500/70 focus:outline-none"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="task-assignee-select"
                className="mb-1.5 block text-[11px] font-semibold tracking-wider text-zinc-500 uppercase"
              >
                Assignee
              </label>
              <select
                id="task-assignee-select"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="h-9 w-full rounded-lg border border-zinc-800 bg-zinc-900/80 px-2.5 text-xs text-zinc-200 focus:border-indigo-500/70 focus:outline-none"
              >
                <option value="">Unassigned</option>
                {TEAM_ASSIGNEES.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="task-due-input"
                className="mb-1.5 block text-[11px] font-semibold tracking-wider text-zinc-500 uppercase"
              >
                Due Date
              </label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                <input
                  id="task-due-input"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="h-9 w-full rounded-lg border border-zinc-800 bg-zinc-900/80 pr-2.5 pl-8 text-xs text-zinc-200 focus:border-indigo-500/70 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Description */}
          <div>
            <label
              htmlFor="task-desc-input"
              className="mb-1.5 block text-[11px] font-semibold tracking-wider text-zinc-500 uppercase"
            >
              Description
            </label>
            <textarea
              id="task-desc-input"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add acceptance criteria, links, or implementation notes..."
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900/80 p-3 text-xs leading-relaxed text-zinc-200 placeholder-zinc-500 focus:border-indigo-500/70 focus:outline-none"
            />
          </div>

          {/* Tags */}
          <div>
            <label
              htmlFor="task-tag-input"
              className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase"
            >
              <Tag className="h-3 w-3" />
              <span>Tags</span>
            </label>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 rounded-md border border-zinc-700/80 bg-zinc-900 px-2 py-0.5 text-xs text-zinc-300"
                >
                  <span>{tag}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setTags((prev) => prev.filter((item) => item !== tag))
                    }
                    aria-label={`Remove tag ${tag}`}
                    className="text-zinc-500 hover:text-zinc-200"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                id="task-tag-input"
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={handleTagKeyDown}
                placeholder="Add tag and press Enter..."
                className="h-8 flex-1 rounded-lg border border-zinc-800 bg-zinc-900/80 px-2.5 text-xs text-zinc-200 placeholder-zinc-500 focus:border-indigo-500/70 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddTag}
                className="h-8 rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-xs font-medium text-zinc-300 transition-colors hover:bg-zinc-800"
              >
                Add
              </button>
            </div>
          </div>

          {/* Subtasks */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
                Subtasks
              </span>
              <span className="text-[11px] text-zinc-500 tabular-nums">
                {subtasks.filter((s) => s.completed).length}/{subtasks.length} completed
              </span>
            </div>

            <div className="space-y-1.5">
              {subtasks.map((subtask) => (
                <div
                  key={subtask.id}
                  className="group flex items-center gap-2.5 rounded-lg border border-zinc-800/80 bg-zinc-900/60 px-2.5 py-2"
                >
                  <button
                    type="button"
                    onClick={() => handleToggleSubtask(subtask.id)}
                    aria-pressed={subtask.completed}
                    aria-label={`Toggle subtask ${subtask.title}`}
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                      subtask.completed
                        ? 'border-indigo-500 bg-indigo-600 text-white'
                        : 'border-zinc-700 bg-zinc-950 text-transparent hover:border-zinc-500'
                    }`}
                  >
                    <Check className="h-3 w-3" />
                  </button>
                  <span
                    className={`flex-1 text-xs ${
                      subtask.completed
                        ? 'text-zinc-500 line-through'
                        : 'text-zinc-200'
                    }`}
                  >
                    {subtask.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteSubtask(subtask.id)}
                    aria-label={`Delete subtask ${subtask.title}`}
                    className="rounded p-1 text-zinc-600 opacity-0 transition-opacity group-hover:opacity-100 hover:text-rose-400"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-2 flex gap-2">
              <input
                type="text"
                value={newSubtaskTitle}
                onChange={(e) => setNewSubtaskTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSubtask();
                  }
                }}
                placeholder="Add a subtask..."
                aria-label="New subtask title"
                className="h-8 flex-1 rounded-lg border border-zinc-800 bg-zinc-900/80 px-2.5 text-xs text-zinc-200 placeholder-zinc-500 focus:border-indigo-500/70 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddSubtask}
                className="flex h-8 items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 text-xs font-medium text-zinc-300 transition-colors hover:bg-zinc-800"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </div>
          </div>
        </form>

        {/* Drawer Footer */}
        <div className="flex items-center justify-between border-t border-zinc-800/80 bg-zinc-950 px-5 py-3.5">
          <button
            type="button"
            onClick={handleDiscard}
            disabled={!isDirty}
            className="rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-zinc-200 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Discard changes
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="task-detail-form"
              className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white shadow-sm transition-colors hover:bg-indigo-500"
            >
              Save changes
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
