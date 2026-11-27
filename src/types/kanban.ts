export type ColumnId = 'todo' | 'in-progress' | 'review' | 'done';

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface Assignee {
  id: string;
  name: string;
  role: string;
  initials: string;
  avatarColor: string;
}

export interface Task {
  id: string;
  /** Human-readable issue identifier, e.g., PROJ-104 */
  key: string;
  title: string;
  description: string;
  status: ColumnId;
  priority: TaskPriority;
  assigneeId: string | null;
  /** ISO date string (YYYY-MM-DD) or null */
  dueDate: string | null;
  tags: string[];
  subtasks: Subtask[];
  createdAt: string;
  updatedAt: string;
}

export interface KanbanColumn {
  id: ColumnId;
  title: string;
  /** Normalized ordered list of task IDs belonging to this column */
  taskIds: string[];
}

export interface KanbanFilters {
  searchQuery: string;
  priority: TaskPriority | 'all';
  assigneeId: string | 'all';
}

export interface KanbanPersistedData {
  /** Normalized task entity dictionary — single source of truth */
  tasksById: Record<string, Task>;
  /** Column metadata + ordered task IDs */
  columns: Record<ColumnId, KanbanColumn>;
  columnOrder: ColumnId[];
  nextTaskNumber: number;
}

export interface KanbanState extends KanbanPersistedData {
  /** Store only the ID of the selected task, never a duplicated Task object */
  selectedTaskId: string | null;
  filters: KanbanFilters;
  /** Tracks in-flight optimistic mutations per task ID for subtle sync feedback */
  pendingTaskIds: Record<string, boolean>;
}

export interface CreateTaskInput {
  title: string;
  columnId: ColumnId;
  priority?: TaskPriority;
  assigneeId?: string | null;
  dueDate?: string | null;
  tags?: string[];
  description?: string;
}

export interface UpdateTaskPatch {
  title?: string;
  description?: string;
  status?: ColumnId;
  priority?: TaskPriority;
  assigneeId?: string | null;
  dueDate?: string | null;
  tags?: string[];
  subtasks?: Subtask[];
}

export interface MoveTaskInput {
  taskId: string;
  sourceColumnId: ColumnId;
  destinationColumnId: ColumnId;
  /** Target index inside destinationColumnId; appends to end if omitted */
  destinationIndex?: number;
}
