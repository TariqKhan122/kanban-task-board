import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useToastActions } from '../components/ui/Toast';
import { mockApi } from '../services/mockApi';
import type {
  ColumnId,
  CreateTaskInput,
  KanbanPersistedData,
  KanbanState,
  MoveTaskInput,
  Task,
  TaskPriority,
  UpdateTaskPatch,
} from '../types/kanban';

export interface KanbanActions {
  selectTask: (taskId: string | null) => void;
  setSearchQuery: (query: string) => void;
  setPriorityFilter: (priority: TaskPriority | 'all') => void;
  setAssigneeFilter: (assigneeId: string | 'all') => void;
  clearFilters: () => void;
  createTask: (input: CreateTaskInput) => Promise<boolean>;
  updateTask: (taskId: string, patch: UpdateTaskPatch) => Promise<boolean>;
  deleteTask: (taskId: string) => Promise<boolean>;
  moveTask: (input: MoveTaskInput) => Promise<boolean>;
  replacePersistedData: (data: KanbanPersistedData) => void;
}

/**
 * Architectural Note (Split Contexts + Normalized State):
 * - KanbanStateContext holds normalized entity maps (`tasksById`, `columns`) and IDs (`selectedTaskId`).
 *   Derived counts, filtered lists, and overdue flags are NEVER stored here.
 * - KanbanActionsContext holds referentially stable mutation callbacks that read `stateRef`
 *   so action-only components (buttons, quick-add triggers) never re-render when tasks mutate.
 */
const KanbanStateContext = createContext<KanbanState | null>(null);
const KanbanActionsContext = createContext<KanbanActions | null>(null);

function extractPersistedData(state: KanbanState): KanbanPersistedData {
  return {
    tasksById: state.tasksById,
    columns: state.columns,
    columnOrder: state.columnOrder,
    nextTaskNumber: state.nextTaskNumber,
  };
}

