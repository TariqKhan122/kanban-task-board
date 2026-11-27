import type { Assignee, KanbanPersistedData } from '../types/kanban';
import type { NotesPersistedData } from '../types/notes';

export const TEAM_ASSIGNEES: readonly Assignee[] = [
  {
    id: 'usr-elena',
    name: 'Elena Rostova',
    role: 'Principal Architect',
    initials: 'ER',
    avatarColor: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
  },
  {
    id: 'usr-marcus',
    name: 'Marcus Vance',
    role: 'Staff Frontend',
    initials: 'MV',
    avatarColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  },
  {
    id: 'usr-priya',
    name: 'Priya Nair',
    role: 'Design Systems',
    initials: 'PN',
    avatarColor: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  },
  {
    id: 'usr-kenji',
    name: 'Kenji Sato',
    role: 'Systems Engineer',
    initials: 'KS',
    avatarColor: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  },
] as const;

export const ASSIGNEE_BY_ID: Record<string, Assignee> = Object.fromEntries(
  TEAM_ASSIGNEES.map((member) => [member.id, member]),
);

function daysFromNowISO(offsetDays: number): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

function hoursAgoISO(hours: number): string {
  const date = new Date(Date.now() - hours * 60 * 60 * 1000);
  return date.toISOString();
}

