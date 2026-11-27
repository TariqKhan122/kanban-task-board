import { useEffect, useMemo, useRef } from 'react';
import { useKanbanActions, useKanbanState } from '../../context/KanbanContext';
import type { ColumnId, Task } from '../../types/kanban';
import { BoardToolbar, type BoardMetrics } from './BoardToolbar';
import { Column } from './Column';
import { isTaskOverdue } from './TaskCard';
import { TaskDetailDrawer } from './TaskDetailDrawer';

function matchesFilters(
  task: Task,
  query: string,
  priority: string,
  assigneeId: string,
): boolean {
  if (priority !== 'all' && task.priority !== priority) {
    return false;
  }

  if (assigneeId === 'unassigned') {
    if (task.assigneeId !== null) return false;
  } else if (assigneeId !== 'all' && task.assigneeId !== assigneeId) {
    return false;
  }

  if (query) {
    const q = query.toLowerCase();
    const haystack = [task.key, task.title, task.description, ...task.tags]
      .join(' ')
      .toLowerCase();
    if (!haystack.includes(q)) return false;
  }

  return true;
}

/**
 * Architectural Note (Derived State & Keyed Drawer):
 * - Filtered task lists, column counts, completion percentages, and overdue totals
 *   are derived during render via `useMemo` from normalized `tasksById` & `columns`.
 * - Selected task lookup derives `selectedTask` from `selectedTaskId`, and mounts
 *   `<TaskDetailDrawer key={selectedTask.id} />` to reset draft state automatically.
 */
export function Board() {
  const state = useKanbanState();
  const { selectTask } = useKanbanActions();
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Keyboard shortcuts scoped to active Board view
  useEffect(() => {
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable;

      if (e.key === 'Escape' && state.selectedTaskId) {
        e.preventDefault();
        selectTask(null);
        return;
      }

      if (!isTyping && e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectTask, state.selectedTaskId]);

  const { filteredByColumn, metrics } = useMemo(() => {
    const normalizedQuery = state.filters.searchQuery.trim();
    const byCol: Record<ColumnId, Task[]> = {
      todo: [],
      'in-progress': [],
      review: [],
      done: [],
    };

    let totalCount = 0;
    let visibleCount = 0;
    let completedCount = 0;
    let overdueCount = 0;

    for (const colId of state.columnOrder) {
      const column = state.columns[colId];
      for (const taskId of column.taskIds) {
        const task = state.tasksById[taskId];
        if (!task) continue;

        totalCount += 1;
        if (task.status === 'done') completedCount += 1;
        if (isTaskOverdue(task)) overdueCount += 1;

        if (
          matchesFilters(
            task,
            normalizedQuery,
            state.filters.priority,
            state.filters.assigneeId,
          )
        ) {
          byCol[colId].push(task);
          visibleCount += 1;
        }
      }
    }

    const computedMetrics: BoardMetrics = {
      totalCount,
      visibleCount,
      completedCount,
      completionPercent:
        totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100),
      overdueCount,
    };

    return { filteredByColumn: byCol, metrics: computedMetrics };
  }, [state.columnOrder, state.columns, state.tasksById, state.filters]);

  const selectedTask = state.selectedTaskId
    ? (state.tasksById[state.selectedTaskId] ?? null)
    : null;

  return (
    <div className="flex flex-1 flex-col">
      <BoardToolbar
        filters={state.filters}
        metrics={metrics}
        searchInputRef={searchInputRef}
      />

      <main className="mx-auto w-full max-w-[1600px] flex-1 p-4 sm:p-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {state.columnOrder.map((colId) => {
            const col = state.columns[colId];
            return (
              <Column
                key={col.id}
                columnId={col.id}
                title={col.title}
                tasks={filteredByColumn[col.id]}
                totalCount={col.taskIds.length}
                selectedTaskId={state.selectedTaskId}
                pendingTaskIds={state.pendingTaskIds}
              />
            );
          })}
        </div>
      </main>

      {selectedTask && (
        <TaskDetailDrawer
          key={selectedTask.id}
          task={selectedTask}
          onClose={() => selectTask(null)}
        />
      )}
    </div>
  );
}