export function KanbanProvider({
  initialData,
  children,
}: {
  initialData: KanbanPersistedData;
  children: ReactNode;
}) {
  const { pushToast } = useToastActions();

  const [state, setState] = useState<KanbanState>(() => ({
    ...initialData,
    selectedTaskId: null,
    filters: {
      searchQuery: '',
      priority: 'all',
      assigneeId: 'all',
    },
    pendingTaskIds: {},
  }));

  // Keeps synchronous access to latest state for stable action callbacks & rollback snapshots
  const stateRef = useRef<KanbanState>(state);

  const commitState = useCallback((updater: (prev: KanbanState) => KanbanState) => {
    setState((prev) => {
      const next = updater(prev);
      stateRef.current = next;
      return next;
    });
  }, []);

  const selectTask = useCallback(
    (taskId: string | null) => {
      commitState((prev) => ({ ...prev, selectedTaskId: taskId }));
    },
    [commitState],
  );

  const setSearchQuery = useCallback(
    (searchQuery: string) => {
      commitState((prev) => ({
        ...prev,
        filters: { ...prev.filters, searchQuery },
      }));
    },
    [commitState],
  );

  const setPriorityFilter = useCallback(
    (priority: TaskPriority | 'all') => {
      commitState((prev) => ({
        ...prev,
        filters: { ...prev.filters, priority },
      }));
    },
    [commitState],
  );

  const setAssigneeFilter = useCallback(
    (assigneeId: string | 'all') => {
      commitState((prev) => ({
        ...prev,
        filters: { ...prev.filters, assigneeId },
      }));
    },
    [commitState],
  );

  const clearFilters = useCallback(() => {
    commitState((prev) => ({
      ...prev,
      filters: { searchQuery: '', priority: 'all', assigneeId: 'all' },
    }));
  }, [commitState]);

  const replacePersistedData = useCallback(
    (data: KanbanPersistedData) => {
      commitState((prev) => ({
        ...prev,
        ...data,
        selectedTaskId: null,
        pendingTaskIds: {},
      }));
    },
    [commitState],
  );

  const createTask = useCallback(
    async (input: CreateTaskInput): Promise<boolean> => {
      const trimmedTitle = input.title.trim();
      if (!trimmedTitle) return false;

      const snapshot = extractPersistedData(stateRef.current);
      const taskNumber = snapshot.nextTaskNumber;
      const newId = `task-${Date.now()}-${taskNumber}`;
      const now = new Date().toISOString();

      const newTask: Task = {
        id: newId,
        key: `PROJ-${taskNumber}`,
        title: trimmedTitle,
        description: input.description?.trim() ?? '',
        status: input.columnId,
        priority: input.priority ?? 'medium',
        assigneeId: input.assigneeId ?? null,
        dueDate: input.dueDate ?? null,
        tags: input.tags ?? [],
        subtasks: [],
        createdAt: now,
        updatedAt: now,
      };

      const targetColumn = snapshot.columns[input.columnId];
      const nextPersisted: KanbanPersistedData = {
        ...snapshot,
        nextTaskNumber: taskNumber + 1,
        tasksById: {
          ...snapshot.tasksById,
          [newId]: newTask,
        },
        columns: {
          ...snapshot.columns,
          [input.columnId]: {
            ...targetColumn,
            taskIds: [...targetColumn.taskIds, newId],
          },
        },
      };

      // Optimistic update + pending marker in a single state transition
      commitState((prev) => ({
        ...prev,
        ...nextPersisted,
        pendingTaskIds: { ...prev.pendingTaskIds, [newId]: true },
      }));

      try {
        await mockApi.persistKanban(nextPersisted, `creating ${newTask.key}`);
        commitState((prev) => {
          const { [newId]: _done, ...restPending } = prev.pendingTaskIds;
          return { ...prev, pendingTaskIds: restPending };
        });
        return true;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to save new task.';
        // Roll back to pre-mutation snapshot & notify user (batched by React 18+)
        commitState((prev) => {
          const { [newId]: _failed, ...restPending } = prev.pendingTaskIds;
          return {
            ...prev,
            ...snapshot,
            selectedTaskId:
              prev.selectedTaskId === newId ? null : prev.selectedTaskId,
            pendingTaskIds: restPending,
          };
        });
        pushToast({
          variant: 'error',
          title: 'Failed to create task — rolled back',
          description: message,
        });
        return false;
      }
    },
    [commitState, pushToast],
  );

  const updateTask = useCallback(
    async (taskId: string, patch: UpdateTaskPatch): Promise<boolean> => {
      const current = stateRef.current;
      const existingTask = current.tasksById[taskId];
      if (!existingTask) return false;

      const snapshot = extractPersistedData(current);
      const nextStatus: ColumnId = patch.status ?? existingTask.status;
      const updatedTask: Task = {
        ...existingTask,
        ...patch,
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      };

      let nextColumns = snapshot.columns;
      if (nextStatus !== existingTask.status) {
        const oldCol = snapshot.columns[existingTask.status];
        const newCol = snapshot.columns[nextStatus];
        nextColumns = {
          ...snapshot.columns,
          [existingTask.status]: {
            ...oldCol,
            taskIds: oldCol.taskIds.filter((id) => id !== taskId),
          },
          [nextStatus]: {
            ...newCol,
            taskIds: newCol.taskIds.includes(taskId)
              ? newCol.taskIds
              : [...newCol.taskIds, taskId],
          },
        };
      }

      const nextPersisted: KanbanPersistedData = {
        ...snapshot,
        tasksById: {
          ...snapshot.tasksById,
          [taskId]: updatedTask,
        },
        columns: nextColumns,
      };

      commitState((prev) => ({
        ...prev,
        ...nextPersisted,
        pendingTaskIds: { ...prev.pendingTaskIds, [taskId]: true },
      }));

      try {
        await mockApi.persistKanban(nextPersisted, `updating ${existingTask.key}`);
        commitState((prev) => {
          const { [taskId]: _done, ...restPending } = prev.pendingTaskIds;
          return { ...prev, pendingTaskIds: restPending };
        });
        return true;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to update task.';
        commitState((prev) => {
          const { [taskId]: _failed, ...restPending } = prev.pendingTaskIds;
          return {
            ...prev,
            ...snapshot,
            pendingTaskIds: restPending,
          };
        });
        pushToast({
          variant: 'error',
          title: `Failed to update ${existingTask.key} — rolled back`,
          description: message,
        });
        return false;
      }
    },
    [commitState, pushToast],
  );

  const deleteTask = useCallback(
    async (taskId: string): Promise<boolean> => {
      const current = stateRef.current;
      const existingTask = current.tasksById[taskId];
      if (!existingTask) return false;

      const snapshot = extractPersistedData(current);
      const { [taskId]: _removed, ...remainingTasks } = snapshot.tasksById;
      const col = snapshot.columns[existingTask.status];

      const nextPersisted: KanbanPersistedData = {
        ...snapshot,
        tasksById: remainingTasks,
        columns: {
          ...snapshot.columns,
          [existingTask.status]: {
            ...col,
            taskIds: col.taskIds.filter((id) => id !== taskId),
          },
        },
      };

      commitState((prev) => ({
        ...prev,
        ...nextPersisted,
        selectedTaskId:
          prev.selectedTaskId === taskId ? null : prev.selectedTaskId,
      }));

      try {
        await mockApi.persistKanban(nextPersisted, `deleting ${existingTask.key}`);
        pushToast({
          variant: 'info',
          title: `Deleted ${existingTask.key}`,
          description: existingTask.title,
        });
        return true;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to delete task.';
        commitState((prev) => ({
          ...prev,
          ...snapshot,
        }));
        pushToast({
          variant: 'error',
          title: `Failed to delete ${existingTask.key} — restored`,
          description: message,
        });
        return false;
      }
    },
    [commitState, pushToast],
  );

  const moveTask = useCallback(
    async ({
      taskId,
      sourceColumnId,
      destinationColumnId,
      destinationIndex,
    }: MoveTaskInput): Promise<boolean> => {
      const current = stateRef.current;
      const task = current.tasksById[taskId];
      if (!task) return false;

      const snapshot = extractPersistedData(current);
      const sourceCol = snapshot.columns[sourceColumnId];
      const destCol = snapshot.columns[destinationColumnId];

      const sourceIndex = sourceCol.taskIds.indexOf(taskId);
      if (sourceIndex === -1) return false;

      if (sourceColumnId === destinationColumnId) {
        const withoutTask = sourceCol.taskIds.filter((id) => id !== taskId);
        const rawTargetIndex =
          destinationIndex === undefined ? withoutTask.length : destinationIndex;
        const clampedIndex = Math.max(0, Math.min(rawTargetIndex, withoutTask.length));

        if (clampedIndex === sourceIndex) {
          return true;
        }

        const reorderedIds = [...withoutTask];
        reorderedIds.splice(clampedIndex, 0, taskId);

        const nextPersisted: KanbanPersistedData = {
          ...snapshot,
          columns: {
            ...snapshot.columns,
            [sourceColumnId]: {
              ...sourceCol,
              taskIds: reorderedIds,
            },
          },
        };

        commitState((prev) => ({
          ...prev,
          ...nextPersisted,
          pendingTaskIds: { ...prev.pendingTaskIds, [taskId]: true },
        }));

        try {
          await mockApi.persistKanban(nextPersisted, `reordering ${task.key}`);
          commitState((prev) => {
            const { [taskId]: _done, ...restPending } = prev.pendingTaskIds;
            return { ...prev, pendingTaskIds: restPending };
          });
          return true;
        } catch (err) {
          const message =
            err instanceof Error ? err.message : 'Unable to reorder task.';
          commitState((prev) => {
            const { [taskId]: _failed, ...restPending } = prev.pendingTaskIds;
            return { ...prev, ...snapshot, pendingTaskIds: restPending };
          });
          pushToast({
            variant: 'error',
            title: `Move failed for ${task.key} — rolled back`,
            description: message,
          });
          return false;
        }
      }

      const nextSourceIds = sourceCol.taskIds.filter((id) => id !== taskId);
      const nextDestIds = destCol.taskIds.filter((id) => id !== taskId);
      const insertAt =
        destinationIndex === undefined
          ? nextDestIds.length
          : Math.max(0, Math.min(destinationIndex, nextDestIds.length));
      nextDestIds.splice(insertAt, 0, taskId);

      const updatedTask: Task = {
        ...task,
        status: destinationColumnId,
        updatedAt: new Date().toISOString(),
      };

      const nextPersisted: KanbanPersistedData = {
        ...snapshot,
        tasksById: {
          ...snapshot.tasksById,
          [taskId]: updatedTask,
        },
        columns: {
          ...snapshot.columns,
          [sourceColumnId]: { ...sourceCol, taskIds: nextSourceIds },
          [destinationColumnId]: { ...destCol, taskIds: nextDestIds },
        },
      };

      commitState((prev) => ({
        ...prev,
        ...nextPersisted,
        pendingTaskIds: { ...prev.pendingTaskIds, [taskId]: true },
      }));

      try {
        await mockApi.persistKanban(
          nextPersisted,
          `moving ${task.key} to ${destCol.title}`,
        );
        commitState((prev) => {
          const { [taskId]: _done, ...restPending } = prev.pendingTaskIds;
          return { ...prev, pendingTaskIds: restPending };
        });
        return true;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to move task.';
        commitState((prev) => {
          const { [taskId]: _failed, ...restPending } = prev.pendingTaskIds;
          return { ...prev, ...snapshot, pendingTaskIds: restPending };
        });
        pushToast({
          variant: 'error',
          title: `Move failed for ${task.key} — rolled back`,
          description: message,
        });
        return false;
      }
    },
    [commitState, pushToast],
  );

  const actions = useMemo<KanbanActions>(
    () => ({
      selectTask,
      setSearchQuery,
      setPriorityFilter,
      setAssigneeFilter,
      clearFilters,
      createTask,
      updateTask,
      deleteTask,
      moveTask,
      replacePersistedData,
    }),
    [
      selectTask,
      setSearchQuery,
      setPriorityFilter,
      setAssigneeFilter,
      clearFilters,
      createTask,
      updateTask,
      deleteTask,
      moveTask,
      replacePersistedData,
    ],
  );

  return (
    <KanbanActionsContext.Provider value={actions}>
      <KanbanStateContext.Provider value={state}>
        {children}
      </KanbanStateContext.Provider>
    </KanbanActionsContext.Provider>
  );
}

export function useKanbanState(): KanbanState {
  const ctx = useContext(KanbanStateContext);
  if (!ctx) {
    throw new Error('useKanbanState must be used within a KanbanProvider');
  }
  return ctx;
}

export function useKanbanActions(): KanbanActions {
  const ctx = useContext(KanbanActionsContext);
  if (!ctx) {
    throw new Error('useKanbanActions must be used within a KanbanProvider');
  }
  return ctx;
}