export function createInitialKanbanData(): KanbanPersistedData {
  return {
    nextTaskNumber: 109,
    columnOrder: ['todo', 'in-progress', 'review', 'done'],
    columns: {
      todo: {
        id: 'todo',
        title: 'Todo',
        taskIds: ['task-101', 'task-102', 'task-103'],
      },
      'in-progress': {
        id: 'in-progress',
        title: 'In Progress',
        taskIds: ['task-104', 'task-105'],
      },
      review: {
        id: 'review',
        title: 'Review',
        taskIds: ['task-106', 'task-107'],
      },
      done: {
        id: 'done',
        title: 'Done',
        taskIds: ['task-108'],
      },
    },
    tasksById: {
      'task-101': {
        id: 'task-101',
        key: 'PROJ-101',
        title: 'Design split-context telemetry hooks',
        description:
          'Separate high-frequency pointer telemetry from dispatch context so action triggers never re-render during drag gestures.',
        status: 'todo',
        priority: 'high',
        assigneeId: 'usr-elena',
        dueDate: daysFromNowISO(2),
        tags: ['architecture', 'perf'],
        subtasks: [
          { id: 'st-1', title: 'Audit context consumers via React Profiler', completed: true },
          { id: 'st-2', title: 'Split state and dispatch providers', completed: false },
        ],
        createdAt: hoursAgoISO(48),
        updatedAt: hoursAgoISO(12),
      },
      'task-102': {
        id: 'task-102',
        key: 'PROJ-102',
        title: 'Finalize keyboard shortcut command map',
        description:
          'Support 1/2 module switching, "/" search focus, and Escape drawer dismissal without capturing typing inside inputs.',
        status: 'todo',
        priority: 'medium',
        assigneeId: 'usr-priya',
        dueDate: daysFromNowISO(4),
        tags: ['ux', 'a11y'],
        subtasks: [
          { id: 'st-3', title: 'Guard input/textarea activeElement checks', completed: false },
          { id: 'st-4', title: 'Add subtle kbd hint pills', completed: false },
        ],
        createdAt: hoursAgoISO(36),
        updatedAt: hoursAgoISO(10),
      },
      'task-103': {
        id: 'task-103',
        key: 'PROJ-103',
        title: 'Audit overdue badge timezone boundaries',
        description:
          'Ensure YYYY-MM-DD comparisons use local calendar midnight rather than UTC offset drift.',
        status: 'todo',
        priority: 'urgent',
        assigneeId: 'usr-kenji',
        dueDate: daysFromNowISO(-2),
        tags: ['bug', 'dates'],
        subtasks: [],
        createdAt: hoursAgoISO(72),
        updatedAt: hoursAgoISO(24),
      },
      'task-104': {
        id: 'task-104',
        key: 'PROJ-104',
        title: 'Implement optimistic rollback snapshot queue',
        description:
          'Capture pre-mutation state snapshots before optimistic updates and trigger non-intrusive error toasts on simulated API rejection.',
        status: 'in-progress',
        priority: 'urgent',
        assigneeId: 'usr-elena',
        dueDate: daysFromNowISO(1),
        tags: ['state', 'resilience'],
        subtasks: [
          { id: 'st-5', title: 'Build mockApi failure simulator', completed: true },
          { id: 'st-6', title: 'Verify localStorage stays clean on rollback', completed: true },
          { id: 'st-7', title: 'Add undo/rollback toast copy', completed: false },
        ],
        createdAt: hoursAgoISO(30),
        updatedAt: hoursAgoISO(3),
      },
      'task-105': {
        id: 'task-105',
        key: 'PROJ-105',
        title: 'Refine Linear-inspired card density tokens',
        description:
          'Tighten card padding, hairline zinc borders, and tabular-nums alignment across all 4 workflow columns.',
        status: 'in-progress',
        priority: 'medium',
        assigneeId: 'usr-priya',
        dueDate: daysFromNowISO(3),
        tags: ['design-system'],
        subtasks: [
          { id: 'st-8', title: 'Standardize priority badge contrast', completed: true },
        ],
        createdAt: hoursAgoISO(28),
        updatedAt: hoursAgoISO(5),
      },
      'task-106': {
        id: 'task-106',
        key: 'PROJ-106',
        title: 'Keyed TaskDetailDrawer draft state isolation',
        description:
          'Mount drawer content with key={selectedTask.id} so unsaved edits and validation messages reset cleanly without useEffect.',
        status: 'review',
        priority: 'high',
        assigneeId: 'usr-marcus',
        dueDate: daysFromNowISO(-1),
        tags: ['react', 'architecture'],
        subtasks: [
          { id: 'st-9', title: 'Verify title validation error clears on switch', completed: true },
          { id: 'st-10', title: 'Test subtask inline creation in draft', completed: true },
        ],
        createdAt: hoursAgoISO(40),
        updatedAt: hoursAgoISO(2),
      },
      'task-107': {
        id: 'task-107',
        key: 'PROJ-107',
        title: 'Accessible card move menu for non-pointer users',
        description:
          'Provide explicit status selector dropdown inside each TaskCard so keyboard and screen-reader users can move tasks across columns.',
        status: 'review',
        priority: 'low',
        assigneeId: 'usr-marcus',
        dueDate: daysFromNowISO(5),
        tags: ['a11y', 'kanban'],
        subtasks: [],
        createdAt: hoursAgoISO(22),
        updatedAt: hoursAgoISO(4),
      },
      'task-108': {
        id: 'task-108',
        key: 'PROJ-108',
        title: 'Normalize Kanban & Notes schema v1',
        description:
          'Establish Record<string, Entity> dictionaries with ordered ID arrays and zero duplicated derived counts.',
        status: 'done',
        priority: 'high',
        assigneeId: 'usr-kenji',
        dueDate: daysFromNowISO(-3),
        tags: ['schema', 'typescript'],
        subtasks: [
          { id: 'st-11', title: 'Enforce strict TypeScript without any', completed: true },
          { id: 'st-12', title: 'Add seed data factory', completed: true },
        ],
        createdAt: hoursAgoISO(96),
        updatedAt: hoursAgoISO(18),
      },
    },
  };
}

