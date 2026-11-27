import type { RefObject } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FilterX,
  Search,
  User,
} from 'lucide-react';
import { TEAM_ASSIGNEES } from '../../data/initialSeedData';
import { useKanbanActions } from '../../context/KanbanContext';
import type { KanbanFilters, TaskPriority } from '../../types/kanban';

export interface BoardMetrics {
  totalCount: number;
  visibleCount: number;
  completedCount: number;
  completionPercent: number;
  overdueCount: number;
}

interface BoardToolbarProps {
  filters: KanbanFilters;
  metrics: BoardMetrics;
  searchInputRef: RefObject<HTMLInputElement | null>;
}

const PRIORITY_OPTIONS: ReadonlyArray<{ value: TaskPriority | 'all'; label: string }> = [
  { value: 'all', label: 'All Priorities' },
  { value: 'urgent', label: 'Urgent' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

/**
 * Pure presentation + action-dispatching toolbar.
 * All counts and completion percentages are passed in as derived render props.
 */
export function BoardToolbar({
  filters,
  metrics,
  searchInputRef,
}: BoardToolbarProps) {
  const {
    setSearchQuery,
    setPriorityFilter,
    setAssigneeFilter,
    clearFilters,
  } = useKanbanActions();

  const hasActiveFilters =
    filters.searchQuery.trim() !== '' ||
    filters.priority !== 'all' ||
    filters.assigneeId !== 'all';

  return (
    <div className="flex flex-col gap-3 border-b border-zinc-800/80 bg-zinc-950/60 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
      {/* Left: Title & Derived Board Telemetry */}
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h1 className="text-base font-semibold tracking-tight text-zinc-100">
            Engineering Sprint Board
          </h1>
          <p className="text-xs text-zinc-500">
            Drag cards across columns or press <kbd className="font-mono text-zinc-400">/</kbd> to filter
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:ml-2">
          <div className="flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900/90 px-2.5 py-1 text-xs tabular-nums">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            <span className="font-medium text-zinc-200">
              {metrics.completionPercent}%
            </span>
            <span className="text-zinc-500">
              ({metrics.completedCount}/{metrics.totalCount} done)
            </span>
          </div>

          {metrics.overdueCount > 0 && (
            <div className="flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-300 tabular-nums">
              <AlertCircle className="h-3.5 w-3.5 text-rose-400" />
              <span>{metrics.overdueCount} overdue</span>
            </div>
          )}

          {hasActiveFilters && (
            <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-xs text-indigo-300 tabular-nums">
              Showing {metrics.visibleCount} of {metrics.totalCount}
            </span>
          )}
        </div>
      </div>

      {/* Right: Search & Filter Controls */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[210px] flex-1 sm:flex-initial">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
          <input
            ref={searchInputRef}
            type="search"
            value={filters.searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter tasks, keys, tags..."
            aria-label="Filter Kanban tasks"
            className="h-8 w-full rounded-lg border border-zinc-800 bg-zinc-900/80 pr-7 pl-8 text-xs text-zinc-100 placeholder-zinc-500 transition-colors focus:border-indigo-500/60 focus:bg-zinc-900 focus:outline-none"
          />
          <kbd className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded border border-zinc-700/70 bg-zinc-950 px-1 font-mono text-[10px] text-zinc-500">
            /
          </kbd>
        </div>

        <select
          value={filters.priority}
          onChange={(e) =>
            setPriorityFilter(e.target.value as TaskPriority | 'all')
          }
          aria-label="Filter by priority"
          className="h-8 rounded-lg border border-zinc-800 bg-zinc-900/80 px-2.5 text-xs text-zinc-200 transition-colors focus:border-indigo-500/60 focus:outline-none"
        >
          {PRIORITY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <div className="relative flex items-center">
          <User className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-zinc-500" />
          <select
            value={filters.assigneeId}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            aria-label="Filter by assignee"
            className="h-8 rounded-lg border border-zinc-800 bg-zinc-900/80 pr-2.5 pl-7 text-xs text-zinc-200 transition-colors focus:border-indigo-500/60 focus:outline-none"
          >
            <option value="all">All Assignees</option>
            <option value="unassigned">Unassigned</option>
            {TEAM_ASSIGNEES.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </select>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="flex h-8 items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:bg-zinc-800 hover:text-zinc-100"
          >
            <FilterX className="h-3.5 w-3.5 text-zinc-400" />
            <span>Clear</span>
          </button>
        )}
      </div>
    </div>
  );
}