export function createInitialNotesData(): NotesPersistedData {
  return {
    folderOrder: ['fld-architecture', 'fld-algorithms', 'fld-reading'],
    foldersById: {
      'fld-architecture': {
        id: 'fld-architecture',
        name: 'CS 401 — Systems & React',
        color: 'indigo',
        createdAt: hoursAgoISO(120),
        updatedAt: hoursAgoISO(6),
      },
      'fld-algorithms': {
        id: 'fld-algorithms',
        name: 'Distributed Algorithms',
        color: 'emerald',
        createdAt: hoursAgoISO(96),
        updatedAt: hoursAgoISO(14),
      },
      'fld-reading': {
        id: 'fld-reading',
        name: 'Research & Paper Notes',
        color: 'amber',
        createdAt: hoursAgoISO(72),
        updatedAt: hoursAgoISO(20),
      },
    },
    notesById: {
      'note-1': {
        id: 'note-1',
        title: 'Intentional State Architecture Cheatsheet',
        folderId: 'fld-architecture',
        isPinned: true,
        tags: ['react', 'state', 'syllabus'],
        createdAt: hoursAgoISO(48),
        updatedAt: hoursAgoISO(1),
        content: `# Intentional State Architecture

> Keep state minimal, normalized, and colocated as close to its consumers as possible.

## Core Principles

- **Colocate local UI state**: Draft inputs, hover flags, and dropdown toggles live in leaf components so keystrokes never re-render sibling trees.
- **Normalize shared entities**: Store \`Record<string, Entity>\` plus ordered ID arrays. Store \`selectedId\` instead of duplicating entity objects.
- **Derive during render**: Filtered lists, counts, completion percentages, and word counts are computed from source state—never synchronized manually.
- **Split Contexts**: Separate \`StateContext\` from \`ActionsContext\` so mutation triggers stay referentially stable.

\`\`\`ts
// Reset component state cleanly when identity changes:
<NoteEditor key={activeNote.id} note={activeNote} />
\`\`\`

### Homework Checklist
- [x] Verify zero \`useEffect\` draft-sync anti-patterns
- [x] Test optimistic rollback with Simulate Network Failure toggle
- [ ] Write benchmark notes on context splitting`,
      },
      'note-2': {
        id: 'note-2',
        title: 'Raft Consensus — Leader Election Notes',
        folderId: 'fld-algorithms',
        isPinned: true,
        tags: ['consensus', 'distributed'],
        createdAt: hoursAgoISO(36),
        updatedAt: hoursAgoISO(5),
        content: `# Raft Consensus Lecture 07

Raft decomposes consensus into three orthogonal sub-problems:

1. **Leader Election** — Randomized election timeouts (150ms–300ms) prevent split votes.
2. **Log Replication** — Leaders accept client commands and replicate \`AppendEntries\` RPCs.
3. **Safety** — Election restriction guarantees any new leader holds all committed entries.

## Key Invariant: Log Matching Property
If two logs contain an entry with the same **index** and **term**, then the logs are identical in all entries up through the given index.

- Notice how single-source-of-truth state in distributed systems mirrors normalized frontend stores!`,
      },
      'note-3': {
        id: 'note-3',
        title: 'Local-First Software & Optimistic UI',
        folderId: 'fld-reading',
        isPinned: false,
        tags: ['local-first', 'ux'],
        createdAt: hoursAgoISO(28),
        updatedAt: hoursAgoISO(9),
        content: `# Ink & Switch — Local-First Principles

Users expect **instant feedback** (< 16ms frame budget) rather than blocking spinners on every drag-and-drop or checkbox toggle.

## Optimistic Mutation Lifecycle
1. Snapshot current committed state.
2. Apply state transition immediately in memory (React 18+ batches multiple updates into one render).
3. Dispatch async persistence call.
4. On rejection, restore snapshot and surface a clear recovery toast.

> Latency should be hidden behind resilient state transitions, not loading overlays.`,
      },
      'note-4': {
        id: 'note-4',
        title: 'Week 9 Problem Set — CRDTs vs OT',
        folderId: 'fld-algorithms',
        isPinned: false,
        tags: ['homework', 'crdt'],
        createdAt: hoursAgoISO(20),
        updatedAt: hoursAgoISO(14),
        content: `# Problem Set 9: CRDTs vs Operational Transformation

Compare convergence guarantees under arbitrary network partitions:

- **OT** requires a central transformation server or complex vector clocks to preserve TP2.
- **State-based CRDTs (CvRDTs)** require a join-semilattice: commutative, associative, and idempotent merge function.

### Open Questions for Office Hours
- How does LSEQ allocate dense fractional identifiers without unbounded tombstone growth?
- What is the practical memory overhead of Yjs run-length encoding?`,
      },
      'note-5': {
        id: 'note-5',
        title: 'Quick Inbox — Exam Review Topics',
        folderId: null,
        isPinned: false,
        tags: ['inbox', 'exam'],
        createdAt: hoursAgoISO(12),
        updatedAt: hoursAgoISO(3),
        content: `# Midterm Review Scratchpad

- Review React \`key\` reconciliation rules during fiber diffing.
- Practice writing clean rollback handlers for concurrent optimistic mutations.
- Re-read *Designing Data-Intensive Applications* Ch. 9 (Linearizability).`,
      },
    },
  };
}
